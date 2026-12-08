import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { YamlParseError, parseYaml } from "../yaml.ts";
import { draftFromText, main as openapiMain, Refusal, specFromAccept } from "../openapi-to-spec.ts";
import { sha256 } from "../openapi-read.ts";
import { buildValidatedAccept, interactiveAccept, parseKeepRuleFlag, runAcceptDraftCli } from "../accept-draft.ts";
import {
  assertLoopbackHost,
  buildSlackApprovalMessage,
  buildTeamsApprovalMessage,
  callDigestOf,
  sendSignedApprovalWebhook,
  signWebhookPayload,
  startApprovalsInbox,
  summarizeReview,
  verifyWebhookSignature,
} from "../approvals-inbox.ts";
import type { GuardReviewItem } from "../approvals-inbox.ts";
import { captureIo, tempDir } from "./helpers.ts";

const SAMPLE_OPENAPI_YAML = `---
# Refunds API in native YAML
openapi: "3.0.3"
info:
  title: Refunds Service
  version: "1.2.0"
  description: |
    Handles customer refunds and charges.
    Multi-line block scalar test.
servers:
  - url: https://api.example.test/v1
paths:
  /charges/{charge_id}:
    get:
      operationId: getCharge
      summary: Read one charge
      parameters:
        - name: charge_id
          in: path
          required: true
          schema:
            type: string
      responses:
        "200":
          description: ok
  /refunds:
    post:
      operationId: createRefund
      summary: Issue a refund
      parameters:
        - name: Idempotency-Key
          in: header
          schema:
            type: string
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/RefundRequest"
      responses:
        "201":
          description: created
  /transfers:
    post:
      operationId: createTransfer
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required: [from_account_id, to_account_id, amount]
              properties:
                from_account_id: { type: string }
                to_account_id: { type: string }
                amount: { type: integer, minimum: 1 }
      responses:
        "201":
          description: transferred
components:
  schemas:
    RefundRequest:
      type: object
      required:
        - charge_id
        - amount
      properties:
        charge_id:
          type: string
        amount:
          type: integer
          minimum: 1
          maximum: 500000
        note:
          type: [string, "null"]
`;

test("parseYaml handles mappings, sequences, flow collections, block scalars, and refuses dangerous tags", () => {
  const doc = parseYaml(SAMPLE_OPENAPI_YAML) as Record<string, any>;
  assert.equal(doc.openapi, "3.0.3");
  assert.equal(doc.info.title, "Refunds Service");
  assert.match(doc.info.description, /Multi-line block scalar test/u);
  assert.deepEqual(doc.components.schemas.RefundRequest.required, ["charge_id", "amount"]);
  assert.deepEqual(doc.components.schemas.RefundRequest.properties.note.type, ["string", "null"]);
  assert.throws(() => parseYaml("bad: !!js/function 'function(){}'"), YamlParseError);
});

test("openapi-to-spec natively reads OpenAPI YAML files via draftFromText and CLI draft", () => {
  const draft = draftFromText(SAMPLE_OPENAPI_YAML, { tool: "refunds" });
  assert.equal(draft.source.openapi, "3.0.3");
  assert.equal(draft.source.base_path, "/v1");
  assert.deepEqual(draft.routes.map((r) => r.operation).sort(), ["create_refund", "create_transfer", "get_charge"]);
  const refundOnce = draft.suggestions.find((s) => s.id === "create_refund-once");
  assert.equal(refundOnce?.idempotency_header, "Idempotency-Key");

  const dir = tempDir();
  const yamlPath = join(dir, "api.yaml");
  const draftPath = join(dir, "draft.json");
  writeFileSync(yamlPath, SAMPLE_OPENAPI_YAML);
  const io = captureIo();
  const code = openapiMain(["draft", yamlPath, "--out", draftPath, "--tool", "refunds"], io);
  assert.equal(code, 0, io.err_.join("\n"));
  assert.equal(existsSync(draftPath), true);
  assert.equal(existsSync(join(dir, "accept.template.json")), true);
});

