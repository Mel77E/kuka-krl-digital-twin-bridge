import test from "node:test";
import assert from "node:assert/strict";
import { parseKRLLine, parseKRLProgram } from "../src/krlParser.js";

test("parses valid LIN command with decimals and negatives", () => {
  const result = parseKRLLine("LIN {X 125.5, Y -40.25, Z 300}", { silent: true });
  assert.deepEqual(result, {
    type: "LINEAR_MOVE",
    schema_version: "1.0",
    target: { x: 125.5, y: -40.25, z: 300 }
  });
});

test("parses PTP command with optional A, B, C orientation and inline comment", () => {
  const result = parseKRLLine("ptp {X 10, Y 20, Z 30, A 90.0, B 0, C -180.5} ; home", { silent: true });
  assert.deepEqual(result, {
    type: "JOINT_MOVE",
    schema_version: "1.0",
    target: { x: 10, y: 20, z: 30 },
    orientation: { a: 90, b: 0, c: -180.5 }
  });
});

test("skips empty lines and semicolon comments cleanly", () => {
  assert.equal(parseKRLLine("", { silent: true }), null);
  assert.equal(parseKRLLine("   ; KRL comment line", { silent: true }), null);
});

test("enforces No Crash policy on malformed syntax and non-string inputs", () => {
  assert.equal(parseKRLLine("LIN {X 100, Y BAD, Z 200}", { silent: true }), null);
  assert.equal(parseKRLLine("UNKNOWN {X 1, Y 2, Z 3}", { silent: true }), null);
  assert.equal(parseKRLLine(null, { silent: true }), null);
  assert.equal(parseKRLLine(undefined, { silent: true }), null);
  assert.equal(parseKRLLine(12345, { silent: true }), null);
  assert.equal(parseKRLLine({ x: 1 }, { silent: true }), null);
});

test("parses multi-line KRL program and collects structured warnings", () => {
  const sample = [
    "; header",
    "PTP {X 0, Y 0, Z 500}",
    "LIN {X 10, Y BROKEN, Z 20}",
    "LIN {X 50.5, Y -10, Z 100}"
  ].join("\n");

  const { commands, warnings } = parseKRLProgram(sample, { silent: true });
  assert.equal(commands.length, 2);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].line, 3);
});
