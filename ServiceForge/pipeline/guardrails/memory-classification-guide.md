# Memory Classification and Handling Guide

## Overview

ServiceForge uses a three-tier memory classification system based on cognitive science principles:
**Semantic**, **Episodic**, and **Procedural** memory. Each type serves a distinct purpose and has
specific creation, storage, and retrieval rules.

## Memory Types

### 1. Semantic Memory

**Definition:** Stable facts, business rules, domain knowledge, and conceptual relationships that
remain true across contexts.

**Characteristics:**
- **Timeless** — Not tied to specific events or implementations
- **Declarative** — States what is true
- **Reusable** — Applies across multiple features and contexts
- **Stable** — Changes infrequently

**Examples:**
- Business rules: "All-or-nothing reservation: either all requested parts are reserved or none are"
- Domain constraints: "Technicians require a 45-minute travel buffer between jobs"
- System invariants: "Stock quantities must never become negative"
- Architectural principles: "Use constructor injection only; no field injection"
- Data relationships: "Each reservation links to exactly one job and one or more parts"

**When to Create:**
- Approved ADR records a business rule or architectural decision
- Requirements document establishes a domain constraint
- Design review identifies a system invariant
- Implementation reveals a conceptual relationship that applies broadly

**Storage Location:**
- Primary: `pipeline/decisions/feature-N-decisions.md` (ADRs)
- Secondary: `pipeline/rules/*.md` (project-wide rules)
- Memory store: Concise summary with source link

**Retrieval Priority:** **HIGHEST** — Always retrieve applicable semantic memory first

**Token Budget:** Up to 150 tokens per stage (30% of 500-token budget)

---

### 2. Episodic Memory

**Definition:** Specific events, experiences, and outcomes from the project's history, including
verified defect causes, test results, and review findings.

**Characteristics:**
- **Time-bound** — Tied to specific events or implementations
- **Contextual** — Includes when, where, and how something happened
- **Experiential** — Records what was learned from doing
- **Verifiable** — Confirmed through testing or implementation

**Examples:**
- Durable lessons: "Idempotency key enforcement failed when keys were compared as objects instead
  of strings; use `.equals()` for string comparison"
- Verified defect causes: "Duplicate reservations occurred because stock check and reservation
  commit were not synchronized; fixed with `synchronized` block"
- Test outcomes: "Concurrent reservation tests passed after adding synchronization; verified with
  100 parallel requests"
- Review findings (recurring): "Missing input validation found in 3 consecutive reviews; add
  validation checklist to developer workflow"
- Implementation experiences: "Angular component tests required `HttpClientTestingModule` import;
  add to test setup template"

**When to Create:**
- Debug cycle identifies and verifies a defect cause
- Test verification confirms a specific behavior or fix
- Review finding recurs across multiple reviews or features
- Implementation discovers a reusable lesson through resolution

**Storage Location:**
- Primary: Feature-specific reports (validation-report.md, implementation-review.md)
- Memory store: Concise lesson with source link and verification method

**Retrieval Priority:** **MEDIUM** — Retrieve when context matches (similar feature, similar issue)

**Token Budget:** Up to 200 tokens per stage (40% of 500-token budget)

---

### 3. Procedural Memory

**Definition:** How-to knowledge, verified procedures, workflows, and step-by-step guidance for
accomplishing specific tasks.

**Characteristics:**
- **Action-oriented** — Describes how to do something
- **Sequential** — Often has ordered steps
- **Verified** — Confirmed to work through successful execution
- **Reusable** — Can be applied in similar situations

**Examples:**
- Implementation procedures: "To add a new reservation endpoint: (1) define DTO, (2) add service
  method with validation, (3) add controller endpoint, (4) write integration test, (5) update API
  documentation"
- Testing procedures: "To verify idempotency: (1) submit request with key K, (2) record response
  R1, (3) submit identical request with same key K, (4) verify response R2 matches R1, (5) verify
  no duplicate side effects"
- Debugging procedures: "To investigate reservation failures: (1) check logs for exception stack
  trace, (2) verify stock quantities in mock store, (3) check idempotency key cache, (4) review
  synchronization boundaries"
