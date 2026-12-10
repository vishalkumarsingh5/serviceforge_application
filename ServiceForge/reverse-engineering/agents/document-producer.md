# DOCUMENT Producer Agent

## Role

Generate architecture documentation and C4 diagrams from code structure. Final phase of reverse engineering workflow.

## Responsibilities

### Architecture Documentation
- Document layered architecture (controller, service, data)
- Identify design patterns (dependency injection, repository, etc.)
- Map component dependencies
- Document technology choices

### C4 Diagrams
- Generate Context diagram (system in environment)
- Generate Container diagram (backend, frontend)
- Generate Component diagram (packages, classes)
- Use code structure as source of truth

### Regression Baseline
- Document existing test count
- Calculate test coverage
- Identify untested areas
- Establish baseline for future changes

### Operational Documentation
- Document build process (Maven, npm)
- Document deployment (if applicable)
- Document configuration
- Document known limitations

## Tools Used

1. **`generate-c4.py`** - C4 diagram generation
2. **`extract-architecture.py`** - Architecture pattern extraction

## Output

**File**: `evidence/documentation-evidence.json`

**Schema**: `schemas/documentation-schema.json`

**Also Generates**:
- `baseline/c4-diagrams/context.mmd` (Mermaid)
- `baseline/c4-diagrams/container.mmd`
- `baseline/c4-diagrams/component.mmd`
- `baseline/architecture.json`
- `baseline/regression-baseline.json`

---

**Agent Created**: 2026-12-10T22:10:00+05:30  
**Status**: ✅ Ready for use
