// ============================================================================
// 404.cafe — Capture Stage 7 Kitchen Dashboard Screenshots via Chrome DevTools Protocol
// Captures:
// 1. Desktop 1440px KDS Board (4 Kanban Columns)
// 2. Tablet Landscape 1024px (iPad 10.2" / Samsung Tab 10.5")
// 3. Tablet Portrait 768px (iPad Vertical Station)
// 4. Mobile 390px
// 5. Kitchen Rush & Wait Override Modal (1440px)
// 6. Completed Orders Today View (1440px)
// ============================================================================

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ARTIFACTS_DIR = "/Users/udhaykrishna/.gemini/antigravity/brain/0daab09c-a448-4613-bdef-ad13b0ad545a";
const CHROME_PATH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const DEBUG_PORT = 9445;

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getDebuggerUrl() {
  for (let i = 0; i < 25; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`);
      if (res.ok) {
        const tabs = await res.json();
        if (tabs.length > 0 && tabs[0].webSocketDebuggerUrl) {
          return tabs[0].webSocketDebuggerUrl;
        }
      }
    } catch {
      // wait for Chrome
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

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.msgId++;
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function capture() {
  console.log("Launching Headless Chrome on port", DEBUG_PORT);
  const chromeProc = spawn(CHROME_PATH, [
    "--headless",
    `--remote-debugging-port=${DEBUG_PORT}`,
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

    // Navigate to /kitchen
    console.log("Navigating to /kitchen...");
    await cdp.send("Page.navigate", { url: "http://localhost:3000/kitchen" });
    await sleep(3000);

    // 1. Desktop 1440px
    console.log("Capturing 1440px Desktop KDS...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(800);

    const desktopShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage7_kitchen_desktop_1440.png"),
      Buffer.from(desktopShot.data, "base64")
    );
    console.log("Saved stage7_kitchen_desktop_1440.png");

    // 2. Tablet Landscape 1024px (iPad 10.2")
    console.log("Capturing 1024px Tablet Landscape KDS...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1024,
      height: 768,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(800);

    const tabletLandscapeShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage7_kitchen_tablet_1024.png"),
      Buffer.from(tabletLandscapeShot.data, "base64")
    );
    console.log("Saved stage7_kitchen_tablet_1024.png");

    // 3. Tablet Portrait 768px
    console.log("Capturing 768px Tablet Portrait KDS...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 768,
      height: 1024,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(800);

    const tabletPortraitShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage7_kitchen_tablet_768.png"),
      Buffer.from(tabletPortraitShot.data, "base64")
    );
    console.log("Saved stage7_kitchen_tablet_768.png");

    // 4. Mobile 390px
    console.log("Capturing 390px Mobile KDS...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await sleep(800);

    const mobileShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage7_kitchen_mobile_390.png"),
      Buffer.from(mobileShot.data, "base64")
    );
    console.log("Saved stage7_kitchen_mobile_390.png");

    // 5. Open Kitchen Rush & Wait Override Modal
    console.log("Opening Kitchen Rush Modal on 1440px...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(400);

    await cdp.send("Runtime.evaluate", {
      expression: `
        const rushBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Rush') || b.textContent.includes('Store'));
        if (rushBtn) rushBtn.click();
      `,
    });
    await sleep(800);

    const rushModalShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage7_kitchen_rush_modal_1440.png"),
      Buffer.from(rushModalShot.data, "base64")
    );
    console.log("Saved stage7_kitchen_rush_modal_1440.png");

    // Close modal
    await cdp.send("Runtime.evaluate", {
      expression: `
        const closeBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Close');
        if (closeBtn) closeBtn.click();
      `,
    });
    await sleep(500);

    // 6. View Completed Orders Tab
    console.log("Switching to Completed Today tab...");
    await cdp.send("Runtime.evaluate", {
      expression: `
        const completedBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Completed Today'));
        if (completedBtn) completedBtn.click();
      `,
    });
    await sleep(800);

    const completedShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage7_kitchen_completed_1440.png"),
      Buffer.from(completedShot.data, "base64")
    );
    console.log("Saved stage7_kitchen_completed_1440.png");

    cdp.close();
    console.log("All 6 Kitchen screenshots captured successfully!");
  } finally {
    chromeProc.kill();
  }
}

capture().catch((err) => {
  console.error("Screenshot capture error:", err);
  process.exit(1);
});