- Review procedures: "To review reservation logic: (1) verify all-or-nothing semantics, (2) check
  stock consistency, (3) validate idempotency enforcement, (4) confirm error handling"
- Handoff procedures: "After implementation: (1) update feature artifact list, (2) commit changes,
  (3) hand off to Tester with validation-report.md location"

**When to Create:**
- Successful implementation establishes a reusable pattern
- Verified testing procedure proves effective
- Debugging approach successfully resolves an issue
- Review checklist item becomes a standard procedure

**Storage Location:**
- Primary: Agent definitions (for agent-specific procedures)
- Secondary: Skills (for cross-agent procedures)
- Memory store: Concise procedure with source link and verification status

**Retrieval Priority:** **MEDIUM** — Retrieve when task type matches procedure domain

**Token Budget:** Up to 150 tokens per stage (30% of 500-token budget)

---

## Memory Metadata Schema

Every memory entry must include:

```json
{
  "id": "unique-identifier",
  "namespace": "repo:branch:env",
  "type": "semantic | episodic | procedural",
  "status": "confirmed | proposed | superseded",
  "retain": true | false,
  "text": "The memory content (concise summary)",
  "provenance": {
    "source": "file path(s) or canonical location",
    "capturedAt": "ISO 8601 timestamp",
    "method": "how this was verified or established",
    "verifiedBy": "agent or human who verified (optional)"
  },
  "applicability": {
    "features": ["feature-N", "feature-M"],
    "stages": ["developer", "tester", "review"],
    "contexts": ["reservation", "validation", "concurrency"]
  },
  "relationships": {
    "supersedes": ["memory-id-1"],
    "relatedTo": ["memory-id-2", "memory-id-3"]
  }
}
```

---

## Creation Rules by Memory Type

### Semantic Memory Creation

**Trigger Events:**
- ADR approved and recorded in `pipeline/decisions/`
- Project-wide rule added to `pipeline/rules/`
- Business requirement established in specification
- Architectural principle documented

**Creation Checklist:**
- [ ] Fact is timeless and context-independent
- [ ] Fact is approved and recorded in canonical location
- [ ] Fact applies to multiple features or contexts
- [ ] Source file path is documented
- [ ] Status is `confirmed` (never `proposed` for semantic memory)

**Agent Responsibility:**
- **Architect Agent** — Creates semantic memory for ADR decisions
- **BA Agent** — Creates semantic memory for business rules
- **Review Agent** — Identifies recurring patterns that become semantic memory

### Episodic Memory Creation

**Trigger Events:**
- Debug cycle verifies a defect cause and fix
- Test verification confirms specific behavior
- Review finding recurs across reviews
- Implementation resolves an issue with verified outcome

**Creation Checklist:**
- [ ] Event is specific and time-bound
- [ ] Outcome is verified (not assumed)
- [ ] Lesson is durable (not transient)
- [ ] Context is documented (when, where, how)
- [ ] Verification method is recorded

**Agent Responsibility:**
- **Debug Agent** — Creates episodic memory for verified defect causes
- **Tester Agent** — Creates episodic memory for test outcomes
- **Review Agent** — Creates episodic memory for recurring findings
- **Developer Agent** — Creates episodic memory for implementation lessons

### Procedural Memory Creation

**Trigger Events:**
- Successful implementation establishes reusable pattern
- Verified testing procedure proves effective
- Debugging approach successfully resolves issue
- Review checklist becomes standard procedure

**Creation Checklist:**
- [ ] Procedure has clear steps
- [ ] Procedure has been successfully executed
- [ ] Procedure is reusable in similar contexts
- [ ] Success criteria are defined
- [ ] Verification status is documented

**Agent Responsibility:**
- **Developer Agent** — Creates procedural memory for implementation patterns
- **Tester Agent** — Creates procedural memory for testing procedures
- **Debug Agent** — Creates procedural memory for debugging approaches
- **Review Agent** — Creates procedural memory for review checklists

---

## Retrieval Rules by Memory Type

### Semantic Memory Retrieval

