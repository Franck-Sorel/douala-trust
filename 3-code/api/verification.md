# Verification Index — API

Maps requirements and acceptance criteria to the automated tests of this component that verify them. Structure and maintenance rules: see Testing Conventions in [`../CLAUDE.code.md`](../CLAUDE.code.md).

| Requirement | AC | Test | Kind | Added |
|-------------|----|------|------|-------|
| [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) | AC-req-structured | test/db/schema.test.ts::Epic 1 schema > requirements > store description, expected result, test method, required evidence and priority | integration | 2026-12-16 |
| [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) | AC-req-structured | test/db/schema.test.ts::Epic 1 schema > requirements > reject a requirement with %s | integration | 2026-12-16 |
| [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) | AC-req-frozen | test/db/schema.test.ts::Epic 1 schema > requirements > cannot be edited or deleted in place | integration | 2026-12-16 |
| [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) | AC-req-frozen | test/db/schema.test.ts::Epic 1 schema > requirements > change by appending a new version with a reason, preserving the original | integration | 2026-12-16 |
| [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) | AC-req-versioned | test/db/schema.test.ts::Epic 1 schema > requirements > change by appending a new version with a reason, preserving the original | integration | 2026-12-16 |
