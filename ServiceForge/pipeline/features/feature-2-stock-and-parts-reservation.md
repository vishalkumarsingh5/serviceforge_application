# Feature 2 — Check Stock and Reserve Parts for a Scheduled Job

| Field | Value |
|---|---|
| **Status** | Candidate-built / in progress |
| **One-line intent** | Check available part stock and reserve requested quantities for an existing scheduled job. |
| **Depends on** | Feature 1 decision: **standard travel buffer per job is 45 minutes**; use Feature 1's scheduled-job records as the reservation target without changing the travel-buffer policy. |
| **In scope** | Maintain a parts catalog with available quantities using the application's existing mock/in-memory data approach; retrieve the available quantity for each catalog part and retrieve an individual catalog part by part ID; accept one or more part-and-quantity requests for an existing scheduled job; require positive whole-number quantities and a scheduled job with a valid, existing `technicianId`; check availability for all requested parts and reserve the complete request atomically only when every part is available; associate the reservation with the job and reduce the available quantity by the reserved amount. Assume a failed request creates no reservation and changes no stock, and repeated lines for the same part are summed before availability is checked. Require an `Idempotency-Key`: the same key and logical request (job plus aggregated part quantities) returns the existing reservation without a second stock change; a key reused for a different logical request is rejected with a conflict. |
| **Out of scope** | Critic validation or external critic integration; consuming reserved parts when work is performed; releasing reservations or restoring stock when a job is canceled; low-stock alerts, purchasing, supplier workflows, or stock replenishment; persistent database storage or inventory beyond the mock/in-memory catalog. |
| **Definition of Done** | A caller can retrieve available quantities for the complete catalog and can retrieve an individual catalog part by part ID with its current available quantity; a caller can reserve positive quantities of one or more parts for an existing scheduled job that has a valid, existing `technicianId`; a successful reservation is associated with that job and decreases each part's available quantity by the reserved total; a missing job, a job that is not scheduled, a job whose `technicianId` is missing or does not identify an existing technician, an unknown part or unknown individual part ID, or a non-positive/non-whole quantity is rejected without changing stock; if any requested part has insufficient stock, the entire request is rejected, no reservation is recorded, and no part quantity changes; multiple lines for the same part are aggregated when checking stock and recording the reservation; stock reserved for one job is unavailable to later reservations; repeating a logical request with the same idempotency key returns its original reservation without another stock change, while reusing the key for a different logical request returns a conflict without mutation; the 45-minute travel-buffer policy remains unchanged. |

## Artifacts this feature touches

Backend files implemented:
- `backend/src/main/java/com/serviceforge/data/MockDataStore.java`
- Backend models: `backend/src/main/java/com/serviceforge/model/Part.java`,
  `PartReservation.java`, and `PartReservationLine.java`.
- Backend request DTOs: `backend/src/main/java/com/serviceforge/dto/PartReservationRequest.java`
  and `PartReservationItemRequest.java`.
- Backend service and controller:
  `backend/src/main/java/com/serviceforge/service/PartsReservationService.java` and
  `backend/src/main/java/com/serviceforge/controller/PartsReservationController.java`.
- Incremental individual-part lookup changes:
  `backend/src/main/java/com/serviceforge/data/MockDataStore.java`,
  `backend/src/main/java/com/serviceforge/service/PartsReservationService.java`, and
  `backend/src/main/java/com/serviceforge/controller/PartsReservationController.java`.

Frontend files implemented:
- `frontend/src/app/app.module.ts` and `frontend/src/app/app.component.html`.
- Angular models: `frontend/src/app/models/part.model.ts` and
  `part-reservation.model.ts`.
- Angular service: `frontend/src/app/services/parts-reservation.service.ts`.
- Angular component:
  `frontend/src/app/parts-reservation/parts-reservation.component.ts`,
  `parts-reservation.component.html`, and `parts-reservation.component.css`.

Tester-stage backend tests pending:
- `backend/src/test/java/com/serviceforge/service/PartsReservationServiceTest.java` and
  `backend/src/test/java/com/serviceforge/controller/PartsReservationControllerTest.java`.

## Human Review Notes
Existing scheduled jobs are required.
Quantities must be positive whole numbers.
Reservations are all-or-nothing when stock is insufficient.
Failed requests do not modify stock.
Verified the existing 45-minute travel buffer decision remains unchanged.
