# Architecture ADR: Feature 2 Parts Reservation

## Context

Feature 2 reserves parts for scheduled jobs using the in-memory `MockDataStore`. Reservations must
not partially update stock or be applied twice for duplicate requests.

## Decision

Perform job/part validation, quantity aggregation, stock checks, reservation creation, and stock
decrement as one synchronized operation. Validate all items before mutation. Use a unique request
key so retries return the existing reservation instead of reserving twice. Release is out of scope;
future releases must restore stock and mark the reservation released atomically.

Reservation submissions must include an `Idempotency-Key`. A retry using the same key for the same
job and aggregated part quantities returns the original reservation without mutating stock again.
Reusing a key for a different job or aggregated request returns `409 Conflict` and does not mutate
stock. The key-to-reservation association is held in memory and resets on restart. Critic validation
is not part of Feature 2.

## Reason

One protected check-and-update prevents overselling and partial failures; idempotency prevents
duplicate reservations while retaining the existing architecture.

## Impact

Reservations are all-or-nothing and tied to scheduled jobs; duplicate requests cannot decrement
stock twice. Idempotency-key reuse with a different request is rejected without mutation. In-memory
stock and idempotency associations reset on restart. Feature 1's 45-minute travel-buffer policy
remains unchanged.
