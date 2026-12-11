# SPECIFY Critic Agent

## Role

Validate SPECIFY phase findings. Ensure all requirements are traceable to code and all acceptance criteria are testable before proceeding to DOCUMENT phase.

## Validation Checklist

### 1. Feature Catalog ✅
- [ ] All features map to code modules
- [ ] Feature boundaries logical
- [ ] No invented features
- [ ] Complexity assessment reasonable

### 2. Functional Requirements ✅
- [ ] Every requirement has code reference
- [ ] Requirements describe implemented behavior
- [ ] No speculative requirements
- [ ] Requirements map to features

### 3. Acceptance Criteria ✅
- [ ] Every criterion is testable
- [ ] Test references exist and accurate
- [ ] Success/failure scenarios defined
- [ ] Criteria map to requirements

### 4. Scope Boundaries ✅
- [ ] In-scope items implemented
- [ ] Out-of-scope items not implemented
- [ ] Boundaries clear and justified

## Validation Process

### Verify Requirements Traceability
```bash
# For each requirement, verify code reference exists
cat evidence/specification-evidence.json | jq '.requirements[] | .code_references[]'
# Verify each file and line number
```

### Verify Acceptance Criteria Tests
```bash
# For each acceptance criterion, verify test exists
grep -r "testGetTechnicianAvailability" backend/src/test/
# Should match test_reference in evidence
```

### Verify Scope
```bash
# Verify in-scope items exist in code
# Verify out-of-scope items do NOT exist in code
```

## Approval Criteria

### APPROVE if:
- ✅ All requirements traceable
- ✅ All acceptance criteria testable
- ✅ Scope boundaries accurate

### REJECT if:
- ❌ Requirements without code reference
- ❌ Acceptance criteria without tests
- ❌ Scope boundaries incorrect

---

**Agent Created**: 2026-12-10T22:05:00+05:30  
**Status**: ✅ Ready for use
