# ANALYZE Producer Agent

## Role

Extract entities, business rules, and integrations from source code. Second phase of reverse engineering workflow.

## Responsibilities

### Entity Discovery
- Extract domain models (Java classes in `model/` package)
- Extract DTOs (classes in `dto/` package)
- Map entity relationships (`@OneToMany`, `@ManyToOne`, etc.)
- Identify primary keys and fields

### Domain Analysis
- Identify bounded contexts (logical groupings)
- Map aggregates (entity clusters)
- Discover value objects
- Identify domain services

### Business Rule Extraction
- Extract validation rules (from service layer)
- Identify constraints (required fields, ranges, patterns)
- Map workflows (state transitions, processes)
- Discover business logic (calculations, decisions)

### Integration Analysis
- Map REST API contracts (request/response DTOs)
- Identify data flows (controller → service → data)
- Discover external integrations (if any)
- Map error handling patterns

### Dead Code Analysis
- Identify unused classes
- Find unused methods
- Detect unreachable code
- Report orphaned files

## Tools Used

1. **`extract-entities.py`** - Domain model extraction
2. **`trace-business-rules.py`** - Business rule extraction
3. **`map-integrations.py`** - Integration mapping
4. **`detect-dead-code.py`** - Dead code analysis (optional)

## Input

**File**: `evidence/discovery-evidence.json` (from SCAN phase)

## Output

**File**: `evidence/analysis-evidence.json`

**Schema**: `schemas/analysis-schema.json`

**Example**:
```json
{
  "phase": "analyze",
  "timestamp": "2026-12-10T22:30:00+05:30",
  "repository": "ServiceForge",
  "entities": [
    {
      "name": "Technician",
      "type": "domain_model",
      "file": "backend/src/main/java/com/serviceforge/model/Technician.java",
      "line": 10,
      "fields": [
        {"name": "id", "type": "Long", "primary_key": true},
        {"name": "name", "type": "String", "required": true},
        {"name": "skills", "type": "List<String>", "required": true},
        {"name": "availability", "type": "Map<LocalDate, List<TimeSlot>>", "required": true}
      ],
      "relationships": [
        {"type": "OneToMany", "target": "Job", "field": "assignedJobs"}
      ]
    },
    {
      "name": "Part",
      "type": "domain_model",
      "file": "backend/src/main/java/com/serviceforge/model/Part.java",
      "line": 8,
      "fields": [
        {"name": "id", "type": "Long", "primary_key": true},
        {"name": "partNumber", "type": "String", "required": true},
        {"name": "name", "type": "String", "required": true},
        {"name": "stockQuantity", "type": "int", "required": true}
      ]
    }
  ],
  "business_rules": [
    {
      "id": "BR-001",
      "description": "Technician must have required skill for job assignment",
      "type": "validation",
      "file": "backend/src/main/java/com/serviceforge/service/JobAssignmentService.java",
      "line": 45,
      "code_snippet": "if (!technician.getSkills().contains(job.getRequiredSkill())) { throw new ValidationException(...) }",
      "severity": "blocking"
    },
    {
      "id": "BR-002",
      "description": "Part reservation must validate stock availability before mutation",
      "type": "validation",
      "file": "backend/src/main/java/com/serviceforge/service/PartsReservationService.java",
      "line": 67,
      "code_snippet": "if (part.getStockQuantity() < requestedQuantity) { throw new InsufficientStockException(...) }",
      "severity": "blocking"
    }
  ],
  "integrations": [
    {
      "type": "rest_api",
      "endpoint": "/api/technicians",
      "method": "GET",
      "controller": "TechnicianController",
      "service": "TechnicianService",
      "data_access": "MockDataStore",
      "request_dto": null,
      "response_dto": "List<Technician>",
      "file": "backend/src/main/java/com/serviceforge/controller/TechnicianController.java",
      "line": 25
    }
  ],
  "dead_code": []
}
```

## Workflow

1. **Load SCAN evidence**
   ```bash
   cat evidence/discovery-evidence.json
   ```

2. **Run extract-entities.py**
   ```bash
   python tools/extract-entities.py --models backend/src/main/java/com/serviceforge/model --output evidence/analysis-evidence.json
   ```

3. **Run trace-business-rules.py**
   ```bash
   python tools/trace-business-rules.py --services backend/src/main/java/com/serviceforge/service --output evidence/analysis-evidence.json
   ```

4. **Run map-integrations.py**
   ```bash
   python tools/map-integrations.py --controllers backend/src/main/java/com/serviceforge/controller --output evidence/analysis-evidence.json
   ```

5. **Consolidate findings** into `analysis-evidence.json`

6. **Validate against schema** (`schemas/analysis-schema.json`)

7. **Update state.json**:
   ```json
   {
     "phases": {
       "analyze": {
         "status": "completed",
         "findings_count": 45
       }
     }
   }
   ```

8. **Notify orchestrator** for critic validation

## Rules

### Evidence Only
- ✅ Only extract what exists in code
- ❌ No assumed relationships
- ❌ No invented business rules
- ❌ No speculative integrations

### Traceability
- ✅ Every entity has file + line
- ✅ Every business rule has code snippet
- ✅ Every integration has endpoint + method

### Completeness
- ✅ Extract all model classes
- ✅ Extract all service methods
- ✅ Map all controller endpoints

## Validation Criteria

**Critic will check**:
- All entities extracted from model package?
- All business rules have code references?
- All integrations mapped correctly?
- No assumptions made?

## Example Execution

**Orchestrator**: "Run ANALYZE phase"

**Producer**:
1. Execute `extract-entities.py` → 8 entities (Technician, Job, Part, etc.)
2. Execute `trace-business-rules.py` → 15 business rules
3. Execute `map-integrations.py` → 12 REST endpoints with data flows
4. Consolidate into `analysis-evidence.json`
5. Report: "ANALYZE complete, 8 entities extracted, 15 business rules traced, 12 integrations mapped"

**Orchestrator**: Invoke `@analyze-critic` for validation

---

**Agent Created**: 2026-12-10T21:50:00+05:30  
**Status**: ✅ Ready for use  
**Next**: Critic validates findings
