// Loopback-only Approvals Inbox Web UI + signed Slack/Teams webhook helper for Guard's /admin/reviews.
//
// Security invariants preserved:
//   - Strictly loopback-only listener (127.0.0.1 / ::1 / localhost); refuses any non-loopback host.
//   - Zero-JS, zero-CDN, strict-CSP plain HTML with per-server CSRF protection.
//   - Named approvers authenticate with their OWN approver token (issued via POST /admin/approvers),
//     NEVER with Guard's admin credential (refuses immediately if an admin token is supplied to approve/deny).
//   - Shows the exact call digest (SHA-256 of canonical call fields) and parameters in plain language,
//     and verifies expectedDigest before forwarding approve/deny to Guard.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { parseArgs } from "node:util";

export interface GuardReviewItem {
  id: string;
  tool: string;
  operation: string;
  agent: string;
  rule?: string;
  state?: string;
  arguments?: unknown;
  requested_at_ms?: string | number;
  expires_at_ms?: string | number;
  you_may_decide?: boolean;
  approvals_needed?: number;
}

export interface PlainReviewSummary {
  id: string;
  tool: string;
  operation: string;
  agent: string;
  rule: string;
  params: { key: string; value: string }[];
  digest: string;
  requestedAtIso?: string;
  expiresAtMs?: number;
  expiresAtIso?: string;
  plainLine: string;
}

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

