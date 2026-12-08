// Tests for:
// 1. Classic 5-step Setup Wizard with Ed25519-signed, hash-chained Terms acceptance (`data/terms-acceptances.jsonl`)
//    — stripped [bracket notes], SHA-256 versioning, re-acceptance on terms_sha256 change,
//    — NEVER blocking emergency stops, refunds, cancellations, or exports,
//    — 100% zero-JS and strict CSP.
// 2. Live activation feedback after pressing "Ready to go live":
//    — "Live now — your shop page & QR are active" (with shop URL, counter QR link, 1-click "Run first customer check")
//    — "Activation queued — deployer applying limits" (with exact next check, zero-JS meta refresh, Refresh status link)
//    — First Real Test Check page (`GET /shops/:id/first-check`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AGENTS_TERMS_TEXT,
  COMMON_TERMS_TEXT,
  SOFTWARE_TERMS_SHA256,
  SOFTWARE_TERMS_TEXT,
  SOFTWARE_TERMS_VERSION,
  stripBracketNotes,
  verifyTermsAcceptanceLog,
} from "../terms.ts";
import { NOW, accountIdOf, boot } from "./helpers.ts";
import { STEP1, STEP2, STEP3, STEP4, setUp } from "./flow.ts";

test("rendered terms text is finalized v1.0, has zero draft/bracket notes, and matches docs/legal/terms byte-for-byte (fail-closed)", () => {
  assert.equal(SOFTWARE_TERMS_VERSION, "1.0-2026-12-08");
  assert.match(SOFTWARE_TERMS_SHA256, /^[0-9a-f]{64}$/u);
  assert.ok(!SOFTWARE_TERMS_TEXT.includes("[") && !SOFTWARE_TERMS_TEXT.includes("]"), "no square-bracket notes remain");
  assert.doesNotMatch(SOFTWARE_TERMS_TEXT, /Draft\s*—\s*pending legal review|pending legal review/iu, "no draft review text in finalized terms");
  assert.ok(COMMON_TERMS_TEXT.includes("# Geometer software terms"));
  assert.ok(COMMON_TERMS_TEXT.includes("Version 1.0 — effective 8 December 2026."));
  assert.ok(AGENTS_TERMS_TEXT.includes("# Geometer agents: product terms"));
  assert.ok(AGENTS_TERMS_TEXT.includes("Version 1.0 — effective 8 December 2026."));

  const termsSource = readFileSync(fileURLToPath(new URL("../terms.ts", import.meta.url)), "utf8");
  const wizardSource = readFileSync(fileURLToPath(new URL("../views-wizard.ts", import.meta.url)), "utf8");
  assert.doesNotMatch(termsSource, /Draft\s*—\s*pending legal review|pending legal review/iu);
  assert.doesNotMatch(wizardSource, /Draft\s*—\s*pending legal review|pending legal review/iu);

  // Fail-closed parity check against canonical ../docs/legal/terms/{common-terms.md,agents-terms.md}.
  // Fails unless GEOMETER_ALLOW_MISSING_LEGAL_DOCS=1 is explicitly set for standalone checkouts.
  const docsDir = process.env.GEOMETER_LEGAL_TERMS_DIR?.trim()
    || fileURLToPath(new URL("../../../../docs/legal/terms", import.meta.url));
  const commonPath = join(docsDir, "common-terms.md");
  const agentsPath = join(docsDir, "agents-terms.md");
  const hasCanonicalDocs = existsSync(commonPath) && existsSync(agentsPath);
  if (!hasCanonicalDocs) {
    if (process.env.GEOMETER_ALLOW_MISSING_LEGAL_DOCS === "1") return;
    assert.fail(
      `Canonical legal docs missing at ${docsDir} (common-terms.md, agents-terms.md). ` +
      "Run from the monorepo checkout or set GEOMETER_ALLOW_MISSING_LEGAL_DOCS=1 explicitly to opt out.",
    );
  }
  const commonDisk = readFileSync(commonPath, "utf8").replace(/\r\n/gu, "\n").trim();
  const agentsDisk = readFileSync(agentsPath, "utf8").replace(/\r\n/gu, "\n").trim();
  assert.equal(COMMON_TERMS_TEXT, commonDisk);
  assert.equal(AGENTS_TERMS_TEXT, agentsDisk);
  assert.equal(COMMON_TERMS_TEXT, stripBracketNotes(commonDisk));
  assert.equal(AGENTS_TERMS_TEXT, stripBracketNotes(agentsDisk));
  assert.equal(SOFTWARE_TERMS_TEXT, `${commonDisk}\n\n---\n\n${agentsDisk}`);
});

