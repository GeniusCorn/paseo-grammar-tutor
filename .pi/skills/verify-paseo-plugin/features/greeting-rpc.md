# Create greeting

The Greeting screen has a `Create greeting` button that sends `{ name: "Paseo" }` to the
plugin's daemon RPC and displays the returned message.

## Sub-features

- `rpc-create` sends the RPC from the real button and shows the daemon's answer.
- `rpc-state` keeps the placeholder until the mutation succeeds and shows no error.

## How to get to it (user POV)

- Open `Greeting` from the sidebar, then choose `Create greeting` on the screen.

## Driving it with verify.mjs

Preconditions:

- The Greeting screen opens and shows `Ask the daemon for a greeting.` (see
  [greeting-screen.md](./greeting-screen.md)).
- The plugin subprocess is `running`; `scripts/doctor.sh` confirms it.

- **Create the greeting.** Choose `Create greeting`. Run
  `node .pi/skills/verify-paseo-plugin/scripts/verify.mjs --feature rpc --out <dir>`.
  The text `Hello, Paseo!` replaces the placeholder.
- **Confirm the daemon side.** Run
  `paseo --home /tmp/paseo-verify-home plugin ls --json > <dir>/plugin.json` and
  `paseo --home /tmp/paseo-verify-home plugin logs paseo-grammar-tutor > <dir>/plugin.log`.
  `plugin.json` reports `running`; `plugin.log` has no handler or validation error.
- **Proof.** `<dir>/greeting-rpc.png` shows `Hello, Paseo!`, and `<dir>/result.json`
  records the message and `"pass": true`.

## Gotchas

- `Hello, Paseo!` is produced by `server/greeting.ts`; it does not exist in client code.
  Seeing it is the round-trip proof. Do not replace the button with a direct RPC call.
- A failed RPC leaves the placeholder in place and shows React Query's error state. Check
  `plugin.log` for the Zod validation error before changing the screen.
- Clicking again issues a second mutation; the message stays the same, so a second click
  proves nothing extra.
- The button is an aria-label (`Create greeting`), not a text query; its child `Text` has
  the same words.
