# External link

The Greeting screen has an `Open paseo.sh` button. In the web app it opens
https://paseo.sh in a new browser tab; on native platforms it hands the URL to the system
browser.

## Sub-features

- `link-open` opens https://paseo.sh without navigating the Paseo app away from the screen.

## How to get to it (user POV)

- Open `Greeting` from the sidebar, then choose `Open paseo.sh`.

## Driving it with verify.mjs

Preconditions:

- The Greeting screen is open.
- Chromium was started with `--disable-popup-blocking`, as in `../SKILL.md`; without it the
  popup from a script click is blocked and this check fails.

- **Open the link.** Choose `Open paseo.sh`. Run
  `node .pi/skills/verify-paseo-plugin/scripts/verify.mjs --feature link --out <dir>`.
  A new tab is created at https://paseo.sh, and the original tab still shows the Greeting
  screen. `result.json` records `openedUrl`.
- **Proof.** `<dir>/external-link.png` shows the Paseo screen after the click, and
  `<dir>/result.json` has `openedUrl` beginning with `https://paseo.sh` and
  `"pass": true`.

## Gotchas

- The browser check proves a tab was created; it does not prove the remote site loaded.
  The proof is the opener behavior, not paseo.sh's content.
- The DOM click in `verify.mjs` is not a trusted user gesture. Popup blocking must be off
  for the tab to appear; that is why the launch command includes the flag.
- Native clients go through `Linking.openURL` in `client/web.ts`. This web harness cannot
  verify the native path; do not claim it from a web run.
- If a tab is already open at paseo.sh from an earlier failed attempt, the check can pass
  on a stale target. Close extra tabs or use a fresh Chrome profile before re-running.