test("accept-draft builds validated accept.json via CLI flags and interactive mode, and refuses inverted bounds", async () => {
  const dir = tempDir();
  const draft = draftFromText(SAMPLE_OPENAPI_YAML, { tool: "refunds" });
  const draftText = `${JSON.stringify(draft, null, 2)}\n`;
  const draftPath = join(dir, "draft.json");
  const acceptPath = join(dir, "accept.json");
  writeFileSync(draftPath, draftText);

  assert.deepEqual(parseKeepRuleFlag("create_refund-amount-bound:min=1,max=50000,unit=cents"), {
    id: "create_refund-amount-bound",
    values: { min: "1", max: "50000", unit: "cents" },
  });

  const out: string[] = [];
  const err: string[] = [];
  const code = await runAcceptDraftCli([
    "--draft", draftPath,
    "--out", acceptPath,
    "--tenant", "acme",
    "--reviewed-by", "alex.reviewer",
    "--keep-route", "get_charge,create_refund",
    "--keep-rule", "create_refund-amount-bound:min=1,max=50000,unit=cents",
    "--keep-rule", "create_refund-needs-approval:threshold=10000,unit=cents",
    "--keep-rule", "create_refund-once:key_fields=charge_id",
    "--keep-rule", "create_refund-spend-per-day:cap=200000",
    "--forbid", "create_transfer",
  ], { out: (l) => out.push(l), err: (l) => err.push(l) });

  assert.equal(code, 0, err.join("\n"));
  assert.equal(existsSync(acceptPath), true);
  const acceptJson = JSON.parse(readFileSync(acceptPath, "utf8"));
  const built = specFromAccept(draft, acceptJson, sha256(draftText));
  assert.equal(built.kept.routes.length, 3);
  assert.ok(built.kept.rules.includes("create_refund-needs-approval"));
  assert.ok(built.kept.rules.includes("create_transfer-forbidden"));

  // Inverted threshold (>= max) must be refused before writing
  assert.throws(() => buildValidatedAccept({
    draft,
    draftSha256: sha256(draftText),
    tenant: "acme",
    reviewedBy: "alex.reviewer",
    keepRoutes: ["create_refund"],
    keepRules: [
      { id: "create_refund-amount-bound", values: { min: "1", max: "10000" } },
      { id: "create_refund-needs-approval", values: { threshold: "10000" } },
    ],
  }), Refusal);

  // Interactive mode Q&A produces valid accept.json
  const answers = [
    "acme",            // tenant
    "alex.reviewer",   // reviewer
    "y",               // get_charge
    "y",               // create_refund
    "forbid",          // create_transfer
    "y", "1", "50000", "cents", // create_refund-amount-bound
    "n",               // create_refund-needs-approval
    "y", "charge_id",  // create_refund-once
    "n",               // create_refund-spend-per-day
    "n",               // create_refund-count-per-day
    "n", "n", "n", "n", "n", "n", // create_transfer suggestions
  ];
  let idx = 0;
  const inter = await interactiveAccept(draft, sha256(draftText), async () => answers[idx++] ?? "n", () => {});
  assert.ok(inter.kept.rules.includes("create_refund-amount-bound"));
  assert.ok(inter.kept.rules.includes("create_transfer-forbidden"));
});

test("approvals-inbox enforces loopback-only binding, computes exact digests, and signs Slack/Teams webhooks", async () => {
  assert.equal(assertLoopbackHost("127.0.0.1"), "127.0.0.1");
  assert.equal(assertLoopbackHost("localhost"), "127.0.0.1");
  assert.equal(assertLoopbackHost("::1"), "::1");
  assert.throws(() => assertLoopbackHost("0.0.0.0"), /loopback-only/u);
  assert.throws(() => assertLoopbackHost("192.168.1.10"), /loopback-only/u);

  const review: GuardReviewItem = {
    id: "apr_001",
    tool: "refunds",
    operation: "create_refund",
    agent: "support-bot",
    rule: "create_refund-needs-approval",
    arguments: ["map", { charge_id: ["str", "ch_A"], amount: ["int", "20000"], reason: ["str", "late"] }],
    requested_at_ms: "1765190400000",
    expires_at_ms: "1765276800000",
  };
  const summary = summarizeReview(review);
  assert.match(summary.digest, /^sha256:[0-9a-f]{64}$/u);
  assert.equal(summary.digest, callDigestOf(review));
  assert.match(summary.plainLine, /create_refund.*amount=20000.*charge_id=ch_A/u);

  const slack = buildSlackApprovalMessage(review, "http://127.0.0.1:8787");
  assert.ok(JSON.stringify(slack).includes(summary.digest));
  const teams = buildTeamsApprovalMessage(review, "http://127.0.0.1:8787");
  assert.ok(JSON.stringify(teams).includes(summary.digest));

  const signed = signWebhookPayload("super-secret-signing-key", 1765190400, '{"ok":true}');
  assert.equal(verifyWebhookSignature("super-secret-signing-key", signed.timestamp, '{"ok":true}', signed.signature), true);
  assert.equal(verifyWebhookSignature("super-secret-signing-key", signed.timestamp, '{"ok":false}', signed.signature), false);

  let seenSig = "";
  let seenBody = "";
  const sent = await sendSignedApprovalWebhook({
    url: "https://hooks.example.test/services/T/B/X",
    format: "slack",
    secret: "super-secret-signing-key",
    review,
    inboxUrl: "http://127.0.0.1:8787",
    nowSec: 1765190400,
    fetchImpl: async (_url, init) => {
      seenSig = new Headers(init?.headers).get("x-geometer-signature") ?? "";
      seenBody = String(init?.body ?? "");
      return new Response("ok", { status: 200 });
    },
  });
  assert.equal(sent.ok, true);
  assert.equal(verifyWebhookSignature("super-secret-signing-key", sent.timestamp, seenBody, seenSig), true);
});

