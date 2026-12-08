import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { verifyPack } from "../scripts/verify-pack.ts";

const PKG_DIR = resolve(dirname(new URL(import.meta.url).pathname), "..");

test("package.json has publish-ready metadata (Apache-2.0, exports, files, repository, scripts.pack)", () => {
  const pkg = JSON.parse(readFileSync(join(PKG_DIR, "package.json"), "utf8")) as Record<string, any>;
  assert.equal(pkg.name, "@geometer/guard-client");
  assert.equal(pkg.license, "Apache-2.0");
  assert.equal(pkg.type, "module");
  assert.deepEqual(pkg.files, ["index.ts", "README.md", "LICENSE"]);
  assert.equal(pkg.exports["."].import, "./index.ts");
  assert.equal(pkg.exports["."].types, "./index.ts");
  assert.equal(pkg.repository.type, "git");
  assert.match(pkg.repository.url, /github\.com\/GeometerLabs\/agents\.git/u);
  assert.equal(pkg.repository.directory, "sdk/guard-client");
  assert.ok(typeof pkg.scripts.pack === "string" && pkg.scripts.pack.length > 0);
  assert.equal(existsSync(join(PKG_DIR, "LICENSE")), true);
});

test("verifyPack produces a clean verified .tgz tarball and loads standalone exports with zero dependencies", async () => {
  const res = await verifyPack({ log: () => {} });
  assert.match(res.filename, /^geometer-guard-client-\d+\.\d+\.\d+\.tgz$/u);
  assert.match(res.sha256, /^[0-9a-f]{64}$/u);
  assert.ok(res.sizeBytes > 1000);
  assert.deepEqual(res.files, [
    "package/LICENSE",
    "package/README.md",
    "package/index.ts",
    "package/package.json",
  ]);
  assert.ok(res.exportsChecked.includes("createGuardClient"));
  assert.ok(res.exportsChecked.includes("GuardOutcomeUnknownError"));
});
