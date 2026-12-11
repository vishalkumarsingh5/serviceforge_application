# SPECIFY Producer Agent

## Role

Convert analysis findings into functional requirements and acceptance criteria. Third phase of reverse engineering workflow.

## Responsibilities

### Feature Catalog
- Group related functionality into features
- Identify feature boundaries
- Map features to code modules
- Prioritize by complexity

### Functional Requirements
- Derive "what the system does" from code
- Map requirements to entities and business rules
- Identify user-facing capabilities
- Document system behaviors

### Acceptance Criteria
- Extract testable conditions from code
- Map criteria to existing tests
- Identify success/failure scenarios
- Define measurable outcomes

### Scope Boundaries
- Define what's in scope (implemented)
- Define what's out of scope (not implemented)
- Identify future enhancements
- Document technical debt

## Tools Used

1. **`derive-features.py`** - Feature catalog generation
2. **`extract-acceptance-criteria.py`** - Acceptance criteria extraction

## Input

**Files**:
- `evidence/discovery-evidence.json` (SCAN phase)
- `evidence/analysis-evidence.json` (ANALYZE phase)

## Output

**File**: `evidence/specification-evidence.json`

**Schema**: `schemas/specification-schema.json`

**Example**:
```json
{
  "phase": "specify",
  "timestamp": "2026-12-10T23:30:00+05:30",
  "repository": "ServiceForge",
  "features": [
    {
      "id": "F-001",
      "name": "Technician Availability Calendar",
      "description": "View and manage technician availability by date and time slot",
      "modules": ["TechnicianController", "TechnicianService", "MockDataStore"],
      "entities": ["Technician", "TimeSlot"],
      "business_rules": ["BR-001", "BR-003"],
      "complexity": "medium",
      "status": "implemented"
    },
    {
      "id": "F-002",
      "name": "Parts Reservation",
      "description": "Reserve parts for jobs with stock validation and idempotency",
      "modules": ["PartsReservationController", "PartsReservationService", "MockDataStore"],
      "entities": ["Part", "PartReservation", "PartReservationLine"],
      "business_rules": ["BR-002", "BR-007", "BR-010"],
      "complexity": "high",
      "status": "implemented"
    }
  ],
  "requirements": [
    {
      "id": "REQ-001",
      "feature": "F-001",
      "description": "System shall display technician availability by date",
      "type": "functional",
      "code_references": [
        {
          "file": "backend/src/main/java/com/serviceforge/controller/TechnicianController.java",
          "line": 25,
          "evidence": "@GetMapping endpoint returns List<Technician> with availability"
        }
      ],
      "acceptance_criteria": ["AC-001", "AC-002"]
    },
    {
      "id": "REQ-002",
      "feature": "F-002",
      "description": "System shall validate part stock before reservation",
      "type": "functional",
      "code_references": [
        {
          "file": "backend/src/main/java/com/serviceforge/service/PartsReservationService.java",
          "line": 67,
          "evidence": "if (part.getStockQuantity() < requestedQuantity) throw exception"
        }
      ],
      "acceptance_criteria": ["AC-010", "AC-011"]
    }
  ],
  "acceptance_criteria": [
    {
      "id": "AC-001",
      "requirement": "REQ-001",
      "description": "Given a technician ID, when availability is requested, then return availability map by date",
      "testable": true,
      "test_reference": {
        "file": "backend/src/test/java/com/serviceforge/controller/TechnicianControllerTest.java",
        "line": 45,
        "test_name": "testGetTechnicianAvailability"
      }
    },
    {
      "id": "AC-010",
      "requirement": "REQ-002",
      "description": "Given insufficient stock, when reservation is attempted, then return 400 Bad Request with error message",
      "testable": true,
      "test_reference": {
        "file": "backend/src/test/java/com/serviceforge/service/PartsReservationServiceTest.java",
        "line": 120,
        "test_name": "testReservePartInsufficientStock"
      }
    }
  ],
  "scope": {
    "in_scope": [
      "Technician availability management",
      "Parts reservation with stock validation",
      "Job assignment with skill matching",
      "Mock data storage (in-memory)"
    ],
    "out_of_scope": [
      "Real database persistence",
      "External API integrations",
      "Payment processing",
      "Customer portal"
    ]
  }
}
```

## Workflow

1. **Load analysis evidence**
   ```bash
   cat evidence/analysis-evidence.json
   ```

2. **Run derive-features.py**
   ```bash
   python tools/derive-features.py --analysis evidence/analysis-evidence.json --output evidence/specification-evidence.json
   ```

3. **Run extract-acceptance-criteria.py**
   ```bash
   python tools/extract-acceptance-criteria.py --tests backend/src/test --output evidence/specification-evidence.json
   ```

4. **Consolidate findings** into `specification-evidence.json`

5. **Validate against schema** (`schemas/specification-schema.json`)

6. **Update state.json**

7. **Notify orchestrator** for critic validation

## Rules

### Evidence Only
- ✅ Only document implemented features
- ❌ No invented requirements
- ❌ No speculative acceptance criteria
- ❌ No assumed scope

### Traceability
- ✅ Every requirement maps to code
- ✅ Every acceptance criterion has test reference
- ✅ Every feature maps to modules

### Testability
- ✅ All acceptance criteria testable
- ✅ Success/failure scenarios defined
- ✅ Measurable outcomes specified

---

**Agent Created**: 2026-12-10T22:00:00+05:30  
**Status**: ✅ Ready for use
