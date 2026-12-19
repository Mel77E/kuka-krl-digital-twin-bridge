/**
 * INT-03: Bi-Directional MQTT / Node-RED Digital Twin Bridge
 * Subscribes to target pose commands and publishes live robot pose feedback
 * with strict payload validation and "No Crash" error handling.
 */

import mqtt from "mqtt";

export const DEFAULT_TOPICS = {
  NEXT_POSE: process.env.MQTT_TOPIC_NEXT_POSE || "robot/next_pose",
  CURRENT_POSE: process.env.MQTT_TOPIC_CURRENT_POSE || "robot/current_pose"
};

let activeClient = null;

export function validatePose(pose) {
  if (!pose || typeof pose !== "object" || Array.isArray(pose)) {
    return null;
  }

  const { x, y, z, a, b, c } = pose;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    return null;
  }

  const normalized = { x, y, z };
  if (a !== undefined || b !== undefined || c !== undefined) {
    if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) {
      return null;
    }
    normalized.a = a;
    normalized.b = b;
    normalized.c = c;
  }

  return normalized;
}

export function initNodeRedConnection(onNewPoseReceived, options = {}) {
  const {
    brokerUrl = process.env.MQTT_BROKER_URL || "mqtt://localhost:1883",
    nextPoseTopic = DEFAULT_TOPICS.NEXT_POSE,
    mqttClient = null,
    silent = false
  } = options;

  const client =
    mqttClient ||
    mqtt.connect(brokerUrl, {
      reconnectPeriod: 5000,
      connectTimeout: 10000
    });

  activeClient = client;

  client.on("connect", () => {
    if (!silent) {
      console.log("[MQTT-Bridge] Connected to broker (" + brokerUrl + ").");
    }
    client.subscribe(nextPoseTopic, (err) => {
      if (err && !silent) {
        console.error("[MQTT-Bridge] Subscribe error on " + nextPoseTopic + ":", err.message);
      }
    });
  });

  client.on("error", (error) => {
    if (!silent) {
      console.error("[MQTT-Bridge] Broker error caught (No Crash):", error.message || error);
    }
  });

  client.on("offline", () => {
    if (!silent) {
      console.warn("[MQTT-Bridge] Broker connection offline; awaiting reconnect.");
    }
  });

  client.on("message", (topic, message) => {
    if (topic !== nextPoseTopic) {
      return;
    }

    try {
      const raw = JSON.parse(message.toString());
      const validatedPose = validatePose(raw);

      if (!validatedPose) {
        if (!silent) {
          console.warn("[MQTT-Bridge] Invalid pose payload ignored:", raw);
        }
        return;
      }

      if (typeof onNewPoseReceived === "function") {
        onNewPoseReceived(validatedPose);
      }
    } catch (error) {
      if (!silent) {
        console.error("[MQTT-Bridge] Failed to process incoming MQTT message (No Crash):", error.message);
      }
    }
  });

  return client;
}

export function sendPoseToNodeRed(currentPose, options = {}) {
  const {
    currentPoseTopic = DEFAULT_TOPICS.CURRENT_POSE,
    mqttClient = activeClient,
    silent = false
  } = options;

  const validatedPose = validatePose(currentPose);
  if (!validatedPose) {
    if (!silent) {
      console.warn("[MQTT-Bridge] Refused to publish invalid pose payload.");
    }
    return false;
  }

  if (!mqttClient || !mqttClient.connected) {
    if (!silent) {
      console.warn("[MQTT-Bridge] Client disconnected; pose publish skipped safely.");
    }
    return false;
  }

  try {
    const payload = JSON.stringify(validatedPose);
    mqttClient.publish(currentPoseTopic, payload);
    if (!silent) {
      console.log("[MQTT-Bridge] Published pose to " + currentPoseTopic + ":", payload);
    }
    return true;
  } catch (error) {
    if (!silent) {
      console.error("[MQTT-Bridge] Publish error caught (No Crash):", error.message);
    }
    return false;
  }
}

export function closeNodeRedConnection(clientOverride = activeClient) {
  if (clientOverride && typeof clientOverride.end === "function") {
    clientOverride.end(true);
  }
  if (clientOverride === activeClient) {
    activeClient = null;
  }
}
