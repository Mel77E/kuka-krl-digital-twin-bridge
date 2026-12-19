import { readFileSync } from "node:fs";
import { parseKRLProgram, validatePose } from "../src/index.js";

const source = readFileSync(new URL("./sample.src", import.meta.url), "utf8");
const { commands, warnings } = parseKRLProgram(source, { silent: true });

console.log("=== KUKA KRL -> IR v1.0 Pipeline Demo ===");
console.log("Parsed commands: " + commands.length + " | Skipped malformed lines: " + warnings.length + "\n");

commands.forEach((cmd, idx) => {
  const validTarget = validatePose(cmd.target);
  console.log("[Step " + (idx + 1) + "] " + cmd.type + " ->", JSON.stringify(validTarget));
});

if (warnings.length > 0) {
  console.log("\n=== Handled Gracefully (No Crash) ===");
  warnings.forEach((w) => {
    console.log("  Line " + w.line + ": " + w.raw);
  });
}
