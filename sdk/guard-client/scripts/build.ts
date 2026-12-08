// Zero-dependency ESM build script for @geometer/guard-client.
// Compiles index.ts -> dist/index.js, dist/index.js.map, and dist/index.d.ts.
//
// Uses `tsc -p tsconfig.json` whenever TypeScript is available locally, in an ancestor/sibling
// workspace node_modules, on PATH, or via TSC_BIN. Falls back to Node's built-in
// `module.stripTypeScriptTypes` (preserving committed dist/index.d.ts) if `tsc` is absent.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import * as nodeModule from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const PKG_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIST_DIR = join(PKG_DIR, "dist");
const TSCONFIG_PATH = join(PKG_DIR, "tsconfig.json");

function isExecutableTsc(bin: string): boolean {
  const res = spawnSync(bin, ["--version"], { encoding: "utf8" });
  return res.status === 0 && /^Version \d+\.\d+/u.test(res.stdout.trim());
}

function findTsc(): string | undefined {
  const candidates: string[] = [];
  if (process.env.TSC_BIN) candidates.push(process.env.TSC_BIN);

  // Walk up ancestor directories for node_modules/.bin/tsc
  let dir = PKG_DIR;
  for (;;) {
    candidates.push(join(dir, "node_modules", ".bin", "tsc"));
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }

  // Workspace sibling fallback (e.g. monorepo/workspace checkout alongside public-web)
  candidates.push(resolve(PKG_DIR, "../../../public-web/node_modules/.bin/tsc"));

  for (const candidate of candidates) {
    if (existsSync(candidate) && isExecutableTsc(candidate)) {
      return candidate;
    }
  }

  // Global / PATH fallback
  if (isExecutableTsc("tsc")) return "tsc";
  return undefined;
}

export function build(): { compiler: "tsc" | "node-strip"; files: string[] } {
  const tscBin = findTsc();
  if (tscBin) {
    rmSync(DIST_DIR, { recursive: true, force: true });
    const res = spawnSync(tscBin, ["-p", TSCONFIG_PATH], {
      cwd: PKG_DIR,
      encoding: "utf8",
    });
    if (res.status !== 0) {
      const detail = [res.stdout, res.stderr].filter(Boolean).join("\n").trim();
      throw new Error(`TypeScript compilation failed (${tscBin} -p tsconfig.json):\n${detail}`);
    }
    const expected = ["index.js", "index.js.map", "index.d.ts"];
    for (const f of expected) {
      if (!existsSync(join(DIST_DIR, f))) {
        throw new Error(`Expected compiled output dist/${f} was not emitted by tsc.`);
      }
    }
    return { compiler: "tsc", files: expected.map((f) => `dist/${f}`) };
  }

  // Zero-dependency fallback when `tsc` is not installed (Node >= 22.6.0)
  const strip = (nodeModule as { stripTypeScriptTypes?: (code: string, opts?: { mode?: "strip" | "transform"; sourceUrl?: string }) => string }).stripTypeScriptTypes;
  if (typeof strip !== "function") {
    throw new Error("Could not find `tsc` and Node `module.stripTypeScriptTypes` is unavailable. Install TypeScript or use Node >= 22.6.0.");
  }

  const dtsPath = join(DIST_DIR, "index.d.ts");
  if (!existsSync(dtsPath)) {
    throw new Error("Could not find `tsc` to emit dist/index.d.ts and no prebuilt dist/index.d.ts exists. Run with TypeScript available.");
  }

  mkdirSync(DIST_DIR, { recursive: true });
  const src = readFileSync(join(PKG_DIR, "index.ts"), "utf8");
  const js = strip(src, { mode: "strip", sourceUrl: "../index.ts" });
  writeFileSync(join(DIST_DIR, "index.js"), js, "utf8");
  return {
    compiler: "node-strip",
    files: ["dist/index.js", "dist/index.d.ts"].concat(existsSync(join(DIST_DIR, "index.js.map")) ? ["dist/index.js.map"] : []),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const result = build();
  const quiet = process.argv.includes("--quiet") || process.env.npm_config_loglevel === "silent";
  if (!quiet) {
    console.error(`Built @geometer/guard-client (${result.compiler}): ${result.files.join(", ")}`);
  }
}
