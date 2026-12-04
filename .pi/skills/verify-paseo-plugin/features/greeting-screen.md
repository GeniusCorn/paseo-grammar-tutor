# Greeting screen

The plugin adds a Greeting row to the sidebar header and a full screen titled `Greeting`
that shows a placeholder until a message is created.

## Sub-features

- `screen-open` opens the Greeting screen from the sidebar row.
- `screen-close` closes the screen with the header close control.

## How to get to it (user POV)

- Open Paseo and choose `Greeting` in the sidebar header, below `Schedules`.
- Close the screen with the `X` control at the right end of the screen header.

## Driving it with verify.mjs

Preconditions:

- The disposable daemon and Chromium from `../SKILL.md` are running.
- The plugin is allowed in this browser profile; `verify.mjs` clicks `Allow` if the
  approval dialog appears.

- **Open the screen.** Choose `Greeting`. Run
  `node .pi/skills/verify-paseo-plugin/scripts/verify.mjs --feature screen --out <dir>`.
  The screen shows `Ask the daemon for a greeting.` and the header title `Greeting`.
- **Close the screen.** Choose the `Close plugin` control. Run
  `node .pi/skills/verify-paseo-plugin/scripts/verify.mjs --feature close --out <dir>`.
  The Greeting screen disappears and `Create greeting` is no longer on screen;
  `result.json` records `screenClosed`.
- **Proof.** Run `verify.mjs --feature screen`. `<dir>/greeting-screen.png` shows the
  sidebar row, the screen title, and the placeholder text. `--feature close` writes
  `greeting-closed.png` showing the screen gone.

## Gotchas

- The row is an icon row drawn by `SidebarRow`; its visible label comes from the
  registered sidebar title. A missing row means the plugin is not allowed or not running,
  not that the row is unlabeled.
- The screen header close control is named `Close plugin`, not `Close`; `Close` belongs to
  the settings and menu overlays.
- With more than one host connected, Paseo adds a host picker and shows the screen once.
  The screen only exists on the host that runs the plugin.
- The first load of a fresh browser profile shows the setup wizard over the app. Close it
  with `Skip setup` before clicking the sidebar.
