package com.serviceforge.controller;

import com.serviceforge.dto.ApiError;
import com.serviceforge.dto.PartReservationRequest;
import com.serviceforge.model.Part;
import com.serviceforge.model.PartReservation;
import com.serviceforge.service.PartsReservationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api")
public class PartsReservationController {

    private final PartsReservationService partsReservationService;

    public PartsReservationController(PartsReservationService partsReservationService) {
        this.partsReservationService = partsReservationService;
    }

    @GetMapping("/parts")
    public ResponseEntity<List<Part>> getParts() {
        return ResponseEntity.ok(partsReservationService.getParts());
    }

    @GetMapping("/parts/{id}")
    public ResponseEntity<?> getPart(@PathVariable Long id) {
        return partsReservationService.findPart(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(404).body(new ApiError("No part with id " + id)));
    }

    @PostMapping("/jobs/{jobId}/reservations")
    public ResponseEntity<?> reserveParts(
            @PathVariable Long jobId,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @RequestBody(required = false) PartReservationRequest request) {
        try {
            PartReservation reservation = partsReservationService.reserveParts(
                    jobId, idempotencyKey, request);
            return ResponseEntity.status(201).body(reservation);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(new ApiError(e.getMessage()));
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(404).body(new ApiError(e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(409).body(new ApiError(e.getMessage()));
        }
    }
}
