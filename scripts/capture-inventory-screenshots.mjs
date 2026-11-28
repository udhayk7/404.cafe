// ============================================================================
// 404.cafe — Capture Stage 8 Inventory Dashboard Screenshots via Chrome CDP
// ============================================================================

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ARTIFACTS_DIR = "/Users/udhaykrishna/.gemini/antigravity/brain/0daab09c-a448-4613-bdef-ad13b0ad545a";
const CHROME_PATH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const DEBUG_PORT = 9446;

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getDebuggerUrl() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`);
      if (res.ok) {
        const tabs = await res.json();
        if (tabs.length > 0 && tabs[0].webSocketDebuggerUrl) {
          return tabs[0].webSocketDebuggerUrl;
        }
      }
    } catch {
      // waiting for Chrome
    }
    await sleep(250);
  }
  throw new Error("Could not connect to Chrome DevTools Protocol");
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.msgId = 1;
    this.callbacks = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });

    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.callbacks.has(msg.id)) {
        const { resolve, reject } = this.callbacks.get(msg.id);
        this.callbacks.delete(msg.id);
        if (msg.error) {
          reject(new Error(msg.error.message));
        } else {
          resolve(msg.result);
        }
      }
    };
  }

  async send(method, params = {}) {
    const id = this.msgId++;
    return new Promise((resolve, reject) => {
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

async function main() {
  console.log("Starting Next.js production server on port 3000...");
  const nextServer = spawn("npm", ["start"], {
    cwd: "/Users/udhaykrishna/Documents/404",
    env: { ...process.env, PORT: "3000" },
    stdio: "ignore",
  });

  // Wait for server to be responsive
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch("http://localhost:3000/admin/inventory");
      if (res.ok) {
        console.log("Next.js server is ready!");
        break;
      }
    } catch {
      await sleep(250);
    }
  }

  console.log("Launching Headless Chrome on port", DEBUG_PORT);
  const chromeProcess = spawn(CHROME_PATH, [
    `--remote-debugging-port=${DEBUG_PORT}`,
    "--headless=new",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-networking",
    "--disable-gpu",
    "about:blank",
  ]);

  try {
    const wsUrl = await getDebuggerUrl();
    console.log("Connected to Chrome:", wsUrl);

    const cdp = new CDPClient(wsUrl);
    await cdp.connect();

    await cdp.send("Page.enable");
    await cdp.send("DOM.enable");

    // Navigate to /admin/inventory
    console.log("Navigating to /admin/inventory...");
    await cdp.send("Page.navigate", { url: "http://localhost:3000/admin/inventory" });
    await sleep(2500);

    // 1. Desktop 1440px
    console.log("Capturing 1440px Desktop View...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(800);

    const desktopShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage8_inventory_desktop_1440.png"),
      Buffer.from(desktopShot.data, "base64")
    );
    console.log("Saved stage8_inventory_desktop_1440.png");

    // 2. Tablet Landscape 1024px
    console.log("Capturing 1024px Tablet Landscape View...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1024,
      height: 768,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(800);

    const tabletLandscapeShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage8_inventory_tablet_1024.png"),
      Buffer.from(tabletLandscapeShot.data, "base64")
    );
    console.log("Saved stage8_inventory_tablet_1024.png");

    // 3. Tablet Portrait 768px
    console.log("Capturing 768px Tablet Portrait View...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 768,
      height: 1024,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(800);

    const tabletPortraitShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage8_inventory_tablet_768.png"),
      Buffer.from(tabletPortraitShot.data, "base64")
    );
    console.log("Saved stage8_inventory_tablet_768.png");

    // 4. Mobile 390px
    console.log("Capturing 390px Mobile View...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await sleep(800);

    const mobileShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage8_inventory_mobile_390.png"),
      Buffer.from(mobileShot.data, "base64")
    );
    console.log("Saved stage8_inventory_mobile_390.png");

    // 5. Open Receive Stock Modal on 1440px
    console.log("Capturing Receive Stock Modal on 1440px...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(400);

    await cdp.send("Runtime.evaluate", {
      expression: `
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Receive Stock'));
        if (btn) btn.click();
      `,
    });
    await sleep(800);

    const receiveModalShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage8_inventory_receive_modal_1440.png"),
      Buffer.from(receiveModalShot.data, "base64")
    );
    console.log("Saved stage8_inventory_receive_modal_1440.png");

    // Close modal
    await cdp.send("Runtime.evaluate", {
      expression: `
        const cancelBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Cancel'));
        if (cancelBtn) cancelBtn.click();
      `,
    });
    await sleep(400);

    // 6. Open Adjust Stock Modal on 1440px
    console.log("Capturing Adjust Stock Modal on 1440px...");
    await cdp.send("Runtime.evaluate", {
      expression: `
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Adjust Stock'));
        if (btn) btn.click();
      `,
    });
    await sleep(800);

    const adjustModalShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage8_inventory_adjust_modal_1440.png"),
      Buffer.from(adjustModalShot.data, "base64")
    );
    console.log("Saved stage8_inventory_adjust_modal_1440.png");

    cdp.close();
  } finally {
    chromeProcess.kill("SIGKILL");
    nextServer.kill("SIGKILL");
  }
}

main().catch((err) => {
  console.error("Screenshot capture failed:", err);
  process.exit(1);
});
