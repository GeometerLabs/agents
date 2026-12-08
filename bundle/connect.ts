// `geometer connect <claude|cursor|vscode|print>`: writes or merges least-privilege MCP config for
// Claude Desktop, Cursor, VS Code, or prints JSON. Supports --dry-run and .bak backups, and refuses
// to ever embed admin credentials or provider API keys in client config files.
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { loadServer, publicUrl } from "./lib/server.ts";
import { shopNameProblem } from "./lib/util.ts";

export type ConnectTarget = "claude" | "cursor" | "vscode" | "print";

export const CONNECT_TARGETS: readonly ConnectTarget[] = ["claude", "cursor", "vscode", "print"];

export interface ConnectOptions {
  target: string | undefined;
  appDir: string;
  serverDir: string;
  shop?: string;
  entryName?: string;
  configPath?: string;
  dryRun?: boolean;
  nodePath?: string;
  platform?: NodeJS.Platform;
  homeDir?: string;
  cwd?: string;
  env?: Record<string, string | undefined>;
  log?: (line: string) => void;
}

export interface ConnectResult {
  target: ConnectTarget;
  entryName: string;
  configPath?: string;
  backupPath?: string;
  dryRun: boolean;
  written: boolean;
  entry: Record<string, unknown>;
  merged: Record<string, unknown>;
}

/** Patterns that must NEVER appear inside a generated MCP client configuration. */
const FORBIDDEN_SECRET_PATTERNS: readonly { label: string; re: RegExp }[] = [
  { label: "Razorpay key", re: /\brzp_(?:live|test)_[A-Za-z0-9]{8,}\b/u },
  { label: "Meta/WhatsApp token", re: /\bEAA[A-Za-z0-9]{20,}\b/u },
  { label: "OpenAI/Anthropic API key", re: /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}\b/u },
  { label: "PEM private key", re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/u },
  { label: "Guard admin token", re: /\badmin_(?:token|razorpay|whatsapp|calendar)\b/u },
  { label: "Provider secret filename", re: /\b(?:razorpay_key|whatsapp_token|whatsapp_app_secret|gupshup_apikey|google_service_account\.json)\b/u },
];

/** Fail-closed assertion that generated MCP config never exposes admin credentials or provider secrets. */
export function assertNoSecretsInMcpConfig(config: unknown): void {
  const serialized = JSON.stringify(config);
  for (const { label, re } of FORBIDDEN_SECRET_PATTERNS) {
    if (re.test(serialized)) {
      throw new Error(`Refused to write MCP config: detected forbidden secret material (${label}). MCP configs carry least-privilege endpoints only.`);
    }
  }
}

/** Resolve the default MCP config file path for Claude Desktop, Cursor, or VS Code. */
export function defaultConfigPath(
  target: Exclude<ConnectTarget, "print">,
  o: { platform?: NodeJS.Platform; homeDir?: string; cwd?: string; env?: Record<string, string | undefined> } = {},
): string {
  const platform = o.platform ?? process.platform;
  const home = o.homeDir ?? homedir();
  const cwd = o.cwd ?? process.cwd();
  const env = o.env ?? process.env;
  if (target === "claude") {
    if (platform === "darwin") return join(home, "Library", "Application Support", "Claude", "claude_desktop_config.json");
    if (platform === "win32") return join(env.APPDATA ?? join(home, "AppData", "Roaming"), "Claude", "claude_desktop_config.json");
    return join(env.XDG_CONFIG_HOME ?? join(home, ".config"), "Claude", "claude_desktop_config.json");
  }
  if (target === "cursor") {
    return join(home, ".cursor", "mcp.json");
  }
  // vscode workspace MCP config
  return join(cwd, ".vscode", "mcp.json");
}

/** Build the least-privilege MCP server entry for either a shop's public MCP endpoint or the local Geometer MCP stdio server. */
export function buildMcpEntry(o: {
  target: ConnectTarget;
  appDir: string;
  serverDir: string;
  shop?: string;
  nodePath?: string;
}): { entryName: string; entry: Record<string, unknown> } {
  const cleanDir = resolve(o.serverDir);
  if (o.shop) {
    const problem = shopNameProblem(o.shop);
    if (problem) throw new Error(problem);
    const server = loadServer(cleanDir);
    const url = `${publicUrl(server)}/s/${o.shop}/mcp`;
    const entryName = `geometer-${o.shop}`;
    const entry = o.target === "vscode"
      ? { type: "http", url }
      : { url };
    return { entryName, entry };
  }

  // Local Geometer MCP server (plugin/mcp/server.ts): stdio, zero provider keys, confirmation-gated via one-time panel links.
  if (!existsSync(join(cleanDir, "geometer.json"))) {
    throw new Error(`${cleanDir} has no geometer.json. Pass --server <folder> pointing at your Geometer server folder.`);
  }
  const mcpServerPath = resolve(o.appDir, "plugin", "mcp", "server.ts");
  if (!existsSync(mcpServerPath)) {
    throw new Error(`Cannot find Geometer MCP server at ${mcpServerPath}.`);
  }
  const nodeBin = o.nodePath ?? process.execPath;
  const baseEntry: Record<string, unknown> = {
    command: nodeBin,
    args: [mcpServerPath],
    env: {
      GEOMETER_AGENTS_DIR: resolve(o.appDir),
      GEOMETER_SERVER: cleanDir,
      GEOMETER_MCP_SCOPE: "least-privilege",
    },
  };
  const entry = o.target === "vscode" ? { type: "stdio", ...baseEntry } : baseEntry;
  return { entryName: "geometer", entry };
}

