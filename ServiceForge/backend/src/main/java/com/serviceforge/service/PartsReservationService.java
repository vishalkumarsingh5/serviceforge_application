package com.serviceforge.service;

import com.serviceforge.data.MockDataStore;
import com.serviceforge.dto.PartReservationItemRequest;
import com.serviceforge.dto.PartReservationRequest;
import com.serviceforge.model.Job;
import com.serviceforge.model.JobStatus;
import com.serviceforge.model.Part;
import com.serviceforge.model.PartReservation;
import com.serviceforge.model.PartReservationLine;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.TreeMap;

@Service
public class PartsReservationService {

    private final MockDataStore dataStore;

    public PartsReservationService(MockDataStore dataStore) {
        this.dataStore = dataStore;
    }

    public synchronized List<Part> getParts() {
        return dataStore.getAllParts();
    }

    public synchronized Optional<Part> findPart(Long id) {
        return dataStore.findPart(id);
    }

    public synchronized PartReservation reserveParts(
            Long jobId, String idempotencyKey, PartReservationRequest request) {
        String normalizedKey = validateIdempotencyKey(idempotencyKey);
        Map<Long, Integer> quantitiesByPart = aggregateQuantities(request);

        Optional<PartReservation> existing = dataStore.findReservationByIdempotencyKey(normalizedKey);
        if (existing.isPresent()) {
            PartReservation reservation = existing.get();
            if (reservation.getJobId().equals(jobId)
                    && getReservedQuantities(reservation).equals(quantitiesByPart)) {
                return reservation;
            }
            throw new IllegalStateException(
                    "Idempotency-Key has already been used for a different reservation request");
        }

        Job job = dataStore.findJob(jobId)
                .orElseThrow(() -> new NoSuchElementException("No job with id " + jobId));
        if (job.getStatus() != JobStatus.SCHEDULED) {
            throw new IllegalStateException("Job " + jobId + " is not scheduled");
        }
        if (job.getTechnicianId() == null
                || dataStore.findTechnician(job.getTechnicianId()).isEmpty()) {
            throw new IllegalStateException("Job " + jobId + " has no booked technician assignment");
        }

        for (Map.Entry<Long, Integer> requested : quantitiesByPart.entrySet()) {
            Part part = dataStore.findPart(requested.getKey())
                    .orElseThrow(() -> new NoSuchElementException(
                            "No part with id " + requested.getKey()));
            if (part.getAvailableQuantity() < requested.getValue()) {
                throw new IllegalStateException(
                        "Insufficient stock for part " + part.getId()
                                + ": requested " + requested.getValue()
                                + ", available " + part.getAvailableQuantity());
            }
        }

        return dataStore.commitReservation(normalizedKey, jobId, quantitiesByPart);
    }

    private String validateIdempotencyKey(String idempotencyKey) {
        if (idempotencyKey == null || idempotencyKey.trim().isEmpty()) {
            throw new IllegalArgumentException("Idempotency-Key header is required");
        }
        return idempotencyKey.trim();
    }

    private Map<Long, Integer> aggregateQuantities(PartReservationRequest request) {
        if (request == null || request.getItems() == null || request.getItems().isEmpty()) {
            throw new IllegalArgumentException("At least one part and quantity must be provided");
        }

        Map<Long, Integer> quantitiesByPart = new TreeMap<>();
        for (PartReservationItemRequest item : request.getItems()) {
            if (item == null || item.getPartId() == null) {
                throw new IllegalArgumentException("Every reservation item must include a part id");
            }
            BigDecimal requestedQuantity = item.getQuantity();
            if (requestedQuantity == null) {
                throw new IllegalArgumentException(
                        "Quantity is required for part " + item.getPartId());
            }

            int quantity;
            try {
                quantity = requestedQuantity.intValueExact();
            } catch (ArithmeticException e) {
                throw new IllegalArgumentException(
                        "Quantity must be a whole number for part " + item.getPartId());
            }
            if (quantity <= 0) {
                throw new IllegalArgumentException(
                        "Quantity must be positive for part " + item.getPartId());
            }

            try {
                quantitiesByPart.merge(item.getPartId(), quantity, Math::addExact);
            } catch (ArithmeticException e) {
                throw new IllegalArgumentException(
                        "Combined quantity is too large for part " + item.getPartId());
            }
        }
        return quantitiesByPart;
    }

    private Map<Long, Integer> getReservedQuantities(PartReservation reservation) {
        Map<Long, Integer> quantitiesByPart = new TreeMap<>();
        for (PartReservationLine item : reservation.getItems()) {
            quantitiesByPart.put(item.getPartId(), item.getQuantity());
        }
        return quantitiesByPart;
    }
}
