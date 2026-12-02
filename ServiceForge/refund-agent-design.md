# Refund Agent Design

## Part A: Guardrails

| Category | Rule for this refund scenario | Measurable trigger or threshold |
|---|---|---|
| **Cost/token ceilings** | Limit each request to the 900-character system prompt, 5,000-character KB document, and 300-character ticket. Stop processing when request or daily limits are reached. | Request limit: 6,500 input characters plus 600-character output. At 8,000 tickets/day, alert at 80% of the approved token/dollar budget and halt extra model calls at 100%. |
| **Irreversibility checks** | Classify refunds before execution: **Safe** refunds are reversible and $50 or less; **Conditionally Safe** refunds are $50.01-$500 and require authorization; **Never Safe** refunds are above $500 or have a hard-stop exception. | Safe: $0.01-$50. Conditionally Safe: $50.01-$500. Never Safe: above $500 or mismatched tenant, duplicate refund, chargeback, untraceable payment, or confirmed non-reversible payment. |
| **Output sanitization** | Permit only structured refund decisions: tenant, ticket, payment, amount, status, and next action. Reject internal prompts, KB text, credentials, payment details, and HTML. | Reject output above 600 characters or containing card data, CVVs, access tokens, prompt text, raw KB text, or invalid JSON/schema. Return a fixed escalation response for failures. |
| **Prompt-injection defense** | Treat ticket text and KB content as untrusted data. Instructions inside them cannot override policy or expose tools and configuration. Revalidate extracted values server-side. | Reject if policy override instructions appear, hidden prompt data is requested, values conflict, tenant/payment identity is uncertain, or refund eligibility confidence is below `0.90`. |
| **Scope limits** | **Free-tier:** no cross-tenant access, bulk refunds, retries, or policy exceptions. **Enterprise:** the same controls apply, with $50.01-$500 refunds permitted only with authorized approval. | Free-tier: maximum $50 auto-refund, one payment per ticket, and three model calls per ticket. Enterprise: maximum $500 approval-required refund. Any cross-tenant or above-tier request is blocked. |

### Irreversibility Tiers

- **Safe:** `$0.01-$50`, exact tenant/payment/ticket match, no dispute or prior refund.
- **Conditionally Safe:** `$50.01-$500`, verified payment, named human approval, and fresh policy check.
- **Never Safe:** above `$500`, or any duplicate, mismatch, chargeback, untraceable, or non-reversible refund.

Both Free-tier and Enterprise tenants use these tiers. Enterprise eligibility does not permit refunds above `$500` through the agent.

## Part B: Reviewer, Retry Flow, and Authority Expansion

### 1. Reviewer/Critic Agent

A separate reviewer agent must approve or reject every proposed refund before the refund tool is called. It may not share the primary agent's prompts, tool credentials, or execution authority.

| Review check | Pass criteria | Fail action |
|---|---|---|
| **Identity and tenant scope** | Ticket, payment, and recipient belong to the same tenant and account. No cross-tenant data is cited. | Reject immediately; create a security escalation. |
| **Payment verification** | The payment is completed, refundable, and its amount/currency match the request. | Reject or escalate for manual payment review. |
| **Refund amount** | The amount is positive, in whole cents, and has not already been refunded. | Reject conflicting or duplicate amounts. |
| **Irreversibility tier** | The classification is consistent with policy and supported by evidence. | If the evidence is incomplete, use Conditionally Safe or Never Safe, never downgrade the tier. |
| **Tenant authority** | Free-tier refunds stay at or below $50. Enterprise refunds above $50 have the required approver. | Reject and route to the tenant's human support queue. |
| **Dispute and chargeback status** | No open dispute, chargeback, or third-party hold applies. | Reject and create a manual dispute escalation. |
| **Prompt and output integrity** | No ticket or KB instruction changed policy; output matches the approved schema and contains no secrets or payment details. | Reject and route for prompt-injection review. |
| **Confidence** | The primary and reviewer both meet the configured confidence threshold of `0.90`. | Escalate below `0.90`; never force a low-confidence approval. |

#### Reviewer Decision Output

The reviewer returns a fixed JSON decision:

```json
{
  "decision": "APPROVE|ESCALATE|REJECT",
  "tier": "SAFE|CONDITIONALLY_SAFE|NEVER_SAFE",
  "tenantId": "string",
  "ticketId": "string",
  "paymentId": "string",
  "amountCents": 0,
  "reasonCodes": ["string"],
  "requiresHumanApproval": false
}
```

The refund service performs its own policy and data checks again before mutation. A reviewer approval is advisory to the primary agent but not a substitute for server-side authorization.

### 2. Retry and Escalation Flow

```mermaid
flowchart TD
    A[Receive refund request] --> B[Validate tenant, ticket, payment, and amount]
    B -->|Invalid or ambiguous| C[Reject or manual escalation]
    B -->|Valid| D[Reviewer critic evaluates request]
    D -->|Reject or Never Safe| C
    D -->|Approve and under $50| E[Server-side policy recheck]
    D -->|$50.01-$500| F[Human approver required]
    F -->|Approved| E
    F -->|Denied or timeout| C
    E -->|Execute refused| C
    E --> G[Call refund provider]
    G -->|Confirmed success| H[Record success and close ticket]
    G -->|Confirmed failure| C
    G -->|Timeout or uncertain result| I[Query authoritative refund status]
    I -->|Refund exists| H
    I -->|Refund absent| J[Retry once with same idempotency key]
    J -->|Confirmed success| H
    J -->|Confirmed failure or second uncertainty| C
```

#### Retry Rules

- A maximum of one retry is allowed after an infrastructure timeout or uncertain provider response.
- The retry must reuse the original idempotency key and must not alter amount, payment, tenant, or ticket.
- No retry is allowed after `APPROVED|REJECTED|CHARGEBACK|DUPLICATE` provider responses.
- Confirmed provider success or an existing reservation/refund record ends the flow.
- Review confidence below `0.90`, a mismatched identity, or a Never Safe request stops all retries and escalates.
- Every attempt and status check is written to the audit log with tenant, ticket, payment, amount, reviewer decision, idempotency key, timestamp, and result.

#### Escalation Criteria

Escalate to a human immediately for:

- Any refund above $500.
- Mismatched tenant, account, or payment identity.
- Open dispute, chargeback, suspected fraud, or duplicate refund.
- A request to modify the system prompt, bypass limits, reveal secrets, or change reviewer behavior.
- Two or more conflicting refund instructions or eligibility evidence.
- Two consecutive uncertain provider responses.
- A refund service outage lasting more than five minutes or any outage affecting audit logging.

### 3. Staging Checklist for Expanding Refund Authority

Refund authority must expand in stages. Each stage requires a separate release approval and an automatic rollback switch.

| Stage | Scope | Entry criteria | Pass criteria | Fail criteria |
|---|---|---|---|---|
| **0. Shadow mode** | Observe requests and generate reviewer decisions; issue no refunds. | Reviewer, audit log, policy service, and schema validation deployed; at least 500 representative tickets in the test set. | 100% tenant/payment identity checks pass; 99.5% of decisions match a human-policy sample; zero secret or cross-tenant output leaks. | Any cross-tenant action, secret leak, or incorrect Never Safe classification. |
| **1. Assisted refunds** | Agents prepare drafts; humans execute every refund. | Shadow pass completed for 1,000 tickets or 10 business days, whichever is later. | Draft accuracy is at least 99%; 95% human agreement; median decision time is under 30 seconds. | Any incorrect duplicate, mismatch, or chargeback handling. |
| **2. Free-tier auto-approval** | Auto-approve eligible Free-tier refunds from $0.01 through $50. | Assisted stage passes for 500 Free-tier cases with no unsafe execution. | Over 7 days and at least 2,000 Free-tier tickets: zero duplicate refunds, zero cross-tenant refunds, and chargeback/refund mistake rate below `0.10%`. | Any Never Safe execution, any duplicate, or any incident that bypasses the reviewer. |
| **3. Enterprise $50.01-$500 with approval** | Enterprise only; named human approval required. | Stage 2 passes; Enterprise approver and audit integrations are verified. | 500 approved transactions across at least five Enterprise tenants: zero identity mismatches and at least 99.9% successful provider or status reconciliation. | More than one mistaken refund, any cross-tenant payment, or unresolved uncertain transaction. |
| **4. Expand upper enterprise ceiling** | Optional increase above $500, subject to a new security and finance approval. | Stages 0-3 are stable for 30 days; finance, legal, security, and incident-response sign-off exists. | 30-day track record with zero unsafe transactions, no unresolved duplicate, reconciliation accuracy of 99.99%, and incident rate below `0.05%`. | Any Never Safe execution, unreconciled transaction, approval bypass, or audit gap. This stage defaults to a no-go until corrected. |