/** Merge an MCP server entry into an existing client config object without touching unrelated keys or servers. */
export function mergeMcpConfig(
  existing: unknown,
  target: ConnectTarget,
  entryName: string,
  entry: Record<string, unknown>,
): Record<string, unknown> {
  const rootKey = target === "vscode" ? "servers" : "mcpServers";
  const base = existing !== null && typeof existing === "object" && !Array.isArray(existing)
    ? structuredClone(existing as Record<string, unknown>)
    : {};
  const currentServers = base[rootKey];
  if (currentServers !== undefined && (typeof currentServers !== "object" || currentServers === null || Array.isArray(currentServers))) {
    throw new Error(`Existing MCP config has a non-object "${rootKey}" field; refusing to overwrite.`);
  }
  const nextServers: Record<string, unknown> = {
    ...((currentServers as Record<string, unknown> | undefined) ?? {}),
    [entryName]: entry,
  };
  const merged = { ...base, [rootKey]: nextServers };
  assertNoSecretsInMcpConfig(merged);
  return merged;
}

/** Execute `geometer connect <claude|cursor|vscode|print>`. */
export function connectCommand(o: ConnectOptions): ConnectResult {
  const log = o.log ?? ((line: string) => console.log(line));
  if (!o.target || !(CONNECT_TARGETS as readonly string[]).includes(o.target)) {
    throw new Error("Choose a client to connect: geometer connect <claude|cursor|vscode|print> [--server <folder>] [--shop <shop>] [--dry-run]");
  }
  const target = o.target as ConnectTarget;
  const built = buildMcpEntry({
    target,
    appDir: o.appDir,
    serverDir: o.serverDir,
    ...(o.shop ? { shop: o.shop } : {}),
    ...(o.nodePath ? { nodePath: o.nodePath } : {}),
  });
  const entryName = o.entryName?.trim() || built.entryName;

  if (target === "print") {
    const snippet = mergeMcpConfig({}, "claude", entryName, built.entry);
    log(JSON.stringify(snippet, null, 2));
    return { target, entryName, dryRun: true, written: false, entry: built.entry, merged: snippet };
  }

  const configPath = o.configPath
    ? resolve(o.configPath)
    : defaultConfigPath(target, { platform: o.platform, homeDir: o.homeDir, cwd: o.cwd, env: o.env });

  let existing: unknown = {};
  const existed = existsSync(configPath);
  if (existed) {
    const raw = readFileSync(configPath, "utf8").trim();
    if (raw !== "") {
      try {
        existing = JSON.parse(raw);
      } catch {
        throw new Error(`Existing config at ${configPath} is not valid JSON. Fix it first; nothing was changed.`);
      }
    }
  }

  const merged = mergeMcpConfig(existing, target, entryName, built.entry);
  const formatted = `${JSON.stringify(merged, null, 2)}\n`;
  const backupPath = existed ? `${configPath}.bak` : undefined;

  if (o.dryRun) {
    log(`[dry-run] Would write MCP config for ${target} (${entryName}) to ${configPath}`);
    if (backupPath) log(`[dry-run] Would back up existing file to ${backupPath}`);
    log(formatted.trimEnd());
    return { target, entryName, configPath, ...(backupPath ? { backupPath } : {}), dryRun: true, written: false, entry: built.entry, merged };
  }

  mkdirSync(dirname(configPath), { recursive: true });
  if (existed && backupPath) {
    copyFileSync(configPath, backupPath);
  }
  const tmp = `${configPath}.${process.pid}.tmp`;
  writeFileSync(tmp, formatted, { mode: 0o600 });
  renameSync(tmp, configPath);

  log(`Connected ${target} (${entryName}) in ${configPath}.`);
  if (backupPath) log(`Previous config backed up to ${backupPath}.`);
  log("Least-privilege scope only: no admin tokens or provider secrets were written.");
  return { target, entryName, configPath, ...(backupPath ? { backupPath } : {}), dryRun: false, written: true, entry: built.entry, merged };
}
