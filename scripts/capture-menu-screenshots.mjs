// ============================================================================
// 404.cafe — Capture Stage 9 Menu Management Screenshots via Chrome CDP
// ============================================================================

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ARTIFACTS_DIR = "/Users/udhaykrishna/.gemini/antigravity/brain/0daab09c-a448-4613-bdef-ad13b0ad545a";
const CHROME_PATH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const DEBUG_PORT = 9448;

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

  async eval(expression) {
    const res = await this.send("Runtime.evaluate", { expression, returnByValue: true });
    return res.result?.value;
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
      const res = await fetch("http://localhost:3000/admin/menu");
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
    await cdp.send("Runtime.enable");

    // Navigate to /admin/menu
    console.log("Navigating to /admin/menu...");
    await cdp.send("Page.navigate", { url: "http://localhost:3000/admin/menu" });
    await sleep(3000);

    // 1. Desktop 1440px - Products & Variants Tab
    console.log("1. Capturing Desktop 1440px Products Tab...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(800);

    const shot1 = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage9_menu_products_desktop_1440.png"),
      Buffer.from(shot1.data, "base64")
    );
    console.log("Saved stage9_menu_products_desktop_1440.png");

    // 2. Mobile 390px - Products View
    console.log("2. Capturing Mobile 390px Products View...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await sleep(800);

    const shot2 = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage9_menu_products_mobile_390.png"),
      Buffer.from(shot2.data, "base64")
    );
    console.log("Saved stage9_menu_products_mobile_390.png");

    // Switch back to Desktop 1440px
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(500);

    // 3. Switch to Categories Tab
    console.log("3. Switching to Categories Tab...");
    await cdp.eval(`
      const buttons = Array.from(document.querySelectorAll('button'));
      const catTab = buttons.find(b => b.textContent.includes('Categories'));
      if (catTab) catTab.click();
    `);
    await sleep(1000);

    const shot3 = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage9_menu_categories_desktop_1440.png"),
      Buffer.from(shot3.data, "base64")
    );
    console.log("Saved stage9_menu_categories_desktop_1440.png");

    // 4. Switch to Customisations Tab
    console.log("4. Switching to Customisations Tab...");
    await cdp.eval(`
      const buttons = Array.from(document.querySelectorAll('button'));
      const custTab = buttons.find(b => b.textContent.includes('Customisations'));
      if (custTab) custTab.click();
    `);
    await sleep(1000);

    const shot4 = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage9_menu_customisations_desktop_1440.png"),
      Buffer.from(shot4.data, "base64")
    );
    console.log("Saved stage9_menu_customisations_desktop_1440.png");

    // 5. Open Add Product Modal (back on products tab)
    console.log("5. Opening Add Product Modal...");
    await cdp.eval(`
      const buttons = Array.from(document.querySelectorAll('button'));
      const prodTab = buttons.find(b => b.textContent.includes('Products & Variants'));
      if (prodTab) prodTab.click();
    `);
    await sleep(800);

    await cdp.eval(`
      const buttons = Array.from(document.querySelectorAll('button'));
      const addProdBtn = buttons.find(b => b.textContent.includes('Add Product'));
      if (addProdBtn) addProdBtn.click();
    `);
    await sleep(1000);

    const shot5 = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage9_menu_add_product_modal_1440.png"),
      Buffer.from(shot5.data, "base64")
    );
    console.log("Saved stage9_menu_add_product_modal_1440.png");

    // Close modal
    await cdp.eval(`
      const buttons = Array.from(document.querySelectorAll('button'));
      const cancelBtn = buttons.find(b => b.textContent.includes('Cancel'));
      if (cancelBtn) cancelBtn.click();
    `);
    await sleep(600);

    // 6. Switch Role to Manager and capture restriction feedback
    console.log("6. Switching to Manager Role...");
    await cdp.eval(`
      const buttons = Array.from(document.querySelectorAll('button'));
      const mgrBtn = buttons.find(b => b.textContent.includes('Manager Role'));
      if (mgrBtn) mgrBtn.click();
    `);
    await sleep(1000);

    const shot6 = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage9_menu_manager_role_restriction_1440.png"),
      Buffer.from(shot6.data, "base64")
    );
    console.log("Saved stage9_menu_manager_role_restriction_1440.png");

    cdp.close();
    console.log("\nAll Stage 9 visual screenshots captured successfully!");
  } finally {
    try {
      chromeProcess.kill();
    } catch {}
    try {
      nextServer.kill();
    } catch {}
  }
}

main().catch((err) => {
  console.error("Screenshot capture failed:", err);
  process.exit(1);
});
