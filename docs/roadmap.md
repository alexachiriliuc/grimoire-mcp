# Four-stage MVP roadmap

1. **Secure connection — authenticated MVP accepted.** Auth0 + Worker resource server, pinned owner, deployed JWT header fix, successful ChatGPT consent and ping/read_note. Operator confirmed Dashboard Logs, Traces and Issues disabled with no export destinations. Checks: 94/94 local tests, 19/19 runtime checks, 24/24 production smoke tests. Remaining: refresh token rotation acceptance and separately approved first commit.
2. **Useful notebook.** One D1 database, stable notebook/page IDs, structured text, explicit read/create/append/update tools and shared services. Distinct write authorization, version checks, idempotency and minimal revisions.
3. **Safe everyday use.** Recovery/export, destructive confirmation, compact attribution/audit records, simple search and abuse controls based on observed usage.
4. **Native iPad.** SwiftUI/PencilKit, offline persistence, independent handwriting layers, incremental sync and conflict recovery. R2 only when binary assets require it.

Stages 2–4 are not implemented. No commercial infrastructure, microservices, custom OAuth server or prematurely selected sync algorithm.

Stage 1 follow-up: verify renewal after the 300-second access-token lifetime and rotating-refresh behavior without logging or sharing credentials. Initial authenticated tool success is not proof of refresh rotation. No stage 2 implementation is authorized by this acceptance record.