**When to Retrieve:**
- **Always** at task start for applicable domain
- Before design decisions
- Before implementation of business logic
- Before review of requirements or architecture

**Retrieval Query:**
- Domain keywords (e.g., "reservation", "stock", "idempotency")
- Business rule keywords (e.g., "all-or-nothing", "buffer", "constraint")
- Architectural keywords (e.g., "injection", "validation", "synchronization")

**Filtering:**
- Status: `confirmed` only
- Applicability: Matches current feature domain
- Namespace: Current repo:branch:env

**Ranking:**
- Relevance to current task (keyword match)
- Recency of last verification against source

### Episodic Memory Retrieval

**When to Retrieve:**
- Before debugging similar issues
- Before implementing similar features
- Before reviewing similar implementations
- When test failures match known patterns

**Retrieval Query:**
- Issue keywords (e.g., "duplicate", "concurrency", "validation failure")
- Feature keywords (e.g., "reservation", "parts", "stock")
- Context keywords (e.g., "synchronized", "idempotency", "error handling")

**Filtering:**
- Status: `confirmed` only
- Applicability: Matches current context
- Verification method: Documented

**Ranking:**
- Relevance to current issue
- Similarity of context
- Recency of event

### Procedural Memory Retrieval

**When to Retrieve:**
- Before starting implementation
- Before writing tests
- Before debugging
- Before conducting review

**Retrieval Query:**
- Task type keywords (e.g., "implement endpoint", "test idempotency", "debug failure")
- Domain keywords (e.g., "reservation", "validation", "synchronization")
- Agent role keywords (e.g., "developer", "tester", "debug")

**Filtering:**
- Status: `confirmed` only
- Applicability: Matches current stage and task type
- Verification: Successfully executed

**Ranking:**
- Relevance to current task type
- Success rate (if tracked)
- Recency of last successful use

---

## Token Budget Allocation

**Total per task:** 500 tokens maximum

**Allocation by type:**
- **Semantic:** 150 tokens (30%) — Highest priority, always retrieve first
- **Episodic:** 200 tokens (40%) — Context-dependent, retrieve when relevant
- **Procedural:** 150 tokens (30%) — Task-dependent, retrieve when applicable

**Per-record limits:**
- **Semantic:** 50 tokens per record (max 3 records)
- **Episodic:** 75 tokens per record (max 3 records)
- **Procedural:** 50 tokens per record (max 3 records)

**Enforcement:**
- Retrieve semantic memory first, up to budget
- Retrieve episodic memory second, within remaining budget
- Retrieve procedural memory last, within remaining budget
- Stop when budget exhausted, even if fewer than 3 records per type

---

## Lifecycle Management

### Status Transitions

```
proposed → confirmed → superseded
   ↓           ↓
discarded   archived
```

**proposed** — Initial state for episodic/procedural memory before verification  
**confirmed** — Verified and approved; ready for retrieval  
**superseded** — Replaced by newer memory; excluded from retrieval  
**archived** — Removed from active store; kept for historical reference  
**discarded** — Rejected at creation; never stored

### Archival Rules

**Semantic Memory:**
- Archive when decision is superseded by new ADR
- Archive when business rule changes
- Archive when architectural principle is replaced
- **Never** archive based on age alone

**Episodic Memory:**
- Archive at feature close if not reusable
- Archive when context no longer applies
- Archive when superseded by better lesson
- Keep if lesson applies to future work

**Procedural Memory:**
- Archive when procedure is superseded by better approach
- Archive when procedure no longer applies
- Archive when success rate drops below threshold
- Keep if procedure remains effective

---

## Integration with Workflow

### Memory Agent Responsibilities

1. **Validate** memory type classification
2. **Enforce** creation rules and checklists
3. **Maintain** metadata and relationships
4. **Retrieve** memory by type and priority
5. **Archive** superseded or stale memory
6. **Report** gaps and inconsistencies

### Workflow Agent Responsibilities

**All Agents:**
- Request memory retrieval at task start
- Verify retrieved memory against canonical sources
- Create memory only for eligible events
- Label memory type correctly
- Provide complete provenance

