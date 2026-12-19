import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import {
  DEFAULT_TOPICS,
  validatePose,
  initNodeRedConnection,
  sendPoseToNodeRed,
  closeNodeRedConnection
} from "../src/nodeRedInterface.js";

function createMockMqttClient(connected = true) {
  const emitter = new EventEmitter();
  emitter.connected = connected;
  emitter.subscribedTopics = [];
  emitter.published = [];
  emitter.ended = false;

  emitter.subscribe = (topic, cb) => {
    emitter.subscribedTopics.push(topic);
    if (cb) cb(null);
  };
  emitter.publish = (topic, payload) => {
    emitter.published.push({ topic, payload });
  };
  emitter.end = () => {
    emitter.connected = false;
    emitter.ended = true;
  };
  return emitter;
}

test("validatePose accepts valid 3D and 6D poses and rejects invalid payloads", () => {
  assert.deepEqual(validatePose({ x: 10, y: -20.5, z: 300 }), { x: 10, y: -20.5, z: 300 });
  assert.deepEqual(
    validatePose({ x: 1, y: 2, z: 3, a: 90, b: 0, c: -90 }),
    { x: 1, y: 2, z: 3, a: 90, b: 0, c: -90 }
  );
  assert.equal(validatePose({ x: "10", y: 2, z: 3 }), null);
  assert.equal(validatePose({ x: 1, y: NaN, z: 3 }), null);
  assert.equal(validatePose({ x: 1, y: 2, z: 3, a: 90 }), null);
  assert.equal(validatePose([1, 2, 3]), null);
  assert.equal(validatePose(null), null);
});

test("subscribes on connect and forwards valid incoming poses", () => {
  const mockClient = createMockMqttClient(true);
  const received = [];

  initNodeRedConnection((pose) => received.push(pose), {
    mqttClient: mockClient,
    silent: true
  });

  mockClient.emit("connect");
  assert.deepEqual(mockClient.subscribedTopics, [DEFAULT_TOPICS.NEXT_POSE]);

  mockClient.emit("message", DEFAULT_TOPICS.NEXT_POSE, Buffer.from('{"x":120,"y":240,"z":360}'));
  assert.deepEqual(received, [{ x: 120, y: 240, z: 360 }]);

  closeNodeRedConnection(mockClient);
  assert.equal(mockClient.ended, true);
});

test("handles malformed JSON, invalid pose, and broker error without crashing", () => {
  const mockClient = createMockMqttClient(true);
  const received = [];

  initNodeRedConnection((pose) => received.push(pose), {
    mqttClient: mockClient,
    silent: true
  });

  assert.doesNotThrow(() => {
    mockClient.emit("message", DEFAULT_TOPICS.NEXT_POSE, Buffer.from("{broken-json"));
    mockClient.emit("message", DEFAULT_TOPICS.NEXT_POSE, Buffer.from('{"x":"bad","y":2,"z":3}'));
    mockClient.emit("error", new Error("ECONNREFUSED"));
  });

  assert.equal(received.length, 0);
  closeNodeRedConnection(mockClient);
});

test("publishes valid poses only when connected and refuses bad payloads", () => {
  const mockClient = createMockMqttClient(true);

  const ok = sendPoseToNodeRed({ x: 10, y: 20, z: 30 }, { mqttClient: mockClient, silent: true });
  assert.equal(ok, true);
  assert.equal(mockClient.published.length, 1);
  assert.equal(mockClient.published[0].topic, DEFAULT_TOPICS.CURRENT_POSE);
  assert.equal(mockClient.published[0].payload, '{"x":10,"y":20,"z":30}');

  const badPayload = sendPoseToNodeRed({ x: "oops", y: 20, z: 30 }, { mqttClient: mockClient, silent: true });
  assert.equal(badPayload, false);

  mockClient.connected = false;
  const offline = sendPoseToNodeRed({ x: 10, y: 20, z: 30 }, { mqttClient: mockClient, silent: true });
  assert.equal(offline, false);
});