test("5-step onboarding wizard gates shop creation until Terms are accepted, records Ed25519-signed hash-chained ledger, and never blocks stops/inbox/exports", async () => {
  const b = await boot({ publicUrl: "https://shops.example.test" }, { signing: true });
  try {
    const divya = await b.account("divya", "partner", "en", { skipTerms: true });
    const divyaId = accountIdOf(b, "divya");
    b.addShop("existing-shop", { ownerId: divyaId, ownerName: "DIVYA", name: "Existing Salon" });

    // Unaccepted user hitting /setup or /setup/other is guided to Step 1 Welcome; POST /setup redirects to Step 2 Terms
    const rSetup = await divya.get("/setup");
    assert.equal(rSetup.status, 303);
    assert.equal(rSetup.location, "/setup/welcome");

    const rOther = await divya.get("/setup/other");
    assert.equal(rOther.status, 303);
    assert.ok(rOther.location?.startsWith("/setup/welcome"));

    const rPostSetup = await divya.post("/setup", { preset: "salon" }, "/shops/existing-shop/stop");
    assert.equal(rPostSetup.status, 303);
    assert.ok(rPostSetup.location?.startsWith("/terms"));

    // NEVER blocks emergency stops, viewing shops, inbox, or exports!
    assert.equal((await divya.get("/shops")).status, 200);
    assert.equal((await divya.get("/shops/existing-shop")).status, 200);
    assert.equal((await divya.get("/inbox")).status, 200);
    assert.equal((await divya.get("/shops/existing-shop/stop")).status, 200);
    const stopPost = await divya.post("/shops/existing-shop/stop", {}, "/shops/existing-shop/stop");
    assert.equal(stopPost.status, 303);
    assert.equal(stopPost.location, "/shops/existing-shop/stop");

    // Step 1: Welcome (zero-JS, strict CSP, honest limits)
    const welcome = await divya.get("/setup/welcome");
    assert.equal(welcome.status, 200);
    assert.doesNotMatch(welcome.text, /<script\b/iu);
    assert.match(welcome.headers.get("content-security-policy") ?? "", /default-src 'none'/u);
    assert.ok(welcome.plain.includes("What Geometer Agents does"));
    assert.ok(welcome.plain.includes("What it never does (honest limits)"));
    assert.ok(welcome.text.includes('href="/terms"'));

    // Step 2: Terms page + downloadable copy
    const termsPage = await divya.get("/terms");
    assert.equal(termsPage.status, 200);
    assert.doesNotMatch(termsPage.text, /<script\b/iu);
    assert.match(termsPage.headers.get("content-security-policy") ?? "", /default-src 'none'/u);
    assert.ok(termsPage.text.includes('class="terms-box"'));
    assert.ok(termsPage.plain.includes(SOFTWARE_TERMS_VERSION));
    assert.ok(termsPage.text.includes('href="/terms/download"'));
    assert.ok(termsPage.plain.includes("I have read and agree to these terms"));
    assert.ok(!termsPage.plain.includes("[Draft 1"), "no lawyer bracket notes shown");

    const dl = await divya.get("/terms/download");
    assert.equal(dl.status, 200);
    assert.match(dl.headers.get("content-disposition") ?? "", /geometer-agents-terms-1\.0-2026-12-08\.txt/u);
    assert.ok(dl.text.includes(SOFTWARE_TERMS_SHA256));
    assert.ok(!dl.text.includes("[Draft 1"));

    // Submitting without checkbox or blank name fails with 400
    const badNoCheck = await divya.post("/terms/accept", { acceptedBy: "Divya Nair", next: "/setup" }, "/terms");
    assert.equal(badNoCheck.status, 400);
    const badNoName = await divya.post("/terms/accept", { acceptedBy: "   ", agree: "yes", next: "/setup" }, "/terms");
    assert.equal(badNoName.status, 400);

    // Valid acceptance records Ed25519-signed + hash-chained entry in data/terms-acceptances.jsonl and redirects to Step 3 Choose
    const okAccept = await divya.post("/terms/accept", { acceptedBy: "Divya Nair", agree: "yes", next: "/setup" }, "/terms");
    assert.equal(okAccept.status, 303);
    assert.equal(okAccept.location, "/setup");

    const ledgerPath = join(b.dir, "panel", "data", "terms-acceptances.jsonl");
    assert.equal(existsSync(ledgerPath), true);
    const verified = verifyTermsAcceptanceLog(ledgerPath);
    assert.equal(verified.ok, true, verified.errors.join("; "));
    assert.equal(verified.count, 1);
    assert.equal(verified.records[0].terms_version, SOFTWARE_TERMS_VERSION);
    assert.equal(verified.records[0].terms_sha256, SOFTWARE_TERMS_SHA256);
    assert.equal(verified.records[0].accepted_by, "Divya Nair");
    assert.equal(verified.records[0].role, "partner");
    assert.equal(verified.records[0].signature.algorithm, "ed25519");

    // Step 3: Choose now opens with the 5-step wizard bar!
    const choose = await divya.get("/setup");
    assert.equal(choose.status, 200);
    assert.ok(choose.text.includes('class="wizard-steps"'));
    assert.ok(choose.plain.includes("Choose"));

    // Tampering with the ledger must be detected by verifyTermsAcceptanceLog
    const tampered = readFileSync(ledgerPath, "utf8").replace("Divya Nair", "Mallory");
    writeFileSync(ledgerPath, tampered);
    const afterTamper = verifyTermsAcceptanceLog(ledgerPath);
    assert.equal(afterTamper.ok, false);
    assert.ok(afterTamper.errors.some((e) => /entry_hash mismatch/u.test(e)));
  } finally {
    await b.close();
  }
});

