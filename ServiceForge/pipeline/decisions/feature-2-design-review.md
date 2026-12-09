# Feature 2 Design Review

## Scenario Review

- **Competing requests for last part:** one succeeds; stock never becomes negative.
- **No stock:** no reservation; show an unavailable message.
- **Duplicate submission:** the same idempotency key and logical request returns the original
  reservation; reusing the key for a different logical request is rejected with `409 Conflict`.
- **Release twice:** restore stock only once; release is outside Feature 2 scope.
- **Critic validation:** out of scope; no critic call or critic-dependent reservation behavior is
  introduced.

## Finding 1 — Atomicity and rule enforcement

- Synchronize validation, stock check, reservation creation, and stock decrement to prevent
  overselling and partial updates.
- Enforce business rules in the backend, not only in the UI.

## Finding 2 — Critic and release scope

- Critic validation is explicitly out of scope for Feature 2.
- Release is out of scope; future release must restore stock atomically and only once.

## Improvement

- Callers must supply an `Idempotency-Key`. A same-key retry for the same job and aggregated part
  quantities returns the original reservation; a same-key request with different content returns
  `409 Conflict` without mutation.
- Verify concurrent last-unit requests, no-stock atomicity, same-key replay, and changed-payload
  key reuse. Critic-failure testing does not apply.

## Readiness

**Ready for implementation** — critic validation is out of scope and the idempotency-key contract
is defined above.

## Focused Addendum — Individual Part Lookup and Technician Assignment

**Readiness: Ready** for the approved individual-part lookup and technician-assignment
interpretation.

- The requirements and specification now include both catalog-wide retrieval and retrieval by
  part ID. The selected `GET /api/parts/{id}` contract is consistent with the existing API:
  return `200` with the part's current available quantity, or `404` using the existing `ApiError`
  shape for an unknown ID.
- A scheduled job with a non-null `technicianId` identifying an existing technician satisfies
  the booked-slot requirement. This is a bounded eligibility check; it does not create or assign
  a technician.
- **Risk:** `MockDataStore.findPart` returns a live `Part`. The lookup must preserve defensive-copy
  and read-only behavior so callers cannot mutate stored inventory, while returning the current
  quantity.

**Recommendation:** Implement the endpoint using the established response/error conventions and
protect the store's live object from external mutation. Keep metrics deferred and out of scope.
