# Revamp Migration Notice — `agents`

## 1. Status

**Superseded / Consolidated under Geometer 2.0 Revamp (21 Dec 2026)** — Ready for archival after parity & recovery verification.

Existing source code in this repository is intentionally retained intact until the archival wave completes after the full Geometer 2.0 release cycle. Do not add new templates, examples, or modules here; land changes in the successor repositories below.

## 2. Source Baseline

| Field | Value |
| :--- | :--- |
| **Repository** | `agents` (`https://github.com/GeometerLabs/agents.git`) |
| **Baseline `main` Commit SHA** | `7dcaa8d23c17d7eb52ce1e8217a6a692bf86c509` |
| **Salvage Backup Branch** | `backup/main-pre-revamp-2026-12-21` |
| **Salvage Git Bundle** | `.revamp-salvage/2026-12-21/bundles/agents.bundle` |

## 3. Where Everything Moved (Destination Map)

| Legacy Path / Capability | Successor Repository | Destination & Notes |
| :--- | :--- | :--- |
| 14 reference agents (`examples/`) | **`geometer-sdk`** | Migrated into `geometer-sdk` reference examples for builders and fintech teams. |
| OpenAPI Guard kit & sidecar starter (`companies/`, `sdk/`, `specs/`) | **`geometer-sdk`** | Migrated into `geometer-sdk` OpenAPI kit and SDK bindings. |
| IDE / Claude plugin (`plugin/`) | **`geometer-sdk`** | Migrated into `geometer-sdk` IDE plugin package. |
| Go explore harness & adapter tests (`go/`) | **`geometer-sdk`** | Migrated into `geometer-sdk` Go explore harness and adapter compatibility suite. |
| 16 India Shop Desk templates & sell guides (`templates/`) | **`streetlist`** | Consolidated into `shop-desk/templates/` inside the standalone `streetlist` repository. |
| Shared Shop Desk modules (`modules/`) | **`streetlist`** | Consolidated into `shop-desk/modules/` inside `streetlist`. |
| Dated pricing lists & price tooling (`prices/`) | **`streetlist`** | Consolidated into `shop-desk/prices/` inside `streetlist`. |
| Operator deploy bundle & panel (`bundle/`) | **`streetlist`** | Consolidated into `shop-desk/bundle/` inside `streetlist` (excluding `node_modules/`). |

## 4. Pre-Archival Recovery Checklist

Complete and sign off every check before setting `GeometerLabs/agents` to GitHub Read-Only Archive:

- [ ] **Git bundle restore verification:** Clone `.revamp-salvage/2026-12-21/bundles/agents.bundle` into a clean temp directory and verify `git rev-parse main` equals `7dcaa8d23c17d7eb52ce1e8217a6a692bf86c509`.
- [ ] **Consumer cutover check:** Verify `streetlist` hosted demo (`scripts/demo.ts`, `data/demo-source.json`), `geometer-sdk` examples/OpenAPI kit/IDE plugin/Go explore tests, and `geometer-docs` references no longer depend on this checkout.
- [ ] **Parity check:** Confirm all 16 Shop Desk templates and 14 reference examples build and pass hand-checks in their destination repos.
- [ ] **Owner sign-off:** Owner confirms zero active installer (`install.sh`) or Operator references remain pinned exclusively to `GeometerLabs/agents` and approves GitHub archival.