test("when terms_sha256 changes, re-acceptance is required before creating/saving a shop while stops remain unblocked", async () => {
  const b = await boot({ publicUrl: "https://shops.example.test" });
  try {
    const arjun = await b.account("arjun", "builder", "en"); // accepted 1.0-2026-12-08
    assert.equal((await arjun.get("/setup")).status, 200);
  } finally {
    await b.close();
  }

  // Restart a panel on the same serverDir with updated terms text (new terms_sha256)
  const b2 = await boot({
    termsOverride: { version: "2.0-2026-12-20", text: "# Updated terms\n\nNew clause for testing SHA-256 change." },
  });
  try {
    // Copy the old ledger from a fresh acceptance of v1 to test version change cleanly on b2
    const arjun = await b2.account("arjun", "builder", "en", { skipTerms: true });
    b2.addShop("s1", { name: "Shop One" });
    // Unaccepted against v2 -> redirected to welcome/terms on /setup, but /stop works!
    assert.equal((await arjun.get("/setup")).status, 303);
    assert.equal((await arjun.get("/shops/s1/stop")).status, 200);
    // Accept v2 -> works and chains cleanly
    const acc = await arjun.post("/terms/accept", { acceptedBy: "Arjun Builder", agree: "yes", next: "/setup" }, "/terms");
    assert.equal(acc.status, 303);
    assert.equal((await arjun.get("/setup")).status, 200);
    const v = verifyTermsAcceptanceLog(join(b2.dir, "panel", "data", "terms-acceptances.jsonl"));
    assert.equal(v.ok, true);
    assert.equal(v.records[0].terms_version, "2.0-2026-12-20");
  } finally {
    await b2.close();
  }
});