**Specific Agents:**
- **BA/Architect** → Semantic memory (business rules, decisions)
- **Developer** → Procedural memory (implementation patterns)
- **Tester** → Episodic memory (test outcomes), Procedural memory (test procedures)
- **Debug** → Episodic memory (defect causes), Procedural memory (debug approaches)
- **Review** → Episodic memory (recurring findings), Procedural memory (review checklists)

---

## Examples by Type

### Semantic Memory Example

```json
{
  "id": "reservation-all-or-nothing-rule",
  "namespace": "serviceforge:main:dev",
  "type": "semantic",
  "status": "confirmed",
  "retain": true,
  "text": "Reservation business rule: All-or-nothing semantics. Either all requested parts are reserved or none are. Partial reservations are not allowed. If any part has insufficient stock, the entire reservation fails and no stock is decremented.",
  "provenance": {
    "source": "pipeline/decisions/feature-2-architecture-adr.md",
    "capturedAt": "2026-12-08T10:30:00+05:30",
    "method": "ADR approval",
    "verifiedBy": "Architect Agent"
  },
  "applicability": {
    "features": ["feature-2-parts-reservation"],
    "stages": ["developer", "tester", "review"],
    "contexts": ["reservation", "stock", "validation"]
  }
}
```

### Episodic Memory Example

```json
{
  "id": "idempotency-key-comparison-fix",
  "namespace": "serviceforge:feature-2:dev",
  "type": "episodic",
  "status": "confirmed",
  "retain": true,
  "text": "Defect cause: Duplicate reservations occurred when idempotency keys were compared using == instead of .equals(). Fix: Changed to .equals() for string comparison. Verified: 100 concurrent requests with same key resulted in single reservation. Lesson: Always use .equals() for string comparison in Java, never ==.",
  "provenance": {
    "source": "backend/src/main/java/com/serviceforge/service/ReservationService.java; pipeline/feature2/validation-report.md",
    "capturedAt": "2026-12-08T14:20:00+05:30",
    "method": "Debug cycle verification with concurrent tests",
    "verifiedBy": "Debug Agent, Tester Agent"
  },
  "applicability": {
    "features": ["feature-2-parts-reservation"],
    "stages": ["developer", "debug", "tester"],
    "contexts": ["idempotency", "concurrency", "string-comparison"]
  }
}
```

### Procedural Memory Example

```json
{
  "id": "reservation-endpoint-implementation-procedure",
  "namespace": "serviceforge:main:dev",
  "type": "procedural",
  "status": "confirmed",
  "retain": true,
  "text": "Procedure to add reservation endpoint: (1) Define request/response DTOs with validation annotations, (2) Add service method with business logic and synchronization, (3) Add controller endpoint returning ResponseEntity<T>, (4) Write integration test covering success and error cases, (5) Update validation report with test results. Verified successful for Feature 2 reservation endpoint.",
  "provenance": {
    "source": "backend/src/main/java/com/serviceforge/controller/ReservationController.java; .github/skills/build-code-skill/SKILL.md",
    "capturedAt": "2026-12-08T16:45:00+05:30",
    "method": "Successful implementation and test verification",
    "verifiedBy": "Developer Agent, Tester Agent"
  },
  "applicability": {
    "features": ["feature-2-parts-reservation", "future-endpoints"],
    "stages": ["developer", "tester"],
    "contexts": ["endpoint", "REST", "validation"]
  }
}
```

---

## Summary

✅ **Three memory types** with distinct purposes and characteristics  
✅ **Clear creation rules** for each type with checklists  
✅ **Prioritized retrieval** with type-specific queries and ranking  
✅ **Token budget allocation** (30% semantic, 40% episodic, 30% procedural)  
✅ **Lifecycle management** with status transitions and archival rules  
✅ **Workflow integration** with agent-specific responsibilities  
✅ **Complete metadata schema** with provenance and applicability  
✅ **Concrete examples** for each memory type

**Next Steps:**
1. Update `memory-agent.md` with type-specific responsibilities
2. Update `orchestration.md` with memory type guidance
3. Update memory pipeline code to support type-based retrieval
4. Add memory type examples to feature decision logs
