# House Planner

A local floor-plan editor with a first-person walkthrough and optional Codex CLI proposals. Built with React and TanStack Start. No hosted account or in-app API keys. This pilot explores layouts, not construction drawings.

## GitHub Pages

[Open House Planner](https://webdevcody.github.io/house-planner/) to edit in 2D and walk in 3D. Assistant requires the [local app](#run-locally). Browser saves do not sync between Pages and the local app.

Select **Settings → Pages → Source → GitHub Actions** once. Each push to `main`, including a merged pull request, runs the checks below. Only the tested `dist/` directory is deployed. It contains browser assets and their licenses, not the Node server or Codex CLI bridge. A queued deployment skips publication if `main` has moved on.

## Run locally

Use macOS or Linux with Node.js 22.14+ (tested on Node 24) and a recent WebGL 2 browser. Extract the ZIP, open a terminal in the directory containing `package.json`, then run:

```sh
npm ci
npm start
```

Open **http://127.0.0.1:4173/**. Keep the terminal open. Stop with Ctrl+C. If needed, use `PORT=4174 npm start` and follow the printed address. The app accepts the printed loopback host only. Keep the same browser profile, host and port to see saved work.

For chat, install the current [Codex CLI](https://developers.openai.com/codex/cli/) on that same computer. Check `codex --version` (the flags target 0.180.0), `codex login` and `codex login status`. Restart the server if you changed PATH. Editing and walking do not require a Codex login.

## Verify a second story first

1. Start with **My house → Load sample**. Note the living room, kitchen and connecting door on Floor 1.
2. In Assistant, choose **Add a second story**. Use the arrow to review what leaves your machine. Choose **Send to Codex**. This uses your own local CLI session and may consume your allowance.
3. Inspect the upstairs bedroom and stair marker. Use the floor menu to compare the original rooms. **Discard** should leave one story. Submit again and **Apply**. A clarification instead of a preview needs a more specific request.
4. On Floor 2 select **3D Walk**, then **Go down**. Hold W to enter the kitchen. Return to **2D Plan**. Undo should remove the bedroom and stairs without changing the kitchen or living room. Redo and reload, then check Floor 2 again.
5. Also try “Add a 10 × 12 ft office west of the living room” and “Attach a 12 × 20 ft garage east of the kitchen.” Verify the connecting doors and vehicle opening. Removing an upper story requires confirmation.

## Controls and limits

- In **3D Walk**, the upper-right minimap stays aligned with the 2D plan. The orange dot marks your position, the arrow points where you face, and the highlighted room matches the floor and room label. Gaps are doorways and striped rectangles are stair landings. Change floors at the stairs or with the floor menu.
- Select a room to rename, resize or delete it. Width and depth extend from its northwest corner. Full shared edges move together. Sizes use ½ ft increments, 4–100 ft per dimension. Draw rooms by dragging. Click a wall to place a 3 ft door or 8 ft vehicle opening. Select an opening to remove it. Use Pan, the mouse wheel or Fit to navigate.
- Use **Floor 1 → Add floor 2** for manual stairs over the selected room or first ground-floor room. Choose a floor to inspect it. In 3D use WASD or arrows, drag to look and use the stair button near a landing. Stairs switch floors; there is no continuous climb. Walls block movement. Decorative furnishings do not. Exterior openings are visible but walking is limited to the interior.
- One house autosaves to this browser's local storage. Undo/redo is in memory for the current tab. Use one tab, not concurrent edits across tabs. Clearing site data removes the saved plan. The app does not export files or sync plans.
- The assistant handles named room additions and renames, attached garages, and adding or removing the upper story. Each request is independent; include needed details when revising. Only the current prompt and shown plan context (including room names) are passed to Codex, not prior chat. Do not put private information in names or prompts.
- The loopback server calls `codex exec` without a shell in a fresh temporary directory, with read-only sandboxing, user config ignored and structured output. Codex uses its existing authentication and contacts its model. The server validates proposed operations; the UI previews them on a copy before Apply. Missing CLI, malformed output, timeouts and changed base plans do not commit edits. Do not publish or proxy this server.
- The CLI integration was tested with a controlled local executable, not a real signed-in session. If an installed CLI fails, check its version, login status, internet access and usage allowance. If 3D cannot start, enable browser hardware acceleration.

## Project structure

TanStack Start prerenders a data-free shell. The index route mounts the React planner in the browser. No plans or prompts go into the HTML. `npm start` automatically builds production assets, then runs the loopback server. Restart it after source edits. For a build without a listener, use `npm run build:local`.

- `src/routes` and `src/Planner.jsx`: document, workspace and view selection.
- `src/editor`: toolbar, dialogs, inspector, plan history and browser storage.
- `src/plan`: geometry, validation, edits and proposals shared with the local server.
- `src/drawing`: SVG layers, pointer tools, pan and zoom.
- `src/walk`: lazy-loaded Three.js scene, movement, collision and minimap.
- `src/assistant`: local request review, conversation and preview controls.
- `server.js` and `server/`: origin and request checks, client asset serving, structured proposal schema and CLI execution.

`npm run build` builds for `/house-planner/` and copies **only** the static client to `dist/` for Pages. Local builds use `.output/local/client/` and do not replace the Pages artifact. The local server permits Start's generated inline bootstrap by its exact content hash.

## Automated checks

```sh
npm test
npm run test:ui
npm run build
npm run test:pages
```

For a side-by-side production comparison, follow the [runtime check](test/runtime.md). The scripts are included in `test/`.

The browser suites require installed Google Chrome. Set `CHROME_PATH` to an absolute Chromium executable path if needed. Local app tests run on ephemeral loopback ports with an isolated PATH and test-only CLI fixture. They never use your Codex login. The fixture is not enabled by `npm start`. The Pages test serves just the built site under `/house-planner/` without the local API.
