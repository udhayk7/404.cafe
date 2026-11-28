// ============================================================================
// 404.cafe — Capture Stage 5A Checkout Screenshots via Chrome DevTools Protocol
// Uses Node 24 Native WebSocket (Zero external dependencies)
// ============================================================================

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ARTIFACTS_DIR = "/Users/udhaykrishna/.gemini/antigravity/brain/0daab09c-a448-4613-bdef-ad13b0ad545a";
const CHROME_PATH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const DEBUG_PORT = 9444;

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getDebuggerUrl() {
  for (let i = 0; i < 20; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`);
      if (res.ok) {
        const tabs = await res.json();
        if (tabs.length > 0 && tabs[0].webSocketDebuggerUrl) {
          return tabs[0].webSocketDebuggerUrl;
        }
      }
    } catch {
      // wait for Chrome to spin up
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

    // 1. Navigate to checkout
    console.log("Navigating to checkout...");
    await cdp.send("Page.navigate", { url: "http://localhost:3000/checkout" });
    await sleep(2000);

    // 2. Inject sample diner items into localStorage
    console.log("Injecting active items into localStorage...");
    const sampleCartItems = [
      {
        id: "prod-og-beef_var-beef-single_opt-cheddar:addon|opt-pickles:exclusion",
        productId: "prod-og-beef",
        productName: "OG Beef Smash",
        productSlug: "og-beef-smash",
        imageUrl: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80",
        variantId: "var-beef-single",
        variantName: "Single Patty",
        baseVariantPrice: 199.0,
        unitPrice: 229.0,
        quantity: 1,
        customisations: [
          { id: "opt-cheddar", name: "Extra Cheddar Slice", priceDelta: 30, type: "addon" },
          { id: "opt-pickles", name: "No Pickles", priceDelta: 0, type: "exclusion" },
        ],
      },
      {
        id: "prod-mojito_var-reg",
        productId: "prod-mojito",
        productName: "Mint Lime Mojito",
        productSlug: "mint-lime-mojito",
        imageUrl: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=600&q=80",
        variantId: "var-reg",
        variantName: "Regular (350ml)",
        baseVariantPrice: 99.0,
        unitPrice: 99.0,
        quantity: 1,
        customisations: [],
      },
    ];

    await cdp.send("Runtime.evaluate", {
      expression: `
        localStorage.setItem("404_cafe_guest_cart", JSON.stringify(${JSON.stringify(sampleCartItems)}));
        window.location.reload();
      `,
    });
    await sleep(2500);

    // 3. Capture Desktop Active Checkout (1440px)
    console.log("Capturing 1440px Desktop Active Checkout...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(500);

    const desktopShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage5a_checkout_active_1440.png"),
      Buffer.from(desktopShot.data, "base64")
    );

    // 4. Capture Mobile Active Checkout (390px)
    console.log("Capturing 390px Mobile Active Checkout...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await sleep(500);

    const mobileShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage5a_checkout_active_390.png"),
      Buffer.from(mobileShot.data, "base64")
    );

    // 5. Trigger validation errors by submitting empty form
    console.log("Triggering client validation errors...");
    await cdp.send("Runtime.evaluate", {
      expression: `
        const submitBtn = document.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.click();
      `,
    });
    await sleep(600);

    const validationErrorsShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage5a_checkout_validation_errors_390.png"),
      Buffer.from(validationErrorsShot.data, "base64")
    );

    // 6. Fill in customer information on desktop
    console.log("Filling in customer information...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(400);

    await cdp.send("Runtime.evaluate", {
      expression: `
        function setReactValue(selector, value) {
          const el = document.querySelector(selector);
          if (el) {
            const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            setter.call(el, value);
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
        setReactValue('input[name="name"]', 'Rohan Sharma');
        setReactValue('input[name="phone"]', '9876543210');
        setReactValue('input[name="email"]', 'rohan@example.com');
        setReactValue('input[name="notes"]', 'Cut burger in half, extra napkins please');
      `,
    });
    await sleep(500);

    const desktopFilledShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage5a_checkout_filled_1440.png"),
      Buffer.from(desktopFilledShot.data, "base64")
    );

    // 6. Trigger Verified Modal and Capture Intermediate State
    console.log("Triggering verified intermediate modal...");
    const sampleQuote = {
      items: [
        {
          productId: "prod-og-beef",
          productName: "OG Beef Smash",
          variantId: "var-beef-single",
          variantName: "Single Patty",
          baseVariantPrice: 199.0,
          unitPrice: 229.0,
          quantity: 1,
          lineSubtotal: 229.0,
          customisations: [
            { id: "opt-cheddar", name: "Extra Cheddar Slice", priceDelta: 30, type: "addon" },
            { id: "opt-pickles", name: "No Pickles", priceDelta: 0, type: "exclusion" },
          ],
        },
        {
          productId: "prod-mojito",
          productName: "Mint Lime Mojito",
          variantId: "var-reg",
          variantName: "Regular (350ml)",
          baseVariantPrice: 99.0,
          unitPrice: 99.0,
          quantity: 1,
          lineSubtotal: 99.0,
          customisations: [],
        },
      ],
      itemsSubtotal: 328.0,
      isTaxEnabled: false,
      taxPercentage: 0.0,
      taxAmount: 0.0,
      isPackagingFeeEnabled: false,
      packagingFeeAmount: 0.0,
      totalAmount: 328.0,
      currency: "INR",
    };

    await cdp.send("Runtime.evaluate", {
      expression: `
        window.dispatchEvent(new CustomEvent('stage5a-show-modal', {
          detail: { quote: ${JSON.stringify(sampleQuote)} }
        }));
      `,
    });
    await sleep(600);

    console.log("Capturing 1440px Verified Modal...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(400);

    const modalDesktopShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage5a_checkout_modal_1440.png"),
      Buffer.from(modalDesktopShot.data, "base64")
    );

    console.log("Capturing 390px Verified Modal...");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await sleep(400);

    const modalMobileShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, "stage5a_checkout_modal_390.png"),
      Buffer.from(modalMobileShot.data, "base64")
    );

    cdp.close();
    console.log("All screenshots captured successfully!");
  } finally {
    chromeProc.kill("SIGTERM");
  }
}

capture().catch((err) => {
  console.error("Screenshot error:", err);
  process.exit(1);
});
