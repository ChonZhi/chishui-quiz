import { readFile, writeFile } from "node:fs/promises";

const port = Number(process.env.CDP_PORT || 9223);
const url = process.argv[2];
const out = process.argv[3];
const width = Number(process.argv[4] || 390);
const height = Number(process.argv[5] || 844);
const action = process.argv[6] || "";
const waitMs = Number(process.argv[7] || 900);

if (!url || !out) {
  console.error("usage: node screenshot.mjs <url> <out.png> [width] [height] [action] [waitMs]");
  process.exit(2);
}

async function newPage() {
  const response = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" });
  if (!response.ok) throw new Error(`new page failed: ${response.status}`);
  return response.json();
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(JSON.stringify(message.error)));
        else resolve(message.result);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`timeout: ${method}`));
        }
      }, 15000);
    });
  }

  close() {
    this.ws.close();
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const page = await newPage();
const cdp = new CDP(page.webSocketDebuggerUrl);

await cdp.send("Page.enable");
await cdp.send("Runtime.enable");
await cdp.send("Network.enable");
await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
await cdp.send("Network.setBypassServiceWorker", { bypass: true });
await cdp.send("Emulation.setDeviceMetricsOverride", {
  width,
  height,
  deviceScaleFactor: 1,
  mobile: true,
  screenWidth: width,
  screenHeight: height,
});
await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await cdp.send("Page.navigate", { url });
await sleep(waitMs);

if (action) {
  const actionCode = action.startsWith("@") ? await readFile(action.slice(1), "utf8") : action;
  const result = await cdp.send("Runtime.evaluate", {
    expression: actionCode,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    console.error("ACTION ERROR", JSON.stringify(result.exceptionDetails));
  } else if (result.result && result.result.value !== undefined) {
    console.log("ACTION", JSON.stringify(result.result.value));
  }
  await sleep(650);
}

const metrics = await cdp.send("Runtime.evaluate", {
  expression:
    "JSON.stringify({innerWidth,innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,dpr:devicePixelRatio,bodyWidth:document.body.getBoundingClientRect().width,hash:location.hash})",
  returnByValue: true,
});
console.log("METRICS", metrics.result.value);

const shot = await cdp.send("Page.captureScreenshot", {
  format: "png",
  fromSurface: true,
  captureBeyondViewport: false,
});
await writeFile(out, Buffer.from(shot.data, "base64"));

const logs = await cdp.send("Runtime.evaluate", {
  expression: "JSON.stringify(window.__qaErrors||[]);",
  returnByValue: true,
});
console.log("ERRORS", logs.result.value);
console.log("WROTE", out);
cdp.close();
