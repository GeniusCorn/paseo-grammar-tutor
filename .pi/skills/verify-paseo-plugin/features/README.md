# paseo-grammar-tutor verification map

This directory is the maintained source for verifying the user-facing behavior of this
plugin in the real Paseo app. Read the index, then use the matching feature file as the
recipe. The harness and launch steps live in [`../SKILL.md`](../SKILL.md).

## Baseline preconditions

- Start the disposable daemon and Chromium from `../SKILL.md`; never drive `~/.paseo`.
- `scripts/doctor.sh` passes.
- The plugin is installed from this working tree and `plugin ls` reports `running`.
- The Chrome profile may be fresh. `verify.mjs` handles the setup wizard and the plugin
  approval dialog, which appear only on first use.

## Driving conventions

- Start every recipe from the Paseo home screen unless its preconditions say otherwise.
- Prefer the handles in `../SKILL.md` (accessible names and visible text) over DOM
  position. The app is React Native Web; pressables are real `<button>` elements.
- Run each command literally. `verify.mjs` drives one feature per run and writes evidence.
- Reload the plugin after a source edit before driving again.

## Proof and skip reporting

- Capture the action's result in the UI, not only the final screen.
- UI proof includes a screenshot with the app identity and the feature's end state visible.
- RPC proof includes the daemon side: `plugin ls --json` shows `running`, and
  `plugin logs` has no handler error.
- Record the feature ID, the entry point used, and the evidence directory with every proof.
- A precondition that cannot be met is reported as a failure with the attempted command.
  Do not report one entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph of user-visible behavior, then
four H2 sections: `Sub-features`, `How to get to it (user POV)`,
`Driving it with verify.mjs`, and `Gotchas`.

## Features

- [Greeting screen](./greeting-screen.md) covers opening the plugin screen from the sidebar
  and closing it again.
- [Create greeting](./greeting-rpc.md) covers the button that round-trips to the daemon RPC
  and shows the returned message.
- [External link](./external-link.md) covers the button that opens https://paseo.sh.

The plugin lifecycle itself (install, reload, disable, remove) is exercised by the launch
and cleanup steps in `../SKILL.md`; it is not a user-facing screen in the app.
