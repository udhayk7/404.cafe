import { pathToFileURL } from "node:url";
import fs from "node:fs";
import path from "node:path";

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "next/server") {
    return nextResolve("next/server.js", context);
  }
  if (specifier === "next/headers") {
    return nextResolve("next/headers.js", context);
  }
  if (specifier.startsWith("@/")) {
    const subpath = specifier.slice(2);
    const basePath = path.resolve(process.cwd(), subpath);

    // Try exact path, then .ts, then .tsx, then /index.ts
    const candidates = [
      basePath,
      basePath + ".ts",
      basePath + ".tsx",
      path.join(basePath, "index.ts"),
    ];

    for (const cand of candidates) {
      if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
        return nextResolve(pathToFileURL(cand).href, context);
      }
    }
  }
  if (specifier.startsWith(".") && context.parentURL) {
    try {
      const parentDir = path.dirname(new URL(context.parentURL).pathname);
      const basePath = path.resolve(parentDir, specifier);
      const candidates = [
        basePath + ".ts",
        basePath + ".tsx",
        path.join(basePath, "index.ts"),
      ];
      for (const cand of candidates) {
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
          return nextResolve(pathToFileURL(cand).href, context);
        }
      }
    } catch {}
  }
  return nextResolve(specifier, context);
}
