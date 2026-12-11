# Reverse Engineering Orchestration — ServiceForge

## Overview

**Purpose**: Recover architecture, requirements, and business rules from existing ServiceForge codebase using evidence-based discovery.

**Approach**: 4-phase discovery workflow with producer-critic agent pairs and deterministic analysis tools.

---

## Folder Structure

```
reverse-engineering/
├── README.md                       # This file
├── orchestration.md                # Workflow orchestration
├── state.json                      # Current workflow state
├── agents/                         # Agent definitions
│   ├── discovery-orchestrator.md
│   ├── scan-producer.md
│   ├── scan-critic.md
│   ├── analyze-producer.md
│   ├── analyze-critic.md
│   ├── specify-producer.md
│   ├── specify-critic.md
│   ├── document-producer.md
│   └── document-critic.md
├── tools/                          # Deterministic analysis scripts
│   ├── scan-codebase.py
│   ├── detect-stack.py
│   ├── extract-entities.py
│   ├── trace-business-rules.py
│   ├── map-dependencies.py
│   └── generate-c4.py
├── evidence/                       # Phase outputs (JSON)
│   ├── discovery-evidence.json
│   ├── analysis-evidence.json
│   ├── specification-evidence.json
│   └── documentation-evidence.json
├── schemas/                        # JSON schemas for validation
│   ├── discovery-schema.json
│   ├── analysis-schema.json
│   ├── specification-schema.json
│   └── documentation-schema.json
└── baseline/                       # Final outputs
    ├── architecture.json
    ├── requirements.json
    ├── c4-diagrams/
    └── regression-baseline.json
```

---

## Quick Start

### 1. Initialize Reverse Engineering

```bash
# Start the orchestrator
@discovery-orchestrator Initialize reverse engineering for ServiceForge
```

### 2. Run Discovery Phases

The orchestrator will automatically run all 4 phases:
- **Phase 1: SCAN** - Inventory what exists
- **Phase 2: ANALYZE** - Understand how it works
- **Phase 3: SPECIFY** - Convert to requirements
- **Phase 4: DOCUMENT** - Produce documentation

### 3. Review Baseline

```bash
# Check final output
cat reverse-engineering/baseline/architecture.json
cat reverse-engineering/baseline/requirements.json
```

---

## Architecture

### Discovery Orchestrator

**Role**: Central coordinator for reverse engineering workflow

**File**: [`agents/discovery-orchestrator.md`](agents/discovery-orchestrator.md)

**Responsibilities**:
- Activate phase-specific agents in sequence
- Track progress in `state.json`
- Enforce phase gates (no skip, no backtrack)
- Validate evidence before phase transition
- Escalate to human for critical findings

---

### Agent Pattern: Producer → Critic

Each phase uses a **producer-critic pair**:

```
Producer Agent → Generates findings from evidence
                ↓
Critic Agent → Validates findings against code
                ↓
Orchestrator → Approves phase completion
```

**Producer Agents**:
- Run deterministic tools
- Extract evidence from code
- Generate phase-specific findings
- Document evidence trail

**Critic Agents**:
- Validate every finding against source code
- Challenge assumptions
- Identify missing evidence
- Approve or reject phase completion

---

## 4 Discovery Phases

### Phase 1: SCAN
**Purpose**: Inventory what exists

**Producer**: [`scan-producer.md`](agents/scan-producer.md)  
**Critic**: [`scan-critic.md`](agents/scan-critic.md)  
**Tools**: `scan-codebase.py`, `detect-stack.py`, `map-dependencies.py`

**Output**: [`evidence/discovery-evidence.json`](evidence/)

---

### Phase 2: ANALYZE
**Purpose**: Understand how the system works

**Producer**: [`analyze-producer.md`](agents/analyze-producer.md)  
**Critic**: [`analyze-critic.md`](agents/analyze-critic.md)  
**Tools**: `extract-entities.py`, `trace-business-rules.py`

