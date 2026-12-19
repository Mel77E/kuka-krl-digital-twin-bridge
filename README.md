# KUKA KRL Digital Twin Bridge

Fault-tolerant (**"No Crash"**) **KUKA Robot Language (KRL) -> IR v1.0 parser (`PAR-01`)** and **bi-directional MQTT / Node-RED Digital Twin bridge (`INT-03`)** built with modern Node.js (ES Modules).

Designed for industrial robotics simulation pipelines where malformed motion commands, corrupted JSON payloads, or intermittent MQTT broker outages must never crash the runtime loop.

## Architecture

```mermaid
flowchart LR
    A[KRL Motion Stream<br/>LIN / PTP + Inline Comments] --> B[PAR-01: KRL Parser<br/>Strict No-Crash Guard]
    B --> C[IR v1.0 Schema<br/>LINEAR_MOVE / JOINT_MOVE]
    C --> D[INT-03: MQTT Bridge<br/>Pose Validation & Error Guard]
    D -- Publish: robot/current_pose --> E[(MQTT Broker<br/>Mosquitto)]
    E -- Subscribe: robot/next_pose --> D
    E <--> F[Node-RED UI /<br/>Digital Twin Simulation]
```

## Engineering & Safety Highlights

* **Strict "No Crash" Policy (`PAR-01`):** Safely ignores empty lines, full/inline semicolon (`;`) comments, malformed syntax, and non-string inputs without throwing uncaught exceptions. Supports `LIN` and `PTP` commands, negative/floating-point `X, Y, Z` coordinates, and optional `A, B, C` orientation axes.
* **Resilient Bi-Directional MQTT Bridge (`INT-03`):** Configures broker URL and topic names via environment variables (`MQTT_BROKER_URL`), guards against unhandled broker `error` / `offline` events, validates every inbound and outbound pose (`Number.isFinite` checks), and refuses invalid payloads before publishing.
* **Zero-Broker Unit Testing:** Uses Node.js built-in test runner (`node --test`) with dependency-injected mock MQTT clients so every failure mode (corrupted JSON, bad types, offline broker, `ECONNREFUSED`) is verified automatically in CI.

## Repository Structure

```text
kuka-krl-digital-twin-bridge/
├── .github/workflows/ci.yml       # Automated Node 22 test & demo verification
├── examples/
│   ├── sample.src                 # Synthetic KRL program with deliberate malformed lines
│   └── demo.js                    # End-to-end parser & validation demo
├── src/
│   ├── krlParser.js               # PAR-01: KRL line & multi-line program parser
│   ├── nodeRedInterface.js        # INT-03: Fault-tolerant MQTT / Node-RED bridge
│   └── index.js                   # Clean ES module public API exports
├── tests/
│   ├── krlParser.test.js          # Parser & No-Crash unit tests
│   └── nodeRedInterface.test.js   # Mocked MQTT bridge, validation & error tests
├── .env.example                   # Environment variable template
├── docker-compose.yml             # Optional local Mosquitto + Node-RED stack
└── package.json
```

## Quick Start

### Run Demo & Automated Tests (No Broker Required)

```bash
npm install
npm run demo
npm test
```

### Run Optional Local MQTT + Node-RED Stack (Docker)

```bash
cp .env.example .env
docker compose up -d
```

Node-RED will be available at `http://localhost:1880` and Mosquitto at `mqtt://localhost:1883`.

## Synthetic Data Notice

All motion coordinates and KRL programs in `examples/sample.src` are synthetic test sequences created for simulation and verification.

---
---

*Disclaimer: All KRL motion programs, pose trajectories, MQTT payloads, and digital twin configurations in this repository are fully synthetic and developed independently for demonstration purposes based on publicly available KRL syntax. KUKA and KRL are trademarks of their respective owners; this project is an independent portfolio implementation and is not affiliated with or endorsed by KUKA.*

*Copyright (c) 2026 Melda Elmas. All rights reserved. Published for technical evaluation and portfolio review.*

