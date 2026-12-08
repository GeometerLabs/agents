import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { assertNoSecretsInMcpConfig, connectCommand, defaultConfigPath } from "../connect.ts";
import { main as cliMain } from "../geometer.ts";

const APP_DIR = resolve(dirname(new URL(import.meta.url).pathname), "..", "..");

function makeServerFolder(): string {
  const dir = mkdtempSync(join(tmpdir(), "geo-connect-"));
  writeFileSync(join(dir, "geometer.json"), JSON.stringify({
    schema: 1,
    id: "test-srv",
    domain: "shops.example.test",
    reviewedBy: "tester",
    licenceKey: "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a",
    panel: { enabled: true, mode: "own" },
  }, null, 2));
  return dir;
}

test("connect print outputs least-privilege stdio MCP config and touches no files", () => {
  const serverDir = makeServerFolder();
  try {
    const lines: string[] = [];
    const res = connectCommand({ target: "print", appDir: APP_DIR, serverDir, log: (l) => lines.push(l) });
    assert.equal(res.written, false);
    assert.equal(res.dryRun, true);
    const printed = JSON.parse(lines.join("\n"));
    assert.ok(printed.mcpServers.geometer);
    assert.equal(printed.mcpServers.geometer.env.GEOMETER_SERVER, resolve(serverDir));
    assert.equal(printed.mcpServers.geometer.env.GEOMETER_MCP_SCOPE, "least-privilege");
    assert.doesNotMatch(lines.join("\n"), /admin_token|razorpay_key|whatsapp_token/u);
  } finally {
    rmSync(serverDir, { recursive: true, force: true });
  }
});

test("connect claude merges into existing config, creates .bak backup, and supports --dry-run", () => {
  const serverDir = makeServerFolder();
  const cfgDir = mkdtempSync(join(tmpdir(), "geo-claude-"));
  const cfgPath = join(cfgDir, "claude_desktop_config.json");
  try {
    const original = JSON.stringify({ theme: "dark", mcpServers: { existing: { command: "echo", args: ["hi"] } } }, null, 2);
    writeFileSync(cfgPath, original);

    // Dry run must not modify config or create .bak
    const dryLogs: string[] = [];
    const dry = connectCommand({ target: "claude", appDir: APP_DIR, serverDir, configPath: cfgPath, dryRun: true, log: (l) => dryLogs.push(l) });
    assert.equal(dry.written, false);
    assert.equal(readFileSync(cfgPath, "utf8"), original);
    assert.equal(existsSync(`${cfgPath}.bak`), false);
    assert.ok(dryLogs.some((l) => l.includes("[dry-run]")));

    // Real write merges cleanly and creates .bak
    const res = connectCommand({ target: "claude", appDir: APP_DIR, serverDir, configPath: cfgPath, log: () => {} });
    assert.equal(res.written, true);
    assert.equal(res.backupPath, `${cfgPath}.bak`);
    assert.equal(readFileSync(`${cfgPath}.bak`, "utf8"), original);
    const updated = JSON.parse(readFileSync(cfgPath, "utf8"));
    assert.equal(updated.theme, "dark");
    assert.deepEqual(updated.mcpServers.existing, { command: "echo", args: ["hi"] });
    assert.ok(updated.mcpServers.geometer.args[0].endsWith("plugin/mcp/server.ts"));
  } finally {
    rmSync(serverDir, { recursive: true, force: true });
    rmSync(cfgDir, { recursive: true, force: true });
  }
});

test("connect vscode and cursor write target-specific schemas and --shop connects public shop MCP URL", () => {
  const serverDir = makeServerFolder();
  const workDir = mkdtempSync(join(tmpdir(), "geo-ide-"));
  try {
    const vs = connectCommand({ target: "vscode", appDir: APP_DIR, serverDir, shop: "glow-salon", cwd: workDir, log: () => {} });
    assert.equal(vs.configPath, join(workDir, ".vscode", "mcp.json"));
    const vsJson = JSON.parse(readFileSync(vs.configPath!, "utf8"));
    assert.deepEqual(vsJson.servers["geometer-glow-salon"], { type: "http", url: "https://shops.example.test/s/glow-salon/mcp" });

    const curPath = defaultConfigPath("cursor", { homeDir: workDir });
    assert.equal(curPath, join(workDir, ".cursor", "mcp.json"));
    const cur = connectCommand({ target: "cursor", appDir: APP_DIR, serverDir, homeDir: workDir, log: () => {} });
    const curJson = JSON.parse(readFileSync(cur.configPath!, "utf8"));
    assert.ok(curJson.mcpServers.geometer.command);
  } finally {
    rmSync(serverDir, { recursive: true, force: true });
    rmSync(workDir, { recursive: true, force: true });
  }
});

test("assertNoSecretsInMcpConfig blocks provider keys and admin tokens, and CLI wires geometer connect", async () => {
  assert.throws(() => assertNoSecretsInMcpConfig({ env: { KEY: "rzp_live_1234567890abcdef" } }), /Razorpay key/u);
  assert.throws(() => assertNoSecretsInMcpConfig({ env: { KEY: "sk-ant-1234567890abcdefghijklmnop" } }), /OpenAI\/Anthropic/u);
  assert.throws(() => assertNoSecretsInMcpConfig({ env: { TOKEN: "admin_razorpay" } }), /Guard admin token/u);

  const serverDir = makeServerFolder();
  try {
    const out: string[] = [];
    const code = await cliMain(["connect", "print", "--server", serverDir, "--shop", "glow-salon"], { log: (l) => out.push(l) });
    assert.equal(code, 0);
    const parsed = JSON.parse(out.join("\n"));
    assert.equal(parsed.mcpServers["geometer-glow-salon"].url, "https://shops.example.test/s/glow-salon/mcp");
  } finally {
    rmSync(serverDir, { recursive: true, force: true });
  }
});