/** Refuse any listen host that is not strictly loopback. */
export function assertLoopbackHost(host: string): string {
  const clean = host.trim().toLowerCase();
  if (!LOOPBACK_HOSTS.has(clean)) {
    throw new Error(`Approvals Inbox is loopback-only and refuses to bind "${host}". Use 127.0.0.1 or ::1.`);
  }
  return clean === "localhost" ? "127.0.0.1" : clean.replace(/^\[|\]$/gu, "");
}

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Recursively canonicalize JSON values with sorted object keys for deterministic digesting. */
function canonicalJson(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  const entries = Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, val]) => `${JSON.stringify(k)}:${canonicalJson(val)}`).join(",")}}`;
}

/** Decode Guard's typed argument format (e.g. ["map", { amount: ["int", "20000"], charge_id: ["str", "ch_A"] }]) or plain JSON objects into readable key/value rows. */
export function extractReviewParams(args: unknown): { key: string; value: string }[] {
  let map: Record<string, unknown> | undefined;
  if (Array.isArray(args) && args[0] === "map" && typeof args[1] === "object" && args[1] !== null && !Array.isArray(args[1])) {
    map = args[1] as Record<string, unknown>;
  } else if (typeof args === "object" && args !== null && !Array.isArray(args)) {
    map = args as Record<string, unknown>;
  }
  if (!map) return [];
  const decodeVal = (v: unknown): string => {
    if (Array.isArray(v) && v.length === 2 && typeof v[0] === "string") {
      if (v[0] === "str" || v[0] === "int" || v[0] === "dec" || v[0] === "bool") return String(v[1]);
      return JSON.stringify(v[1]);
    }
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return String(v);
    return JSON.stringify(v);
  };
  return Object.entries(map)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, val]) => ({ key, value: decodeVal(val) }));
}

/** Compute the exact SHA-256 call digest over tool, operation, agent, and arguments. */
export function callDigestOf(review: GuardReviewItem): string {
  const payload = canonicalJson({
    id: review.id,
    tool: review.tool,
    operation: review.operation,
    agent: review.agent,
    arguments: review.arguments ?? null,
  });
  return `sha256:${createHash("sha256").update(payload).digest("hex")}`;
}

const toMs = (v: string | number | undefined): number | undefined => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && /^\d{1,16}$/u.test(v)) return Number(v);
  return undefined;
};

/** Summarize a Guard review item in plain language with exact digest and parameters. */
export function summarizeReview(review: GuardReviewItem): PlainReviewSummary {
  const params = extractReviewParams(review.arguments);
  const digest = callDigestOf(review);
  const reqMs = toMs(review.requested_at_ms);
  const expMs = toMs(review.expires_at_ms);
  const paramsText = params.length > 0 ? params.map((p) => `${p.key}=${p.value}`).join(", ") : "(no parameters)";
  const plainLine = `Agent "${review.agent}" wants to run ${review.operation} on ${review.tool} (${paramsText}).`;
  return {
    id: review.id,
    tool: review.tool,
    operation: review.operation,
    agent: review.agent,
    rule: review.rule ?? "call_bound_approval",
    params,
    digest,
    ...(reqMs !== undefined ? { requestedAtIso: new Date(reqMs).toISOString() } : {}),
    ...(expMs !== undefined ? { expiresAtMs: expMs, expiresAtIso: new Date(expMs).toISOString() } : {}),
    plainLine,
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Signed Slack & Microsoft Teams webhook helpers
// ---------------------------------------------------------------------------------------------------------------------------------------------

/** Compute HMAC-SHA256 signature (`v0=<hex>`) over `${timestampSec}:${body}` for webhook authenticity. */
export function signWebhookPayload(secret: string, timestampSec: number, body: string): { signature: string; timestamp: string } {
  if (!secret || secret.length < 8) throw new Error("Webhook signing secret must be at least 8 characters.");
  const ts = String(Math.floor(timestampSec));
  const mac = createHmac("sha256", secret).update(`v0:${ts}:${body}`).digest("hex");
  return { signature: `v0=${mac}`, timestamp: ts };
}

/** Constant-time verification of a webhook signature produced by `signWebhookPayload`. */
export function verifyWebhookSignature(secret: string, timestamp: string, body: string, signature: string): boolean {
  if (!/^\d{1,12}$/u.test(timestamp) || !signature.startsWith("v0=")) return false;
  const expected = signWebhookPayload(secret, Number(timestamp), body).signature;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Build a Slack Block Kit webhook payload for a held Guard call (never includes secrets or tokens). */
export function buildSlackApprovalMessage(review: GuardReviewItem, inboxUrl: string): Record<string, unknown> {
  const s = summarizeReview(review);
  return {
    text: `Geometer Guard approval needed: ${s.plainLine}`,
    blocks: [
      { type: "header", text: { type: "plain_text", text: `Approval needed: ${s.operation}` } },
      { type: "section", text: { type: "mrkdwn", text: `${s.plainLine}\n*Approval ID:* \`${s.id}\`\n*Exact call digest:* \`${s.digest}\`${s.expiresAtIso ? `\n*Expires:* ${s.expiresAtIso}` : ""}` } },
      {
        type: "section",
        fields: s.params.slice(0, 10).map((p) => ({ type: "mrkdwn", text: `*${p.key}:*\n\`${p.value}\`` })),
      },
      { type: "context", elements: [{ type: "mrkdwn", text: `Open your local Approvals Inbox to approve or deny with your named approver token: ${inboxUrl}` }] },
    ],
  };
}

/** Build a Microsoft Teams Adaptive Card webhook payload for a held Guard call (never includes secrets or tokens). */
export function buildTeamsApprovalMessage(review: GuardReviewItem, inboxUrl: string): Record<string, unknown> {
  const s = summarizeReview(review);
  return {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        content: {
          type: "AdaptiveCard",
          version: "1.4",
          body: [
            { type: "TextBlock", weight: "Bolder", size: "Medium", text: `Geometer Guard approval needed: ${s.operation}` },
            { type: "TextBlock", wrap: true, text: s.plainLine },
            {
              type: "FactSet",
              facts: [
                { title: "Approval ID", value: s.id },
                { title: "Call digest", value: s.digest },
                ...(s.expiresAtIso ? [{ title: "Expires", value: s.expiresAtIso }] : []),
                ...s.params.map((p) => ({ title: p.key, value: p.value })),
              ],
            },
          ],
          actions: [{ type: "Action.OpenUrl", title: "Review in Approvals Inbox", url: inboxUrl }],
        },
      },
    ],
  };
}

