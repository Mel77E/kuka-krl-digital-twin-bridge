/**
 * PAR-01: Fault-Tolerant KUKA Robot Language (KRL) Parser
 * Converts native KRL motion commands into standard IR v1.0 schema objects
 * while enforcing a strict "No Crash" policy on malformed or non-string inputs.
 */

const MOTION_REGEX =
  /^(LIN|PTP)\s*\{\s*X\s+(-?\d+(?:\.\d+)?)\s*,\s*Y\s+(-?\d+(?:\.\d+)?)\s*,\s*Z\s+(-?\d+(?:\.\d+)?)(?:\s*,\s*A\s+(-?\d+(?:\.\d+)?)\s*,\s*B\s+(-?\d+(?:\.\d+)?)\s*,\s*C\s+(-?\d+(?:\.\d+)?))?\s*\}$/i;

export function parseKRLLine(line, options = {}) {
  const { silent = false } = options;

  try {
    if (typeof line !== "string") {
      if (line !== null && line !== undefined && !silent) {
        console.warn("[KRL-Parser] Non-string input skipped safely.");
      }
      return null;
    }

    const cleaned = line.split(";")[0].trim();
    if (cleaned === "") {
      return null;
    }

    const match = cleaned.match(MOTION_REGEX);
    if (!match) {
      if (!silent) {
        console.warn("[KRL-Parser] Invalid KRL format skipped -> " + cleaned);
      }
      return null;
    }

    const command = match[1].toUpperCase();
    const x = parseFloat(match[2]);
    const y = parseFloat(match[3]);
    const z = parseFloat(match[4]);

    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      if (!silent) {
        console.warn("[KRL-Parser] Non-finite coordinate skipped -> " + cleaned);
      }
      return null;
    }

    const irObject = {
      type: command === "LIN" ? "LINEAR_MOVE" : "JOINT_MOVE",
      schema_version: "1.0",
      target: { x, y, z }
    };

    if (match[5] !== undefined && match[6] !== undefined && match[7] !== undefined) {
      irObject.orientation = {
        a: parseFloat(match[5]),
        b: parseFloat(match[6]),
        c: parseFloat(match[7])
      };
    }

    return irObject;
  } catch (error) {
    if (!silent) {
      console.error("[KRL-Parser] Critical error caught (No Crash):", error);
    }
    return null;
  }
}

export function parseKRLProgram(programText, options = {}) {
  const commands = [];
  const warnings = [];

  if (typeof programText !== "string") {
    return { commands, warnings };
  }

  const lines = programText.split(/\r?\n/);
  lines.forEach((rawLine, index) => {
    const cleaned = rawLine.split(";")[0].trim();
    if (cleaned === "") {
      return;
    }

    const parsed = parseKRLLine(rawLine, options);
    if (parsed) {
      commands.push(parsed);
    } else {
      warnings.push({ line: index + 1, raw: cleaned });
    }
  });

  return { commands, warnings };
}
