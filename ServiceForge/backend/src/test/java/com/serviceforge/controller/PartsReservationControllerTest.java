package com.serviceforge.controller;

import com.serviceforge.data.MockDataStore;
import com.serviceforge.service.PartsReservationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PartsReservationControllerTest {

    private MockDataStore dataStore;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        dataStore = new MockDataStore();
        dataStore.seed();
        PartsReservationController controller =
                new PartsReservationController(new PartsReservationService(dataStore));
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    void getPartsReturnsCatalogQuantities() throws Exception {
        mockMvc.perform(get("/api/parts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(101))
                .andExpect(jsonPath("$[0].availableQuantity").value(20))
                .andExpect(jsonPath("$[1].availableQuantity").value(8))
                .andExpect(jsonPath("$[2].availableQuantity").value(12));
    }

    @Test
    void getPartReturnsCurrentQuantityForKnownId() throws Exception {
        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "lookup-current-stock")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":3}]}"))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/parts/101"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(101))
                .andExpect(jsonPath("$.sku").value("FLT-100"))
                .andExpect(jsonPath("$.name").value("HVAC Air Filter"))
                .andExpect(jsonPath("$.availableQuantity").value(17));
    }

    @Test
    void getPartReturns404ApiErrorForUnknownId() throws Exception {
        mockMvc.perform(get("/api/parts/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("No part with id 999"));
    }

    @Test
    void reservesOnePartThroughApiAndDecrementsStock() throws Exception {
        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-one")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":3}]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.jobId").value(1))
                .andExpect(jsonPath("$.items[0].partId").value(101))
                .andExpect(jsonPath("$.items[0].quantity").value(3));
        assertEquals(17, dataStore.findPart(101L).orElseThrow().getAvailableQuantity());
    }

    @Test
    void reservesMultiplePartsThroughApi() throws Exception {
        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-multi")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":2}," +
                                "{\"partId\":102,\"quantity\":3}]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.items.length()").value(2));
        assertEquals(18, dataStore.findPart(101L).orElseThrow().getAvailableQuantity());
        assertEquals(5, dataStore.findPart(102L).orElseThrow().getAvailableQuantity());
    }

    @Test
    void apiRejectsUnknownJobAndLeavesStockUnchanged() throws Exception {
        int before = dataStore.findPart(101L).orElseThrow().getAvailableQuantity();
        mockMvc.perform(post("/api/jobs/999/reservations")
                        .header("Idempotency-Key", "api-unknown-job")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":1}]}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").exists());
        assertEquals(before, dataStore.findPart(101L).orElseThrow().getAvailableQuantity());
        assertNoReservation("api-unknown-job");
    }

    @Test
    void apiRejectsInvalidPartAndQuantitiesWithoutMutation() throws Exception {
        int before = dataStore.findPart(101L).orElseThrow().getAvailableQuantity();

        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-unknown-part")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":999,\"quantity\":1}]}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-zero")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":0}]}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-negative")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":-1}]}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-fraction")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":1.5}]}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-missing-part")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"quantity\":1}]}"))
                .andExpect(status().isBadRequest());

        assertEquals(before, dataStore.findPart(101L).orElseThrow().getAvailableQuantity());
        assertNoReservation("api-unknown-part");
        assertNoReservation("api-zero");
        assertNoReservation("api-negative");
        assertNoReservation("api-fraction");
        assertNoReservation("api-missing-part");
    }

    @Test
    void apiRejectsEmptyRequestMissingHeaderAndMissingQuantity() throws Exception {
        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-empty")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/jobs/1/reservations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":1}]}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-missing")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101}]}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-empty-body")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(new byte[0]))
                .andExpect(status().isBadRequest());
        assertNoReservation("api-empty");
        assertNoReservation("api-missing");
        assertNoReservation("api-empty-body");
    }

    @Test
    void apiRejectsInsufficientAndDuplicateAggregateExceedingStockAtomically() throws Exception {
        int before = dataStore.findPart(101L).orElseThrow().getAvailableQuantity();

        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-insufficient")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":21}]}"))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-duplicates")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":11}," +
                                "{\"partId\":101,\"quantity\":10}]}"))
                .andExpect(status().isConflict());

        assertEquals(before, dataStore.findPart(101L).orElseThrow().getAvailableQuantity());
        assertNoReservation("api-insufficient");
        assertNoReservation("api-duplicates");
    }

    @Test
    void apiReplaysIdempotencyKeyAndRejectsChangedPayloadAsConflict() throws Exception {
        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-idempotent")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":3}]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.items[0].quantity").value(3));

        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-idempotent")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":1}," +
                                "{\"partId\":101,\"quantity\":2}]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.items[0].quantity").value(3));

        mockMvc.perform(post("/api/jobs/1/reservations")
                        .header("Idempotency-Key", "api-idempotent")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":4}]}"))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/jobs/2/reservations")
                        .header("Idempotency-Key", "api-idempotent")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":3}]}"))
                .andExpect(status().isConflict());

        assertEquals(17, dataStore.findPart(101L).orElseThrow().getAvailableQuantity());
        assertEquals(1L,
                dataStore.findReservationByIdempotencyKey("api-idempotent").orElseThrow().getId());
    }

    @Test
    void apiRejectsCancelledOrUnassignedJobWithoutMutation() throws Exception {
        com.serviceforge.model.Job cancelled = new com.serviceforge.model.Job(
                dataStore.nextJobId(), 1L, "Cancelled", java.time.LocalDateTime.now(),
                java.time.LocalDateTime.now().plusHours(1), com.serviceforge.model.JobStatus.CANCELLED);
        dataStore.save(cancelled);
        com.serviceforge.model.Job unassigned = new com.serviceforge.model.Job(
                dataStore.nextJobId(), null, "Unassigned", java.time.LocalDateTime.now(),
                java.time.LocalDateTime.now().plusHours(1), com.serviceforge.model.JobStatus.SCHEDULED);
        dataStore.save(unassigned);
        int before = dataStore.findPart(101L).orElseThrow().getAvailableQuantity();

        mockMvc.perform(post("/api/jobs/" + cancelled.getId() + "/reservations")
                        .header("Idempotency-Key", "api-cancelled")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":1}]}"))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/jobs/" + unassigned.getId() + "/reservations")
                        .header("Idempotency-Key", "api-unassigned")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"partId\":101,\"quantity\":1}]}"))
                .andExpect(status().isConflict());

        assertEquals(before, dataStore.findPart(101L).orElseThrow().getAvailableQuantity());
        assertNoReservation("api-cancelled");
        assertNoReservation("api-unassigned");
    }

    private void assertNoReservation(String idempotencyKey) {
        assertTrue(dataStore.findReservationByIdempotencyKey(idempotencyKey).isEmpty(),
                "Rejected request must not be recorded: " + idempotencyKey);
    }
}