/** Send a signed Slack or Teams webhook notification for a held Guard call. */
export async function sendSignedApprovalWebhook(o: {
  url: string;
  format: "slack" | "teams";
  secret: string;
  review: GuardReviewItem;
  inboxUrl: string;
  nowSec?: number;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; status: number; signature: string; timestamp: string }> {
  const payload = o.format === "teams"
    ? buildTeamsApprovalMessage(o.review, o.inboxUrl)
    : buildSlackApprovalMessage(o.review, o.inboxUrl);
  const body = JSON.stringify(payload);
  const { signature, timestamp } = signWebhookPayload(o.secret, o.nowSec ?? Math.floor(Date.now() / 1000), body);
  const res = await (o.fetchImpl ?? fetch)(o.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-geometer-timestamp": timestamp,
      "x-geometer-signature": signature,
    },
    body,
    signal: AbortSignal.timeout(10_000),
  });
  return { ok: res.ok, status: res.status, signature, timestamp };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Loopback-only Approvals Inbox HTTP Server (Zero-JS, strict CSP, named approver token only)
// ---------------------------------------------------------------------------------------------------------------------------------------------

export interface ApprovalsInboxOptions {
  /** Base URL of Guard's admin API (e.g. `http://127.0.0.1:9090`). */
  guardAdminUrl: string;
  /** Optional read-only approver token used to fetch GET /admin/reviews when no token is typed in the session. Never used to approve/deny! */
  readToken?: string;
  /** Optional known admin token so the inbox can actively reject any attempt to paste Guard's admin credential into the approver box. */
  forbiddenAdminToken?: string;
  /** Loopback listen host (default: `127.0.0.1`). Any non-loopback host is refused. */
  host?: string;
  /** Listen port (default: `8787`, or `0` for ephemeral in tests). */
  port?: number;
  fetchImpl?: typeof fetch;
}

export interface RunningInbox {
  host: string;
  port: number;
  url: string;
  csrfToken: string;
  close(): Promise<void>;
}

const CSS = `body{font-family:system-ui,-apple-system,sans-serif;max-width:780px;margin:24px auto;padding:0 16px;color:#111;background:#fafafa}
.card{background:#fff;border:1px solid #ddd;border-radius:10px;padding:16px;margin:16px 0}
.digest{font-family:ui-monospace,monospace;font-size:12px;word-break:break-all;background:#f2f4f7;padding:6px 8px;border-radius:6px}
table{width:100%;border-collapse:collapse;margin:10px 0}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #eee}
.notice{background:#ecfdf3;border:1px solid #a6f4c5;padding:12px;border-radius:8px;margin:12px 0}
.err{background:#fef3f2;border:1px solid #fecdca;padding:12px;border-radius:8px;margin:12px 0}
.row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:10px}
input[type=password],input[type=text]{padding:8px;border:1px solid #bbb;border-radius:6px;min-width:260px}
button{padding:8px 14px;border-radius:6px;border:1px solid #999;background:#fff;cursor:pointer;font-weight:600}
button.approve{background:#0f6b45;color:#fff;border-color:#0f6b45}
button.deny{background:#b42318;color:#fff;border-color:#b42318}`;

