# Verification Index — Buyer App

Maps requirements and acceptance criteria to the automated tests of this component that verify them. Structure and maintenance rules: see Testing Conventions in [`../CLAUDE.code.md`](../CLAUDE.code.md).

| Requirement | AC | Test | Kind | Added |
|-------------|----|------|------|-------|
| [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) | AC-req-structured | test/draft/model.test.ts::validateDraft > accepts a draft whose requirements carry all four structured fields | unit | 2026-12-10 |
| [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) | AC-req-structured | test/draft/model.test.ts::validateDraft > rejects a requirement missing %s | unit | 2026-12-10 |
| [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) | AC-req-structured | test/draft/model.test.ts::toRequestPayload > produces the POST /requests product and requirements shape without local ids | unit | 2026-12-10 |
| [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) | AC-req-structured | test/draft/DraftForm.test.tsx::DraftForm > flags every missing structured field when the buyer checks the draft | integration | 2026-12-10 |
| [REQ-F-requirements-first-class](../../1-spec/requirements/REQ-F-requirements-first-class.md) | AC-req-structured | test/draft/DraftForm.test.tsx::DraftForm > confirms a complete draft | integration | 2026-12-10 |