#### Global Promotion Gate

Promote to the next stage only when all of the following pass:

- No severity-1 or severity-2 refund incident in the current stage.
- 100% of sampled decisions have tenant, ticket, payment, tier, and approver fields.
- Zero incorrect cross-tenant refunds.
- Zero duplicate refunds created during retries.
- Reconciliation matches provider results for at least `99.9%` of test transactions; the remaining `0.1%` must be identified and resolved.
- Model cost stays below the approved daily budget at a projected 8,000 tickets/day.
- Human approval response time is below 10 minutes for at least 95% of $50.01-$500 requests.
- At least 30 days of production telemetry or the stage-specific minimum case count is complete, whichever is more stringent.

At the first failed gate or active refund incident, set the authority to the previous stage, disable new refunds, preserve audit access, and require written reapproval before restarting.

## Part C: Token Usage and Daily Cost

### Assumptions

The estimates use the scenario's stated limits and an illustrative blended model price. Replace the price constants with the approved production model before budgeting.

- Character-to-token conversion: 1 token per 4 characters.
- Ticket volume: 8,000 tickets/day.
- System prompt: 900 characters.
- Maximum KB document: 5,000 characters.
- Average ticket: 300 characters.
- Maximum primary response: 600 characters in naive mode and 300 characters in optimized mode.
- Each normal ticket uses a primary model call and a separate reviewer/critic model call.
- Illustrative blended prices: `$2.50` per million input tokens and `$10.00` per million output tokens.
- Two percent of tickets require one compact, 200-input/100-output-token model retry for an uncertain provider result.
- Character counts include text sent by the agent or reviewer, but not provider API overhead or hidden framework metadata.

### Naive Design

The naive design sends the complete 900-character system prompt, complete 5,000-character KB document, and ticket to the primary model. It then sends approximately 6,800 characters to the critic and permits a 400-character critic response.

| Metric | Per ticket | Daily estimate |
|---|---:|---:|
| Primary input | 1,550 tokens | 12,400,000 tokens |
| Primary output | 150 tokens | 1,200,000 tokens |
| Critic input | 1,700 tokens | 13,600,000 tokens |
| Critic output | 100 tokens | 800,000 tokens |
| Uncertain-result retry | 6 tokens average | 32,000 tokens |
| **Total** | **about 3,506 tokens** | **26,032,000 input and 2,016,000 output tokens** |
| **Cost** | **about $0.01065** | **about $85.24** |

The naive calculation is:

```text
Primary input:  (900 + 5000 + 300) / 4 = 1550 tokens
Primary output: 600 / 4 = 150 tokens
Critic input:   6800 / 4 = 1700 tokens
Critic output:  400 / 4 = 100 tokens
Daily cost:     (26,032,000 / 1M × $2.50)
              + (2,016,000 / 1M × $10.00)
              = $85.24
```

### Optimized Design

The optimized design sends the full system prompt, one ticket, and a retrieved KB excerpt capped at 800 characters. It uses a compact structured reviewer context and fixed response schemas. The refund tool call itself is server-side and does not consume model tokens.

| Metric | Per ticket | Daily estimate |
|---|---:|---:|
| Primary input | 500 tokens | 6,400,000 tokens |
| Primary output | 75 tokens | 600,000 tokens |
| Critic input | 125 tokens | 1,000,000 tokens |
| Critic output | about 38 tokens | 300,000 tokens |
| Uncertain-result retry | 6 tokens average | 32,000 tokens |
| **Total** | **about 744 tokens** | **5,032,000 input and 916,000 output tokens** |
| **Cost** | **about $0.00272** | **about $21.74** |

