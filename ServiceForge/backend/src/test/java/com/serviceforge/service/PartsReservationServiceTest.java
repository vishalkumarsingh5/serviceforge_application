package com.serviceforge.service;

import com.serviceforge.data.MockDataStore;
import com.serviceforge.dto.PartReservationItemRequest;
import com.serviceforge.dto.PartReservationRequest;
import com.serviceforge.model.Job;
import com.serviceforge.model.JobStatus;
import com.serviceforge.model.PartReservation;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PartsReservationServiceTest {

    private MockDataStore dataStore;
    private PartsReservationService service;
    private TechnicianAvailabilityService technicianAvailabilityService;

    @BeforeEach
    void setUp() {
        dataStore = new MockDataStore();
        dataStore.seed();
        service = new PartsReservationService(dataStore);
        technicianAvailabilityService = new TechnicianAvailabilityService(dataStore);
    }

    @Test
    void retrievesCatalogWithCurrentQuantities() {
        assertEquals(3, service.getParts().size());
        assertEquals(20, findStock(101L));
        assertEquals(8, findStock(102L));
        assertEquals(12, findStock(103L));
    }

    @Test
    void findPartReturnsDefensiveCopiesThatCannotMutateStock() {
        service.findPart(101L).orElseThrow().decreaseAvailableQuantity(1);
        dataStore.findPart(101L).orElseThrow().decreaseAvailableQuantity(1);

        assertEquals(20, findStock(101L));
        assertEquals(20, service.findPart(101L).orElseThrow().getAvailableQuantity());
    }

    @Test
    void reservesOnePartAndAssociatesItWithTheScheduledJob() {
        PartReservation reservation = service.reserveParts(
                1L, "one-part", request(item(101L, 3)));

        assertEquals(1L, reservation.getJobId());
        assertEquals(1, reservation.getItems().size());
        assertEquals(3, reservation.getItems().get(0).getQuantity());
        assertEquals(17, findStock(101L));
    }

    @Test
    void reservesMultiplePartsAtomicallyAndDecrementsEveryLine() {
        PartReservation reservation = service.reserveParts(
                1L, "multi-part", request(item(101L, 4), item(102L, 2)));

        assertEquals(2, reservation.getItems().size());
        assertEquals(16, findStock(101L));
        assertEquals(6, findStock(102L));
    }

    @Test
    void reservesExactAvailableQuantityLeavingZeroStock() {
        service.reserveParts(1L, "exact", request(item(102L, 8)));
        assertEquals(0, findStock(102L));
    }

    @Test
    void rejectsUnknownJobWithoutMutation() {
        Map<Long, Integer> before = snapshotStock();
        assertThrows(NoSuchElementException.class,
                () -> service.reserveParts(999L, "unknown-job", request(item(101L, 1))));
        assertEquals(before, snapshotStock());
        assertNoReservation("unknown-job");
    }

    @Test
    void rejectsJobWithoutTechnicianWithoutMutation() {
        Job job = dataStore.save(new Job(dataStore.nextJobId(), null, "Unassigned",
                LocalDateTime.now().plusDays(1), LocalDateTime.now().plusDays(1).plusHours(1),
                JobStatus.SCHEDULED));
        Map<Long, Integer> before = snapshotStock();

        assertThrows(IllegalStateException.class,
                () -> service.reserveParts(job.getId(), "no-technician", request(item(101L, 1))));
        assertEquals(before, snapshotStock());
        assertNoReservation("no-technician");
    }

    @Test
    void rejectsScheduledJobWithUnknownTechnicianWithoutMutation() {
        Job job = dataStore.save(new Job(dataStore.nextJobId(), 999L, "Unknown technician",
                LocalDateTime.now().plusDays(1), LocalDateTime.now().plusDays(1).plusHours(1),
                JobStatus.SCHEDULED));
        Map<Long, Integer> before = snapshotStock();

        assertThrows(IllegalStateException.class,
                () -> service.reserveParts(job.getId(), "unknown-technician", request(item(101L, 1))));
        assertEquals(before, snapshotStock());
        assertNoReservation("unknown-technician");
    }

    @Test
    void rejectsNonScheduledJobWithoutMutation() {
        Job job = dataStore.save(new Job(dataStore.nextJobId(), 1L, "Completed",
                LocalDateTime.now().plusDays(1), LocalDateTime.now().plusDays(1).plusHours(1),
                JobStatus.COMPLETED));
        Map<Long, Integer> before = snapshotStock();

        assertThrows(IllegalStateException.class,
                () -> service.reserveParts(job.getId(), "completed", request(item(101L, 1))));
        assertEquals(before, snapshotStock());
        assertNoReservation("completed");
    }

    @Test
    void rejectsUnknownPartWithoutMutation() {
        Map<Long, Integer> before = snapshotStock();
        assertThrows(NoSuchElementException.class,
                () -> service.reserveParts(1L, "unknown-part", request(item(999L, 1))));
        assertEquals(before, snapshotStock());
        assertNoReservation("unknown-part");
    }

    @Test
    void rejectsZeroNegativeFractionalAndMissingQuantitiesWithoutMutation() {
        Map<Long, Integer> before = snapshotStock();

        assertThrows(IllegalArgumentException.class,
                () -> service.reserveParts(1L, "zero", request(item(101L, 0))));
        assertThrows(IllegalArgumentException.class,
                () -> service.reserveParts(1L, "negative", request(item(101L, -1))));
        assertThrows(IllegalArgumentException.class,
                () -> service.reserveParts(1L, "fractional", request(item(101L, 1.5))));

        PartReservationItemRequest missing = new PartReservationItemRequest();
        missing.setPartId(101L);
        assertThrows(IllegalArgumentException.class,
                () -> service.reserveParts(1L, "missing", request(missing)));
        assertNoReservation("zero");
        assertNoReservation("negative");
        assertNoReservation("fractional");
        assertNoReservation("missing");

        PartReservationItemRequest missingPartId = new PartReservationItemRequest();
        missingPartId.setQuantity(BigDecimal.ONE);
        assertThrows(IllegalArgumentException.class,
                () -> service.reserveParts(1L, "missing-part-id", request(missingPartId)));
        assertNoReservation("missing-part-id");
        assertEquals(before, snapshotStock());
    }

    @Test
    void rejectsEmptyAndNullRequestsWithoutMutation() {
        Map<Long, Integer> before = snapshotStock();
        assertThrows(IllegalArgumentException.class,
                () -> service.reserveParts(1L, "empty-list", new PartReservationRequest()));
        assertThrows(IllegalArgumentException.class,
                () -> service.reserveParts(1L, "null-request", null));
        assertNoReservation("empty-list");
        assertNoReservation("null-request");
        assertEquals(before, snapshotStock());
    }

    @Test
    void rejectsInsufficientStockAndMultiPartUnavailabilityAtomically() {
        Map<Long, Integer> before = snapshotStock();

        assertThrows(IllegalStateException.class,
                () -> service.reserveParts(1L, "insufficient", request(item(101L, 21))));
        assertThrows(IllegalStateException.class,
                () -> service.reserveParts(1L, "multi-unavailable",
                        request(item(101L, 2), item(102L, 9))));
        assertEquals(before, snapshotStock());
        assertTrue(dataStore.findReservationByIdempotencyKey("insufficient").isEmpty());
        assertTrue(dataStore.findReservationByIdempotencyKey("multi-unavailable").isEmpty());

        assertThrows(NoSuchElementException.class,
                () -> service.reserveParts(1L, "multi-unknown-part",
                        request(item(101L, 1), item(999L, 1))));
        assertEquals(before, snapshotStock());
        assertNoReservation("multi-unknown-part");
    }

    @Test
    void aggregatesDuplicatePartsAndRejectsDuplicateExceedingStock() {
        PartReservation reservation = service.reserveParts(
                1L, "duplicates", request(item(102L, 3), item(102L, 2)));

        assertEquals(1, reservation.getItems().size());
        assertEquals(5, reservation.getItems().get(0).getQuantity());
        assertEquals(3, findStock(102L));

        Map<Long, Integer> before = snapshotStock();
        assertThrows(IllegalStateException.class,
                () -> service.reserveParts(2L, "duplicates-too-many",
                        request(item(102L, 2), item(102L, 2))));
        assertEquals(before, snapshotStock());
        assertNoReservation("duplicates-too-many");
    }

    @Test
    void laterReservationCannotExceedRemainingStock() {
        service.reserveParts(1L, "first-job", request(item(101L, 18)));

        assertThrows(IllegalStateException.class,
                () -> service.reserveParts(2L, "later-job", request(item(101L, 3))));
        assertEquals(2, findStock(101L));
        assertNoReservation("later-job");
    }

    @Test
    void laterReservationCanUseStockAtOrBelowRemainingQuantity() {
        service.reserveParts(1L, "first-job", request(item(101L, 15)));
        PartReservation later = service.reserveParts(
                2L, "later-job", request(item(101L, 5)));

        assertEquals(2L, later.getJobId());
        assertEquals(0, findStock(101L));
    }

    @Test
    void idempotencyReplayReturnsOriginalReservationAndChangedPayloadConflicts() {
        PartReservation first = service.reserveParts(
                1L, "stable-key", request(item(101L, 3)));
        PartReservation replay = service.reserveParts(
                1L, "stable-key", request(item(101L, 1), item(101L, 2)));

        assertEquals(first.getId(), replay.getId());
        assertEquals(17, findStock(101L));

        assertThrows(IllegalStateException.class,
                () -> service.reserveParts(1L, "stable-key", request(item(101L, 4))));
        assertThrows(IllegalStateException.class,
                () -> service.reserveParts(2L, "stable-key", request(item(101L, 3))));
        assertEquals(17, findStock(101L));
        assertEquals(first.getId(),
                dataStore.findReservationByIdempotencyKey("stable-key").orElseThrow().getId());
    }

    @Test
    void concurrentRequestsForLastStockAllowOnlyOneSuccess() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        List<Future<PartReservation>> futures = new ArrayList<>();

        for (int i = 0; i < 2; i++) {
            long jobId = i == 0 ? 1L : 2L;
            futures.add(pool.submit(() -> {
                ready.countDown();
                ready.await();
                return service.reserveParts(jobId, "last-" + jobId, request(item(102L, 8)));
            }));
        }

        int successes = 0;
        int rejections = 0;
        for (Future<PartReservation> future : futures) {
            try {
                future.get();
                successes++;
            } catch (java.util.concurrent.ExecutionException e) {
                assertTrue(e.getCause() instanceof IllegalStateException);
                assertTrue(e.getCause().getMessage().contains("Insufficient stock"));
                rejections++;
            }
        }
        pool.shutdown();

        assertEquals(1, successes);
        assertEquals(1, rejections);
        assertEquals(0, findStock(102L));
    }

    @Test
    void reservationPreservesScheduledJobsAndTravelBufferConstant() {
        Job beforeJob1 = dataStore.findJob(1L).orElseThrow();
        Job beforeJob2 = dataStore.findJob(2L).orElseThrow();
        LocalDateTime job1Start = beforeJob1.getStartTime();
        LocalDateTime job1End = beforeJob1.getEndTime();
        LocalDateTime job2Start = beforeJob2.getStartTime();
        LocalDateTime job2End = beforeJob2.getEndTime();

        service.reserveParts(1L, "preserve-job", request(item(101L, 1)));

        assertEquals(job1Start, dataStore.findJob(1L).orElseThrow().getStartTime());
        assertEquals(job1End, dataStore.findJob(1L).orElseThrow().getEndTime());
        assertEquals(job2Start, dataStore.findJob(2L).orElseThrow().getStartTime());
        assertEquals(job2End, dataStore.findJob(2L).orElseThrow().getEndTime());
        assertEquals(45, TechnicianAvailabilityService.TRAVEL_BUFFER_MINUTES);
    }

    private PartReservationItemRequest item(long partId, double quantity) {
        return item(partId, BigDecimal.valueOf(quantity));
    }

    private PartReservationItemRequest item(long partId, int quantity) {
        return item(partId, BigDecimal.valueOf(quantity));
    }

    private PartReservationItemRequest item(long partId, BigDecimal quantity) {
        PartReservationItemRequest item = new PartReservationItemRequest();
        item.setPartId(partId);
        item.setQuantity(quantity);
        return item;
    }

    private PartReservationRequest request(PartReservationItemRequest... items) {
        PartReservationRequest request = new PartReservationRequest();
        request.setItems(List.of(items));
        return request;
    }

    private int findStock(long partId) {
        return dataStore.findPart(partId).orElseThrow().getAvailableQuantity();
    }

    private Map<Long, Integer> snapshotStock() {
        Map<Long, Integer> stock = new ConcurrentHashMap<>();
        dataStore.getAllParts().forEach(part ->
                stock.put(part.getId(), part.getAvailableQuantity()));
        return stock;
    }

    private void assertNoReservation(String idempotencyKey) {
        assertTrue(dataStore.findReservationByIdempotencyKey(idempotencyKey).isEmpty(),
                "Rejected request must not be recorded: " + idempotencyKey);
    }
}