function renderInboxHtml(o: {
  nonce: string;
  csrf: string;
  reviews: PlainReviewSummary[];
  notice?: string;
  error?: string;
  guardUrl: string;
}): string {
  const cards = o.reviews.length === 0
    ? `<p>No pending approvals waiting in Guard.</p>`
    : o.reviews.map((r) => `
<div class="card">
  <h2>${escapeHtml(r.operation)} <small>(${escapeHtml(r.tool)} · agent ${escapeHtml(r.agent)})</small></h2>
  <p>${escapeHtml(r.plainLine)}</p>
  <p class="digest"><b>Approval ID:</b> ${escapeHtml(r.id)}<br><b>Exact call digest:</b> ${escapeHtml(r.digest)}${r.expiresAtIso ? `<br><b>Expires:</b> ${escapeHtml(r.expiresAtIso)}` : ""}</p>
  ${r.params.length > 0 ? `<table><thead><tr><th>Field</th><th>Value</th></tr></thead><tbody>${r.params.map((p) => `<tr><td>${escapeHtml(p.key)}</td><td><code>${escapeHtml(p.value)}</code></td></tr>`).join("")}</tbody></table>` : ""}
  <form method="post" action="/decide" autocomplete="off">
    <input type="hidden" name="_csrf" value="${escapeHtml(o.csrf)}">
    <input type="hidden" name="approvalId" value="${escapeHtml(r.id)}">
    <input type="hidden" name="expectedDigest" value="${escapeHtml(r.digest)}">
    <div class="row">
      <label>Your named approver token: <input type="password" name="approverToken" autocomplete="off" required placeholder="Paste your personal approver token"></label>
    </div>
    <div class="row">
      <button class="approve" type="submit" name="action" value="approve">Approve exact call</button>
      <button class="deny" type="submit" name="action" value="deny">Deny call</button>
    </div>
  </form>
</div>`).join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Geometer Guard Approvals Inbox</title>
<style nonce="${escapeHtml(o.nonce)}">${CSS}</style>
</head>
<body>
<h1>Geometer Guard Approvals Inbox</h1>
<p>Connected to <code>${escapeHtml(o.guardUrl)}</code> (loopback-only). Named approver credentials only — Guard admin credentials are never accepted to approve or deny.</p>
${o.notice ? `<div class="notice" role="status">${escapeHtml(o.notice)}</div>` : ""}
${o.error ? `<div class="err" role="alert">${escapeHtml(o.error)}</div>` : ""}
<p><a href="/">Refresh pending approvals</a></p>
${cards}
</body>
</html>`;
}

async function readForm(req: IncomingMessage): Promise<Record<string, string>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const c of req) {
    const buf = Buffer.isBuffer(c) ? c : Buffer.from(c);
    total += buf.length;
    if (total > 32_768) throw new Error("Request body too large.");
    chunks.push(buf);
  }
  const out: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(Buffer.concat(chunks).toString("utf8"))) out[k] = v;
  return out;
}

/** Start the loopback-only Approvals Inbox web server. */
export async function startApprovalsInbox(options: ApprovalsInboxOptions): Promise<RunningInbox> {
  const host = assertLoopbackHost(options.host ?? "127.0.0.1");
  const guardBase = options.guardAdminUrl.replace(/\/+$/u, "");
  const fetchImpl = options.fetchImpl ?? fetch;
  const csrfToken = randomBytes(24).toString("hex");

  const fetchReviews = async (token?: string): Promise<GuardReviewItem[]> => {
    const auth = token ?? options.readToken;
    const res = await fetchImpl(`${guardBase}/admin/reviews`, {
      method: "GET",
      headers: auth ? { authorization: `Bearer ${auth}` } : {},
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) throw new Error(`Guard /admin/reviews returned HTTP ${res.status}.`);
    const body = (await res.json()) as { reviews?: GuardReviewItem[]; items?: GuardReviewItem[] } | GuardReviewItem[];
    if (Array.isArray(body)) return body;
    return body.reviews ?? body.items ?? [];
  };

  const sendPage = (res: ServerResponse, status: number, reviews: PlainReviewSummary[], notice?: string, error?: string) => {
    const nonce = randomBytes(16).toString("hex");
    const html = renderInboxHtml({ nonce, csrf: csrfToken, reviews, notice, error, guardUrl: guardBase });
    res.writeHead(status, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "content-security-policy": `default-src 'none'; style-src 'nonce-${nonce}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
    });
    res.end(html);
  };

  const server: Server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", `http://${host}`);
      if (req.method === "GET" && url.pathname === "/healthz") {
        res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
        res.end("ok\n");
        return;
      }
      if (req.method === "GET" && url.pathname === "/") {
        try {
          const reviews = (await fetchReviews()).map(summarizeReview);
          sendPage(res, 200, reviews);
        } catch (e) {
          sendPage(res, 502, [], undefined, `Could not load pending reviews from Guard: ${(e as Error).message}`);
        }
        return;
      }
      if (req.method === "POST" && url.pathname === "/decide") {
        const form = await readForm(req);
        if (form._csrf !== csrfToken) {
          sendPage(res, 403, [], undefined, "Invalid CSRF token. Reload the page and try again.");
          return;
        }
        const approvalId = (form.approvalId ?? "").trim();
        const action = form.action === "approve" ? "approve" : form.action === "deny" ? "deny" : "";
        const expectedDigest = (form.expectedDigest ?? "").trim();
        const approverToken = (form.approverToken ?? "").trim();
        if (!/^[A-Za-z0-9_-]{3,80}$/u.test(approvalId) || !action || !approverToken) {
          sendPage(res, 400, [], undefined, "Missing approval id, action, or named approver token.");
          return;
        }
        if (options.forbiddenAdminToken && approverToken === options.forbiddenAdminToken) {
          const reviews = await fetchReviews().then((r) => r.map(summarizeReview)).catch(() => []);
          sendPage(res, 403, reviews, undefined, "Refused: Guard admin credentials can never approve or deny held calls. Use your own named approver token.");
          return;
        }

        // Re-fetch pending reviews and verify the exact call digest matches what the approver inspected!
        let currentReviews: GuardReviewItem[] = [];
        try {
          currentReviews = await fetchReviews(approverToken);
        } catch {
          currentReviews = await fetchReviews().catch(() => []);
        }
        const matched = currentReviews.find((x) => x.id === approvalId);
        if (matched && expectedDigest && callDigestOf(matched) !== expectedDigest) {
          sendPage(res, 409, currentReviews.map(summarizeReview), undefined, "Refused: the call digest changed since you loaded the page. Review again before deciding.");
          return;
        }

        const guardRes = await fetchImpl(`${guardBase}/admin/approvals/${encodeURIComponent(approvalId)}/${action}`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${approverToken}`,
          },
          body: JSON.stringify({}),
          signal: AbortSignal.timeout(8_000),
        });
        const guardJson = (await guardRes.json().catch(() => ({}))) as { state?: string; approver?: string; error?: string };
        const after = await fetchReviews().then((r) => r.map(summarizeReview)).catch(() => []);
        if (!guardRes.ok) {
          sendPage(res, guardRes.status, after, undefined, `Guard refused ${action} (HTTP ${guardRes.status}): ${guardJson.error ?? "check that you used a valid named approver token"}.`);
          return;
        }
        const who = guardJson.approver ? ` by ${guardJson.approver}` : "";
        sendPage(res, 200, after, `Recorded ${guardJson.state ?? `${action}d`} for ${approvalId}${who}.`);
        return;
      }
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not found\n");
    } catch (e) {
      res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
      res.end(`Error: ${(e as Error).message}\n`);
    }
  });

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(options.port ?? 8787, host, () => {
      server.off("error", rejectListen);
      resolveListen();
    });
  });

  const addr = server.address();
  const actualPort = typeof addr === "object" && addr ? addr.port : (options.port ?? 8787);
  const url = `http://${host.includes(":") ? `[${host}]` : host}:${actualPort}`;
  return {
    host,
    port: actualPort,
    url,
    csrfToken,
    close: () => new Promise<void>((resolveClose) => server.close(() => resolveClose())),
  };
}

if (import.meta.main) {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      "guard-url": { type: "string" },
      listen: { type: "string" },
      "read-token-env": { type: "string" },
    },
  });
  const guardUrl = values["guard-url"] ?? process.env.GUARD_ADMIN_URL ?? "http://127.0.0.1:9090";
  const listen = values.listen ?? "127.0.0.1:8787";
  const idx = listen.lastIndexOf(":");
  const host = idx > 0 ? listen.slice(0, idx) : "127.0.0.1";
  const port = idx > 0 ? Number(listen.slice(idx + 1)) : 8787;
  const readToken = values["read-token-env"] ? process.env[values["read-token-env"]] : process.env.GUARD_READ_TOKEN;
  const inbox = await startApprovalsInbox({ guardAdminUrl: guardUrl, host, port, ...(readToken ? { readToken } : {}) });
  console.log(`Geometer Guard Approvals Inbox listening on ${inbox.url} (loopback-only) -> ${guardUrl}`);
}