**Output**: [`evidence/analysis-evidence.json`](evidence/)

---

### Phase 3: SPECIFY
**Purpose**: Convert findings into requirements

**Producer**: [`specify-producer.md`](agents/specify-producer.md)  
**Critic**: [`specify-critic.md`](agents/specify-critic.md)  
**Tools**: `derive-features.py`, `extract-acceptance-criteria.py`

**Output**: [`evidence/specification-evidence.json`](evidence/)

---

### Phase 4: DOCUMENT
**Purpose**: Produce maintainable documentation

**Producer**: [`document-producer.md`](agents/document-producer.md)  
**Critic**: [`document-critic.md`](agents/document-critic.md)  
**Tools**: `generate-c4.py`, `extract-architecture.py`

**Output**: [`evidence/documentation-evidence.json`](evidence/)

---

## Deterministic Tools

All tools are in [`tools/`](tools/) directory.

### Core Tools

1. **`scan-codebase.py`** - Inventory source files and structure
2. **`detect-stack.py`** - Detect technology stack from dependencies
3. **`extract-entities.py`** - Extract domain entities from code
4. **`trace-business-rules.py`** - Extract business rules from services
5. **`map-dependencies.py`** - Map internal and external dependencies
6. **`generate-c4.py`** - Generate C4 diagrams from code structure

See [`tools/README.md`](tools/README.md) for usage details.

---

## Evidence-Based Approach

### Principle: Structured Data > Prose

**Instead of large documents**, we produce **structured JSON evidence**:

```json
{
  "phase": "scan",
  "timestamp": "2026-12-10T21:30:00+05:30",
  "findings": [
    {
      "type": "source_file",
      "path": "backend/src/main/java/com/serviceforge/model/Technician.java",
      "loc": 45,
      "evidence": "file_exists"
    }
  ]
}
```

**Benefits**:
- ✅ Machine-readable
- ✅ Queryable
- ✅ Traceable to code
- ✅ No prose bloat

---

## State Tracking

**File**: [`state.json`](state.json)

Tracks current phase, status, findings, and approvals.

**Schema**:
```json
{
  "current_phase": "scan|analyze|specify|document",
  "status": "in_progress|validation|approved|blocked",
  "phases": {
    "scan": { "status": "completed", "findings_count": 127 },
    "analyze": { "status": "in_progress", "findings_count": 0 }
  }
}
```

---

## Rules

### Evidence Requirements
1. ✅ **Use evidence before assumptions** - Every finding traces to code
2. ✅ **No invented functionality** - Only document what exists
3. ✅ **No invented APIs** - Only discovered endpoints
4. ✅ **No invented business rules** - Only extracted rules
5. ✅ **Traceability** - Every finding has file + line reference

### Validation Requirements
1. ✅ **Critic validates every finding** - No rubber-stamp approvals
2. ✅ **Challenge assumptions** - If evidence is weak, reject
3. ✅ **Require code references** - No findings without source location
4. ✅ **Approve only when complete** - Partial work does not pass gate

---

## Human Approval Gates

**Trigger human approval for**:
1. **Scope changes** - Discovered functionality outside expected scope
2. **Major architecture conclusions** - Significant patterns or anti-patterns
3. **Critical security findings** - Secrets, vulnerabilities, exposed endpoints
4. **Final baseline approval** - Complete reverse engineering output

---

## Next Steps

1. ✅ **Folder structure created** - `reverse-engineering/` with subdirectories
2. ⏳ **Create agent definitions** - 9 agents (1 orchestrator + 8 producer-critic pairs)
3. ⏳ **Implement tools** - 6 Python scripts for deterministic analysis
4. ⏳ **Define schemas** - JSON schemas for each phase
5. ⏳ **Test on ServiceForge** - Reverse engineer Feature 1 as proof-of-concept

---

**Created**: 2026-12-10T21:25:00+05:30  
**Status**: ✅ Folder structure ready  
**Next**: Create Discovery Orchestrator agent
