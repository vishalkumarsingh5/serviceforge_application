# Behavioral Test Scenarios — Identity Module

**Traces to:** feature-stories.md (S-201, S-202, S-203)

---

## Authentication Tests (S-201)

| ID | Scenario | Expected | Traces To |
|----|----------|----------|-----------|
| BT-A-001 | Login with valid credentials | 200, JWT + refresh token returned | S-201 AC-1 |
| BT-A-002 | Login with invalid password | 401, "Invalid credentials" | S-201 AC-4 |
| BT-A-003 | Login with non-existent username | 401, "Invalid credentials" | S-201 AC-4 |
| BT-A-004 | Refresh with valid refresh token | 200, new JWT returned | S-201 AC-2 |
| BT-A-005 | Refresh with expired refresh token | 401 | S-201 AC-4 |
| BT-A-006 | Access protected endpoint without token | 401 | S-201 AC-3 |
| BT-A-007 | Access protected endpoint with expired token | 401 | S-201 AC-4 |
| BT-A-008 | Access protected endpoint with malformed token | 401 | S-201 AC-4 |
| BT-A-009 | Access /api/v1/auth/login without token (public) | 200 (with valid body) | S-201 AC-3 |
| BT-A-010 | Seed users exist for each role | MockDataStore contains alice, bob, dispatcher1, admin | S-201 AC-5 |

---

## Authorization / RBAC Tests (S-202)

| ID | Scenario | Expected | Traces To |
|----|----------|----------|-----------|
| BT-A-011 | TECHNICIAN reads own technician record | 200 | S-202 AC-1 |
| BT-A-012 | TECHNICIAN reads another technician's record | 403 | S-202 AC-1 |
| BT-A-013 | TECHNICIAN reads own jobs | 200 | S-202 AC-1 |
| BT-A-014 | TECHNICIAN tries to book a job | 403 | S-202 AC-1 |
| BT-A-015 | TECHNICIAN reads parts catalog | 200 | S-202 AC-1 |
| BT-A-016 | TECHNICIAN tries to reserve parts | 403 | S-202 AC-1 |
| BT-A-017 | DISPATCHER reads all technicians | 200 | S-202 AC-2 |
| BT-A-018 | DISPATCHER books a job | 201 | S-202 AC-2 |
| BT-A-019 | DISPATCHER reserves parts | 201 | S-202 AC-2 |
| BT-A-020 | DISPATCHER tries to restock parts | 403 | S-202 AC-2 |
| BT-A-021 | ADMIN restocks parts | 200 | S-202 AC-3 |
| BT-A-022 | ADMIN reads user profile | 200 | S-202 AC-3 |
| BT-A-023 | Insufficient role returns 403 (not 401) | 403 Forbidden | S-202 AC-4 |

---

## Frontend Auth Flow Tests (S-203)

| ID | Scenario | Expected | Traces To |
|----|----------|----------|-----------|
| BT-A-024 | Unauthenticated user is redirected to /login | Navigation to /login | S-203 AC-4 |
| BT-A-025 | Successful login navigates to dashboard | Redirect to / or /dashboard | S-203 AC-2 |
| BT-A-026 | AuthInterceptor adds Bearer header to all API calls | Authorization header present | S-203 AC-3 |
| BT-A-027 | 401 response triggers redirect to /login | Navigation to /login | S-203 AC-5 |
| BT-A-028 | Login page renders form with username/password fields | Form elements present | S-203 AC-1 |

---

## Compliance Tests

| ID | Scenario | Rule | Expected |
|----|----------|------|----------|
| CT-A-001 | JWT uses HS256 with 256-bit key | Security best practice | Algorithm = HS256 |
| CT-A-002 | JWT expiry is 1 hour | Security best practice | exp claim = now + 3600s |
| CT-A-003 | Refresh token expiry is 24 hours | Security best practice | exp claim = now + 86400s |
| CT-A-004 | Passwords stored as BCrypt hashes | Security best practice | No plaintext in MockDataStore |