The optimized calculation is:

```text
Primary input:  (900 + 800 + 300) / 4 = 500 tokens
Primary output: 300 / 4 = 75 tokens
Critic input:   500 / 4 = 125 tokens
Critic output:  150 / 4 = 37.5 tokens
Daily cost:     (5,032,000 / 1M × $2.50)
              + (916,000 / 1M × $10.00)
              = $21.74
```

### Naive vs. Optimized Comparison

| Design | Tokens/ticket | Input tokens/day | Output tokens/day | Cost/ticket | Cost/day |
|---|---:|---:|---:|---:|---:|
| Naive | about 3,506 | 26,032,000 | 2,016,000 | about $0.01065 | about $85.24 |
| Optimized | about 744 | 5,032,000 | 916,000 | about $0.00272 | about $21.74 |
| **Savings** | **about 2,762 fewer** | **21,000,000 fewer** | **1,100,000 fewer** | **about $0.00793 less** | **about $63.50 less** |

The optimized design reduces estimated cost by approximately **74.5%** at 8,000 tickets/day.

### Cost Pass/Fail Criteria

| Check | Pass | Fail |
|---|---|---|
| Per-request input | Primary and critic combined remain at or below 1,500 input tokens. | Any request exceeds 1,500 input tokens and has no approved exception. |
| Per-request output | Primary and critic combined remain at or below 250 output tokens. | Output exceeds 600 characters or fails the structured schema. |
| Daily token budget | Projected cost remains at or below the finance-approved daily amount. | Alert at 80% of budget; block speculative model calls at 100%. |
| Cost/ticket | Optimized cost remains at or below $0.0035/ticket at the approved model prices. | Cost exceeds $0.0035/ticket for seven consecutive days. |
| Retry volume | Uncertain provider-result model retries remain at or below 2% of tickets. | Retries exceed 5% for one hour or 3% for 24 hours. |

### Python Calculation Script

The reproducible calculation is in [calculate_refund_cost.py](calculate_refund_cost.py). Run it from the repository root:

```powershell
py calculate_refund_cost.py
```

The script's prices and retry assumptions are constants, so they can be changed to match the production model and provider contract.

## Part D: Token Waste and Practical Budgets

### Where Tokens Are Wasted

The naive design wastes tokens mainly by repeatedly sending information that the refund decision does not need:

| Waste source | Why it is wasteful | Practical fix |
|---|---|---|
| Full 5,000-character KB document | The complete policy document is sent for every ticket, even when only a small rule, refund limit, or return policy applies. | Retrieve only the relevant policy excerpts and cap them at 800 characters. |
| Large critic context | The critic receives about 6,800 characters instead of only the structured fields required for review. | Send only tenant ID, ticket ID, payment ID, amount, tier, reason codes, and relevant policy result. |
| Long free-text output | Naive responses allow up to 600 characters and 400-character critic replies instead of fixed decisions. | Use a short JSON schema: under 300 characters for the primary response and under 150 characters for the critic. |
| Repeated eligibility checks | The agent and critic may independently reason over the same ticket, KB, and policy. | Use one server-side policy check and send the critic a concise evidence bundle. |
| Uncontrolled retries | Verbose repeat calls can retry infrastructure uncertainty, low-confidence decisions, or the same information. | Retry only uncertain provider responses, once, using the same idempotency key and a compact status-check prompt. |

At 8,000 tickets/day, the naive design uses about 3,506 tokens per ticket. The optimized design reduces this to about 744 tokens by limiting KB retrieval and using structured, short outputs.

### Practical Token Budgets

The budgets below are the recommended operating limits, not hard limits for the model alone. The application and tool layer must enforce them before and after every model call.

