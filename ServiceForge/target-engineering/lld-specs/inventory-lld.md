# Low-Level Design — Inventory Module

**Module:** `com.serviceforge.inventory`  
**Features:** F-002 (Parts Inventory & Reservation), Reservation Cancellation, Restocking

---

## 1. Class Diagram

```
inventory/
├── model/
│   ├── Part.java                     (existing — add min_stock_level, unit_cost, category)
│   ├── PartReservation.java          (existing — add status field, created_at)
│   ├── PartReservationLine.java      (existing — relocated)
│   └── ReservationStatus.java        (new — COMMITTED, CANCELLED)
├── repository/
│   ├── PartRepository.java           (interface — new)
│   └── ReservationRepository.java    (interface — new)
├── service/
│   └── PartsReservationService.java  (existing — inject repos, add cancel/restock)
├── controller/
│   └── PartsReservationController.java (existing — add DELETE, GET reservations, PUT restock)
└── dto/
    ├── PartReservationRequest.java    (existing — relocated)
    ├── PartReservationItemRequest.java (existing — relocated)
    └── RestockRequest.java            (new — { quantity: int })
```

---

## 2. PartRepository Interface

```java
public interface PartRepository {
    List<Part> findAll();
    Optional<Part> findById(Long id);
    Part update(Part part);  // for stock changes
}
```

---

## 3. ReservationRepository Interface

```java
public interface ReservationRepository {
    PartReservation commitReservation(
        Long jobId,
        Map<Long, Integer> quantitiesByPart,
        String idempotencyKey
    );
    Optional<PartReservation> findById(Long id);
    Optional<PartReservation> findByIdempotencyKey(String key);
    List<PartReservation> findByJobId(Long jobId);
    PartReservation cancelReservation(Long reservationId);
}
```

**Critical:** `commitReservation()` retains synchronized semantics:
1. Check idempotency key not already committed (BR-016).
2. Re-verify stock for each part (BR-018 — TOCTOU).
3. Deduct stock atomically.
4. Create PartReservation with status = COMMITTED.
5. Store by ID and idempotency key.

---

## 4. Reservation Cancellation Logic

**Method:** `PartsReservationService.cancelReservation(Long jobId, Long reservationId)`

**Steps:**
1. Find reservation by ID → 404 if not found.
2. Verify reservation belongs to jobId → 400 if mismatch.
3. If status == CANCELLED → return reservation (idempotent, 200).
4. If status == COMMITTED:
   a. For each PartReservationLine, call `Part.restoreStock(quantity)`.
   b. Set reservation status to CANCELLED.
   c. Persist changes.
5. Return updated reservation.

**Thread safety:** `cancelReservation()` in MockDataStore is synchronized (same pattern as `commitReservation()`).

---

## 5. Part.restoreStock() Method

```java
public void restoreStock(int quantity) {
    if (quantity <= 0) {
        throw new IllegalArgumentException("Restore quantity must be positive: " + quantity);
    }
    this.availableQuantity += quantity;
}
```

Inverse of existing `deductStock()`. No upper bound check needed (stock can exceed initial seed).

---

## 6. Business Rules Preserved

| Rule | Preservation Method |
|------|-------------------|
| BR-004 (idempotency key required) | Unchanged — service layer validates |
| BR-005 (key replay / conflict) | Unchanged — repo.findByIdempotencyKey() |
| BR-006 (job must be SCHEDULED) | Unchanged — service validates job status |
| BR-007 (job must have technician) | Unchanged — service validates |
| BR-008–013 (request validation) | Unchanged — service validates items |
| BR-014 (sufficient stock) | Unchanged — service pre-validates |
| BR-015 (stock deduction) | Part.deductStock() unchanged |
| BR-016 (concurrent key protection) | commitReservation() synchronized |
| BR-017 (part existence at commit) | commitReservation() re-checks |
| BR-018 (TOCTOU stock check) | commitReservation() re-validates |
| BR-022 (only COMMITTED can cancel) | New — cancelReservation() checks status |
