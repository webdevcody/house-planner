# Planner runtime check

Run on a quiet desktop with Node 22.14+ and installed Chrome. Keep the display on, the benchmark window visible, and the refresh rate and power settings unchanged. Each trial opens a new Chrome process with a temporary profile. The runner starts each checkout's `server.js` `planner()` on a free loopback port with an empty CLI search path for the application. No page is published and no assistant request is made.

Place `runtime.mjs` and `report.mjs` in the migrated checkout's `test` directory. From that checkout, prepare a separate vanilla checkout and build the local production assets:

```sh
git clone https://github.com/webdevcody/house-planner ../vanilla
git -C ../vanilla checkout --detach 879f88ee9ce894af9f3fb4a131972cc4beae9ec0
(cd ../vanilla && npm ci)
npm ci
npm run build:local
node test/runtime.mjs ../vanilla . > /tmp/planner.jsonl
node test/report.mjs /tmp/planner.jsonl
```

Use a fresh output path. For a quick pilot set `TRIALS=1`. For a single checkout pass only that directory. The full default run alternates target order by round and tests the sample then a valid connected 8 × 9 grid (72 rooms, 127 doors), five times each. Target 0 is the first command-line directory. `CHROME_PATH` optionally selects an installed Chromium executable.

- **Startup** runs from navigation start until the visible SVG accepts Draw room and changes tool mode. Browser launch, server start and any build are excluded. An actual mouse drag must later add and save a room. Resource Timing counts all completed navigation and resource transfers at startup, then before and after 3D. “Initial JS” is decoded JS body size, not transfer size.
- **Interaction** measures browser animation-frame timestamps during a 90-step room drag, undo, 90-step pan, 64 wheel inputs and a 1.9-second W walk through a door. Undo is not timed. The script checks the saved room count, pan displacement, changed zoom, changed canvas pixels and Kitchen arrival. It counts frames with changed draft text, transform, zoom or map pose. Frame intervals are not input latency or GPU presentation times. Slow-frame counts pool all trials; timing percentiles summarize individual trials.
- **3D entry** runs from click dispatch until a frame callback sees a visible canvas, a WebGL2 clear and the active room on the minimap. A clear counter wraps the browser method, not application code. Entry includes lazy fetch time but does not wait for physical display scanout. No software graphics override is requested; verify the reported renderer.
- **Idle and retention** use Chrome's main-thread `TaskDuration` during approximately 500 ms each of 2D, stationary 3D and post-exit 2D. Heap, node, listener and canvas counts compare the first and sixth exits after forced garbage collection. These short checks can reveal lingering work but cannot rule out a leak or measure GPU memory.

Investigate repeatable increases over 10% in interaction timings, including frame tails, in light of refresh cadence, variation and actual visible updates. Compare only runs made under the same conditions. This is a local desktop check, not a mobile, network or all-device estimate.