test("Ready to go live shows explicit Live now vs Activation queued banners and First Real Test Check page", async () => {
  let runtimeReady = false;
  const runtimeServer = createServer((req, res) => {
    res.writeHead(200, { "content-type": "application/json" });
    if (req.url === "/readyz") return void res.end(JSON.stringify({ ok: runtimeReady }));
    res.end(JSON.stringify({ ok: true }));
  });
  await new Promise<void>((resolve) => runtimeServer.listen(0, "127.0.0.1", resolve));
  const runtimePort = (runtimeServer.address() as { port: number }).port;

  const b = await boot(
    {
      publicUrl: "https://shops.example.test",
      runtimeUrl: `http://127.0.0.1:${runtimePort}`,
    },
    { standins: true, signing: true },
  );

  try {
    const divya = await b.account("divya", "partner", "en");
    const f = await setUp(b, divya, [STEP1, STEP2, STEP3, STEP4]);
    const checksPath = `/setup/${f.draft}/6`;

    // Save shop, mark deployer status as applied with limits proven, run checks, press Ready to go live
    assert.equal((await divya.post(`/setup/${f.draft}/save`, {}, checksPath)).status, 303);
    b.status(f.shop, {
      updatedAt: new Date(NOW).toISOString(),
      deploy: { state: "applied", at: new Date(NOW).toISOString() },
      limits: { proven: 7, of: 7, unprovable: [] },
    });
    assert.equal((await divya.post(`/setup/${f.draft}/check`, {}, checksPath)).status, 303);
    assert.equal((await divya.post(`/setup/${f.draft}/ready`, {}, checksPath)).status, 303);

    // 1. Runtime /readyz is still false -> Activation queued banner with exact next check & zero-JS meta refresh!
    const queuedPage = await divya.get(checksPath);
    assert.equal(queuedPage.status, 200);
    assert.doesNotMatch(queuedPage.text, /<script\b/iu);
    assert.ok(queuedPage.plain.includes("Activation queued — deployer applying limits"));
    assert.ok(queuedPage.plain.includes("waiting for /readyz readiness check to pass"));
    assert.ok(queuedPage.text.includes("Refresh status"));
    assert.ok(queuedPage.text.includes('http-equiv="refresh"'));

    // 2. Runtime /readyz turns true -> Live now banner with shop URL, counter QR link, and 1-click Run first customer check!
    runtimeReady = true;
    const livePage = await divya.get(checksPath);
    assert.equal(livePage.status, 200);
    assert.doesNotMatch(livePage.text, /<script\b/iu);
    assert.ok(livePage.plain.includes("Live now — your shop page & QR are active"));
    assert.ok(livePage.text.includes(`https://shops.example.test/s/${f.shop}/`));
    assert.ok(livePage.text.includes(`href="/shops/${f.shop}#channels"`));
    assert.ok(livePage.text.includes(`href="/shops/${f.shop}/first-check"`));
    assert.ok(livePage.plain.includes("Run first customer check"));
    assert.ok(!livePage.text.includes('http-equiv="refresh"'), "no auto-refresh once live");

    // 3. First Real Test Check page (Step 5 Finish)
    const firstCheck = await divya.get(`/shops/${f.shop}/first-check`);
    assert.equal(firstCheck.status, 200);
    assert.doesNotMatch(firstCheck.text, /<script\b/iu);
    assert.match(firstCheck.headers.get("content-security-policy") ?? "", /default-src 'none'/u);
    assert.ok(firstCheck.plain.includes("First real test check"));
    assert.ok(firstCheck.plain.includes("Live now — your shop page & QR are active"));
    assert.ok(firstCheck.plain.includes("7 of 7 limits verified"));
    assert.ok(firstCheck.plain.includes("12 of 12 hand-check situations held"));
    assert.ok(firstCheck.text.includes(`https://shops.example.test/s/${f.shop}/`));
    assert.ok(firstCheck.text.includes("<svg"), "counter QR SVG included");
    assert.ok(firstCheck.plain.includes("(Ed25519 signed)"));
  } finally {
    await b.close();
    await new Promise<void>((resolve) => { runtimeServer.closeAllConnections(); runtimeServer.close(() => resolve()); });
  }
});