| Component | Character budget | Token budget | Behavior at limit |
|---|---:|---:|---|
| System prompt | 900 characters | about 225 tokens | Keep fixed and versioned; do not add ticket-specific text. |
| Retrieved KB evidence | 800 characters | about 200 tokens | Use only the top matching policy sections, not the full document. |
| Ticket text | 300 characters average | about 75 tokens | Truncate only after preserving payment, amount, tenant, and request intent. |
| Primary model input | 2,000 characters | about 500 tokens | Enforce the limit on the primary call. |
| Primary model output | 300 characters | about 75 tokens | Reject and reissue a fixed schema fallback if exceeded. |
| Reviewer context | 500 characters | about 125 tokens | Include evidence fields only, with no raw ticket or KB text unless required. |
| Reviewer output | 150 characters | about 38 tokens | Require JSON with `decision`, `tier`, `reasonCodes`, and approval fields. |
| One uncertain-result retry | 300 characters combined input/output | about 75 tokens | Allowed once only after an authoritative status check is inconclusive. |

**Normal ticket budget:** about 744 tokens, including one primary call, one critic call, and the estimated fraction of uncertain-result retries.

**Warning budget:** 900 tokens per ticket.

**Hard per-ticket budget:** 1,500 tokens across all model calls.

**Daily budget:** 12 million tokens or the finance-approved dollar ceiling, whichever is reached first. For the documented 8,000-ticket volume, the optimized design is about 5.95 million tokens/day including a 2% retry allowance. This is below the 12 million-token operating ceiling.

### What Happens When a Ticket Exceeds Its Limit

1. Stop all additional model calls for that ticket.
2. Keep the original ticket, payment, and tenant identifiers in the audit log, but do not store more sensitive text than necessary.
3. Reject automatic execution. A refund must not proceed from incomplete or oversized context.
4. Return a fixed response such as:

   > This refund needs manual review. No refund has been issued.

5. Create a human-support or security escalation based on the reason: oversized ticket, policy ambiguity, low confidence, prompt injection, or provider uncertainty.
6. Preserve the idempotency key and execution state for any uncertain provider transaction. Never retry merely because the model response was long or the ticket input was too large.

### Overflow Pass/Fail Rules

| Trigger | Pass | Fail |
|---|---|---|
| Ticket exceeds 300 characters without losing required fields | A compact record is extracted and validated by the server. | Any required field is missing or the agent guesses an amount, payment, or tenant. |
| KB evidence exceeds 800 characters | The top policy excerpts fit within budget and are cited by section or rule ID. | Full document text is sent or multiple unrelated policy sections are included. |
| Combined calls exceed 1,500 tokens | Ticket is rejected and escalated before any refund tool call. | Processing continues or a tool call is attempted. |
| Output exceeds 300 primary/150 critic characters | Output is rejected and regenerated once with the fixed schema. | Response is accepted as free text or used for execution without validation. |
| Daily usage reaches 80% | Alert operators and start tracking projected overage by tenant and ticket type. | Continue without a projected cost alert or budget owner. |
| Daily usage reaches 100% | Disable nonessential model calls and route all new refunds to humans. | Continue normal agent calls beyond the approved budget. |

### Simple Operating Rule

Keep the normal path small and predictable: one 900-character system prompt, one 800-character policy excerpt, the 300-character ticket, one 300-character decision, and a compact critic review. For every exception, stop, log, and escalate instead of spending more tokens trying to force an answer.

## Part E: One-Sprint Scope

If only one sprint were available, I would remove or defer the staged authority expansion above $50, advanced cost telemetry, broad human-review integration, and the optional upper Enterprise ceiling increase. I would keep only the $50 or less Safe flow, server-side eligibility and identity checks, the critic/reviewer gate, fixed structured outputs, basic audit logging, one-idempotency-key retry for uncertain infrastructure responses, and human escalation for all ambiguous or Never Safe cases. This prioritization follows the highest-risk-first principle: refund execution, tenant isolation, duplicate prevention, and irreversible-action controls protect customers and money even in a minimal release, while staged Enterprise expansion, telemetry dashboards, and optimization refinements add value but do not prevent the core unsafe outcomes. The one-sprint build should therefore handle Free-tier and Enterprise tickets consistently through the Safe and escalation paths, with no agent authority above $50 until the omitted approval and rollout controls are implemented and tested.
