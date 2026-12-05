---
name: verify-paseo-plugin
description: Verify this Paseo plugin (Greeting screen, RPC, external link) in the real Paseo web UI using a disposable daemon and headless Chromium. Use when asked to prove plugin behavior, check a UI change, reproduce a plugin bug, or capture verification evidence.
---

# Verify paseo-grammar-tutor

The Greeting flow under `features/` is left over from the scaffold and no longer applies: the
plugin now appends a review card under each user message. Drive a real message and read the card
instead of the Greeting screen.

Drives the real Paseo app. A disposable daemon is started on port 16767 with its own
home in `/tmp`, the plugin is installed from this working tree, and headless Chromium
(debug port 19222) clicks the real UI. The user's daemon at `~/.paseo` is never touched.

The surface is the web client served by the daemon (`features.webUi`), not the Electron
shell. Both run the same client bundle, but desktop-only chrome and the native mobile
link path are outside this harness.

Run every command below **on the host** (the machine with `paseo`, Node, and Chromium),
through `tmux_run`; read long-lived job output with `tmux_jobs` `output`. Commands assume
the repo root as cwd.

## Launch

```bash
# once per checkout, after dependency changes
npm install
npm run typecheck
```

Start the disposable daemon (tmux job name `verify-daemon`, keep it running):

```bash
H=/tmp/paseo-verify-home
rm -rf "$H" && mkdir -p "$H"
cat > "$H/config.json" <<'JSON'
{"pluginsEnabled":true,"daemon":{"listen":"127.0.0.1:16767"},"features":{"webUi":{"enabled":true}}}
JSON
PASEO_WEB_UI_ENABLED=true paseo --home "$H" daemon run
```

Wait for `Daemon web UI mounted` and `ready to start listening` in the job output, then
install the working tree (once, and again after dependency or manifest changes):

```bash
paseo --home /tmp/paseo-verify-home plugin install "$PWD"
paseo --home /tmp/paseo-verify-home plugin ls
```

`plugin ls` must show `paseo-grammar-tutor  running  yes`. A source edit needs
`paseo --home /tmp/paseo-verify-home plugin reload paseo-grammar-tutor` before the next drive.

Start headless Chromium (tmux job name `verify-chrome`, keep it running). The popup flag
is required: the external-link check opens a tab from a script click.

```bash
CHROME=$(ls ~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome | tail -1)
rm -rf /tmp/paseo-verify-chrome
"$CHROME" --headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage \
  --disable-popup-blocking --remote-debugging-address=127.0.0.1 \
  --remote-debugging-port=19222 --user-data-dir=/tmp/paseo-verify-chrome about:blank
```

Ready means the doctor passes:

```bash
bash .pi/skills/verify-paseo-plugin/scripts/doctor.sh
```

## Doctor

`scripts/doctor.sh` is read-only and checks: daemon home is the `/tmp` one (not `~/.paseo`),
listens on 127.0.0.1:16767, serves `<title>Paseo</title>`, `paseo-grammar-tutor` is `running`,
Chrome's debug port answers, and `paseo --version` satisfies `requirements.paseo`.
Run it first whenever a drive fails or an instance looks stale.

## Drive

`scripts/verify.mjs` connects to Chrome, opens the web app, clears the first-run setup
wizard if present, allows the plugin on first use, then drives the feature with DOM
clicks. Pick one feature per proof. `<stamp>` is a unique run name, conventionally
`$(date -u +%Y%m%dT%H%M%SZ)`:

```bash
# RPC round trip: Greeting -> Create greeting -> "Hello, Paseo!"
node .pi/skills/verify-paseo-plugin/scripts/verify.mjs \
  --feature rpc --out verification/evidence/<stamp>

# Screen opens from the sidebar
node .pi/skills/verify-paseo-plugin/scripts/verify.mjs \
  --feature screen --out verification/evidence/<stamp>

# Screen closes with the header control
node .pi/skills/verify-paseo-plugin/scripts/verify.mjs \
  --feature close --out verification/evidence/<stamp>

# External link opens a new tab at https://paseo.sh
node .pi/skills/verify-paseo-plugin/scripts/verify.mjs \
  --feature link --out verification/evidence/<stamp>
```

Stable handles used (do not swap for coordinates):

| Handle | What it is |
| --- | --- |
| text `Greeting` | Sidebar header row registered by `index.client.tsx` |
| text `Ask the daemon for a greeting.` | Screen before the mutation |
| aria-label `Create greeting` | The `Pressable` that calls the RPC |
| aria-label `Open paseo.sh` | The `Pressable` that opens the external link |
| aria-label `Close plugin` | The screen header's close control |
| text `Hello, Paseo!` | Daemon handler output, only appears after a successful RPC |

The app renders React Native Web as real `<button>` elements, so `verify.mjs` calls
`element.click()`. Do not switch to mouse coordinates: a mouse click at the plugin
approval dialog's "Allow" button was recorded as `declined` because the modal backdrop
wins hit-testing; the DOM click records `approved`.

## Evidence

Each run writes to the `--out` directory and must leave these files:

- `result.json` — feature, pass flag, message/opened URL, timestamps, error text on failure
- `greeting-rpc.png` / `greeting-screen.png` / `greeting-closed.png` / `external-link.png` —
  the end state

Add the daemon side to the same directory:

```bash
OUT=verification/evidence/<stamp>
paseo --home /tmp/paseo-verify-home plugin ls --json > "$OUT/plugin.json"
paseo --home /tmp/paseo-verify-home plugin logs paseo-grammar-tutor > "$OUT/plugin.log"
```

Proof standards: click the real sidebar item and the real button, capture the screen
after the resulting state, and confirm the daemon side (`plugin.json` shows `running`,
`plugin.log` has no handler error). `Hello, Paseo!` exists only in the server handler
(`server/greeting.ts`), so seeing it in the app is the round-trip proof. Never substitute
`page.evaluate` calls to the RPC or test-only endpoints for the user path.

A failure writes `result.json` with `pass: false`, the error, and `screenText`, and exits
non-zero. Read `screenText` first: a missing `Greeting` row means the plugin is not
allowed on this host (clear `@paseo:plugin-execution-approvals` from the Chrome profile
and re-run) or not `running`.

## Cleanup

Always stop the two jobs you started (the start output prints their ids; stop them with
`tmux_jobs` `stop`), then remove the scratch state:

```bash
rm -rf /tmp/paseo-verify-home /tmp/paseo-verify-chrome
```

Never kill by process name. Cleanup never touches `verification/evidence/`: after
teardown the evidence directory still contains the screenshots, `result.json`,
`plugin.json`, and `plugin.log`.

## Helpers

- `scripts/doctor.sh` — read-only health check described above. No arguments.
- `scripts/verify.mjs` — CDP driver. `--feature rpc|screen|close|link`, `--out <dir>`,
  `--url http://127.0.0.1:16767/`, `--port 19222`, `--timeout 30000`.
  Node 24+ only; no dependencies. Needs the Chrome from Launch.

Ports 16767 and 19222 are chosen to avoid the user's daemon and other dev servers. If one
is taken, change it in the config heredoc, `doctor.sh`, the Chrome flag, and `--url` /
`--port` together; do not stop the process that holds it.

Feature map: [`features/`](features/README.md). An `rpc` proof also covers the Greeting
screen, but it does not cover `close` or the external link; verify those separately when a
change touches them.
