// Build/pack verification script for @geometer/guard-client.
// Produces a verified .tgz tarball via `npm pack`, checks its exact file list (ensuring zero tests,
// scripts, or secrets are included), extracts it into an isolated temp dir, dynamically imports
// the packed entrypoint to verify zero-dependency standalone loading, and prints its SHA-256.
//
// Usage:
//   node scripts/verify-pack.ts                (verifies in a temp folder and cleans up)
//   node scripts/verify-pack.ts --out <dir>    (keeps the verified .tgz tarball in <dir>)
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const PKG_DIR = resolve(dirname(new URL(import.meta.url).pathname), "..");
const EXPECTED_FILES = [
  "package/LICENSE",
  "package/README.md",
  "package/index.ts",
  "package/package.json",
];

export interface PackVerification {
  filename: string;
  tarballPath?: string;
  sha256: string;
  sizeBytes: number;
  files: string[];
  exportsChecked: string[];
}

export async function verifyPack(options: { outDir?: string; log?: (line: string) => void } = {}): Promise<PackVerification> {
  const log = options.log ?? ((line: string) => console.log(line));
  const work = mkdtempSync(join(tmpdir(), "geo-guard-client-pack-"));
  try {
    const packDir = join(work, "pack");
    const extractDir = join(work, "extract");
    mkdirSync(packDir, { recursive: true });
    mkdirSync(extractDir, { recursive: true });

    const cacheDir = join(work, "npm-cache");
    mkdirSync(cacheDir, { recursive: true });
    const out = execFileSync("npm", ["pack", "--pack-destination", packDir, "--json"], {
      cwd: PKG_DIR,
      encoding: "utf8",
      env: { ...process.env, npm_config_cache: cacheDir, npm_config_logs_dir: join(work, "npm-logs") },
    });
    const parsed = JSON.parse(out) as [{ filename: string; size: number; files: { path: string }[] }];
    const filename = parsed[0]?.filename;
    if (!filename || !filename.endsWith(".tgz")) {
      throw new Error(`npm pack did not produce a .tgz filename: ${out}`);
    }
    const tgzPath = join(packDir, filename);
    if (!existsSync(tgzPath)) {
      throw new Error(`Expected packed tarball at ${tgzPath}`);
    }

    const tarList = execFileSync("tar", ["-tzf", tgzPath], { encoding: "utf8" })
      .trim()
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean)
      .sort();

    if (JSON.stringify(tarList) !== JSON.stringify(EXPECTED_FILES)) {
      throw new Error(`Packed tarball file list mismatch.\nExpected: ${JSON.stringify(EXPECTED_FILES)}\nActual:   ${JSON.stringify(tarList)}`);
    }

    execFileSync("tar", ["-xzf", tgzPath, "-C", extractDir]);
    const packedPkg = JSON.parse(readFileSync(join(extractDir, "package", "package.json"), "utf8")) as Record<string, unknown>;
    if (packedPkg.license !== "Apache-2.0") {
      throw new Error(`Expected license Apache-2.0, got ${String(packedPkg.license)}`);
    }

    // Smoke-import the packed entrypoint from outside the repo to guarantee zero external dependencies
    const mod = await import(pathToFileURL(join(extractDir, "package", "index.ts")).href) as Record<string, unknown>;
    const requiredExports = [
      "GuardClient",
      "createGuardClient",
      "parseCredentialsEnv",
      "guardServiceUrl",
      "GuardError",
      "GuardDeniedError",
      "GuardOutcomeUnknownError",
      "GuardApprovalExpiredError",
      "GuardAuthError",
      "GuardConflictError",
    ];
    for (const name of requiredExports) {
      if (typeof mod[name] !== "function") {
        throw new Error(`Packed module is missing expected export "${name}".`);
      }
    }

    const bytes = readFileSync(tgzPath);
    const sha256 = createHash("sha256").update(bytes).digest("hex");

    let savedPath: string | undefined;
    if (options.outDir) {
      const destDir = resolve(options.outDir);
      mkdirSync(destDir, { recursive: true });
      savedPath = join(destDir, filename);
      copyFileSync(tgzPath, savedPath);
    }

    log(`Verified ${filename} (${bytes.length} bytes, sha256:${sha256})`);
    log(`Files (${tarList.length}): ${tarList.join(", ")}`);
    if (savedPath) log(`Saved verified tarball to ${savedPath}`);

    return {
      filename,
      ...(savedPath ? { tarballPath: savedPath } : {}),
      sha256,
      sizeBytes: bytes.length,
      files: tarList,
      exportsChecked: requiredExports,
    };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const outIdx = process.argv.indexOf("--out");
  const outDir = outIdx >= 0 ? process.argv[outIdx + 1] : undefined;
  await verifyPack({ ...(outDir ? { outDir } : {}) });
}
