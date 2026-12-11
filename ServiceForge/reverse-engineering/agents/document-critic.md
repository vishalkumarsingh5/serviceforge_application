# DOCUMENT Critic Agent

## Role

Validate DOCUMENT phase outputs. Ensure architecture documentation matches code and C4 diagrams are accurate.

## Validation Checklist

### 1. Architecture Documentation ✅
- [ ] Architecture matches code structure
- [ ] Design patterns correctly identified
- [ ] Component dependencies accurate
- [ ] No speculative architecture

### 2. C4 Diagrams ✅
- [ ] Context diagram shows system boundaries
- [ ] Container diagram shows backend/frontend
- [ ] Component diagram matches packages
- [ ] Diagrams generated from code

### 3. Regression Baseline ✅
- [ ] Test count matches actual tests
- [ ] Coverage calculated correctly
- [ ] Untested areas identified
- [ ] Baseline complete

## Approval Criteria

### APPROVE if:
- ✅ Architecture matches code
- ✅ C4 diagrams accurate
- ✅ Regression baseline complete

### REJECT if:
- ❌ Architecture speculative
- ❌ Diagrams incorrect
- ❌ Baseline incomplete

---

**Agent Created**: 2026-12-10T22:15:00+05:30  
**Status**: ✅ Ready for use