test("approvals-inbox loopback HTTP server shows reviews in zero-JS HTML, blocks admin token, verifies digest, and forwards named approver decisions", async () => {
  const review: GuardReviewItem = {
    id: "apr_live_1",
    tool: "refunds",
    operation: "create_refund",
    agent: "support-bot",
    arguments: ["map", { charge_id: ["str", "ch_Z"], amount: ["int", "25000"] }],
    expires_at_ms: String(Date.now() + 3_600_000),
  };
  const pending: GuardReviewItem[] = [review];
  const forwarded: { url: string; auth: string }[] = [];

  const inbox = await startApprovalsInbox({
    guardAdminUrl: "http://127.0.0.1:19999",
    readToken: "tok_reader",
    forbiddenAdminToken: "tok_admin_never",
    host: "127.0.0.1",
    port: 0,
    fetchImpl: async (url, init) => {
      const u = String(url);
      const auth = new Headers(init?.headers).get("authorization") ?? "";
      if (u.endsWith("/admin/reviews")) {
        return new Response(JSON.stringify({ reviews: pending }), { status: 200, headers: { "content-type": "application/json" } });
      }
      if (u.endsWith("/admin/approvals/apr_live_1/approve")) {
        forwarded.push({ url: u, auth });
        pending.length = 0;
        return new Response(JSON.stringify({ state: "approved", approver: "alex.reviewer" }), { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
    },
  });

  try {
    const pageRes = await fetch(`${inbox.url}/`);
    assert.equal(pageRes.status, 200);
    const csp = pageRes.headers.get("content-security-policy") ?? "";
    assert.match(csp, /default-src 'none'/u);
    const html = await pageRes.text();
    assert.doesNotMatch(html, /<script\b/iu);
    const digest = callDigestOf(review);
    assert.ok(html.includes(digest));
    assert.ok(html.includes("ch_Z"));

    // Admin token is rejected before ever calling Guard
    const adminAttempt = await fetch(`${inbox.url}/decide`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        _csrf: inbox.csrfToken,
        approvalId: "apr_live_1",
        expectedDigest: digest,
        approverToken: "tok_admin_never",
        action: "approve",
      }),
    });
    assert.equal(adminAttempt.status, 403);
    assert.equal(forwarded.length, 0);

    // Mismatched digest is rejected (409)
    const staleAttempt = await fetch(`${inbox.url}/decide`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        _csrf: inbox.csrfToken,
        approvalId: "apr_live_1",
        expectedDigest: "sha256:0000000000000000000000000000000000000000000000000000000000000000",
        approverToken: "tok_alex_approver",
        action: "approve",
      }),
    });
    assert.equal(staleAttempt.status, 409);
    assert.equal(forwarded.length, 0);

    // Valid named approver token with matching digest approves cleanly
    const okAttempt = await fetch(`${inbox.url}/decide`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        _csrf: inbox.csrfToken,
        approvalId: "apr_live_1",
        expectedDigest: digest,
        approverToken: "tok_alex_approver",
        action: "approve",
      }),
    });
    assert.equal(okAttempt.status, 200);
    const okHtml = await okAttempt.text();
    assert.match(okHtml, /Recorded approved for apr_live_1 by alex\.reviewer/u);
    assert.deepEqual(forwarded, [{ url: "http://127.0.0.1:19999/admin/approvals/apr_live_1/approve", auth: "Bearer tok_alex_approver" }]);
  } finally {
    await inbox.close();
  }
});
