// Drives the real Paseo web UI against the disposable verification daemon.
// Usage: node verify.mjs --out <evidence-dir> [--feature rpc|screen|link]
//        [--url http://127.0.0.1:16767/] [--port 19222] [--timeout 30000]
// Node 24+ only, no dependencies: talks CDP to the Chrome started in SKILL.md.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, arg, index, all) => {
    if (arg.startsWith("--")) pairs.push([arg.slice(2), all[index + 1]]);
    return pairs;
  }, []),
);
const url = args.url ?? "http://127.0.0.1:16767/";
const debugPort = args.port ?? "19222";
const feature = args.feature ?? "rpc";
const timeout = Number(args.timeout ?? 30000);
const out = args.out;
if (!out) throw new Error("Pass --out <evidence-dir>");

mkdirSync(out, { recursive: true });
const target = await fetch(
  `http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(url)}`,
  { method: "PUT" },
).then((response) => response.json());
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve, { once: true });
  ws.addEventListener("error", reject, { once: true });
});

let id = 0;
const pending = new Map();
ws.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result);
  }
});
const send = (method, params = {}) => {
  const messageId = ++id;
  ws.send(JSON.stringify({ id: messageId, method, params }));
  return new Promise((resolve, reject) => pending.set(messageId, { resolve, reject }));
};
const evaluate = async (expression) => {
  const result = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const bodyText = () => evaluate("document.body.innerText");
const waitForText = async (text) => {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if ((await bodyText()).includes(text)) return;
    await sleep(250);
  }
  throw new Error(`Timed out waiting for "${text}". Screen text:\n${await bodyText()}`);
};
// React Native Web renders pressables as real buttons, so a DOM click is enough.
// Coordinates are unreliable here: a mouse click at the Allow button's center
// was recorded as "declined" by the app, so always click the element itself.
const click = async (name) => {
  const clicked = await evaluate(`(() => {
    const node = [...document.querySelectorAll('[role="button"], button, [role="link"], [aria-label]')]
      .find((element) => {
        const label = element.getAttribute('aria-label');
        const text = element.innerText.trim();
        return element.getBoundingClientRect().width > 0 &&
          (label === ${JSON.stringify(name)} || text === ${JSON.stringify(name)});
      });
    if (!node) return false;
    node.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`No visible pressable named "${name}". Screen text:\n${await bodyText()}`);
  await sleep(300);
};
const screenshot = async (name) => {
  const shot = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(out, name), Buffer.from(shot.data, "base64"));
  return name;
};
const targetUrls = () =>
  fetch(`http://127.0.0.1:${debugPort}/json/list`)
    .then((response) => response.json())
    .then((targets) => targets.map((item) => item.url));

const result = { feature, url, startedAt: new Date().toISOString(), pass: false };
try {
  await send("Page.enable");
  await send("Runtime.enable");
  await waitForText("New workspace");
  if ((await bodyText()).includes("Skip setup")) await click("Skip setup");
  if ((await bodyText()).includes("Allow plugin in this app?")) await click("Allow");
  // A restored session can already have the screen open; clicking the row again is a no-op.
  if (!(await bodyText()).includes("Ask the daemon for a greeting.")) {
    await waitForText("Greeting");
    await click("Greeting");
  }
  await waitForText("Ask the daemon for a greeting.");
  result.screenOpened = true;

  if (feature === "screen") {
    result.evidence = await screenshot("greeting-screen.png");
  } else if (feature === "close") {
    await click("Close plugin");
    const started = Date.now();
    while (Date.now() - started < timeout) {
      if (!(await bodyText()).includes("Create greeting")) break;
      await sleep(250);
    }
    if ((await bodyText()).includes("Create greeting")) {
      throw new Error("Greeting screen is still open after Close plugin");
    }
    result.screenClosed = true;
    result.evidence = await screenshot("greeting-closed.png");
  } else if (feature === "rpc") {
    await click("Create greeting");
    await waitForText("Hello, Paseo!");
    result.message = await evaluate(
      `[...document.querySelectorAll('div')]
        .filter((element) => element.innerText.startsWith('Hello, Paseo!'))
        .sort((a, b) => a.innerText.length - b.innerText.length)[0]?.innerText`,
    );
    result.evidence = await screenshot("greeting-rpc.png");
  } else if (feature === "link") {
    await click("Open paseo.sh");
    const started = Date.now();
    while (Date.now() - started < 10000) {
      const opened = (await targetUrls()).find((item) => item.startsWith("https://paseo.sh"));
      if (opened) {
        result.openedUrl = opened;
        break;
      }
      await sleep(250);
    }
    if (!result.openedUrl) throw new Error("Clicking Open paseo.sh opened no tab at https://paseo.sh");
    result.evidence = await screenshot("external-link.png");
  } else {
    throw new Error(`Unknown --feature "${feature}" (use rpc, screen, close, or link)`);
  }
  result.pass = true;
} catch (error) {
  result.error = String(error.stack ?? error);
  result.screenText = await bodyText().catch(() => "");
  throw error;
} finally {
  result.finishedAt = new Date().toISOString();
  writeFileSync(join(out, "result.json"), JSON.stringify(result, null, 2));
  ws.close();
}
console.log(`PASS ${feature} -> ${out}`);
