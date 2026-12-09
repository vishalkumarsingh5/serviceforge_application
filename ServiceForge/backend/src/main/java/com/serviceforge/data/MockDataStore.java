package com.serviceforge.data;

import com.serviceforge.model.Job;
import com.serviceforge.model.JobStatus;
import com.serviceforge.model.Part;
import com.serviceforge.model.PartReservation;
import com.serviceforge.model.PartReservationLine;
import com.serviceforge.model.Technician;
import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Collectors;

/**
 * In-memory mock data store. There is no real database in this repo (see AGENTS.md) —
 * everything here resets on restart, which is expected for a training boilerplate.
 */
@Component
public class MockDataStore {

    private final List<Technician> technicians = new ArrayList<>();
    private final List<Job> jobs = new ArrayList<>();
    private final List<Part> parts = new ArrayList<>();
    private final List<PartReservation> reservations = new ArrayList<>();
    private final Map<String, PartReservation> reservationsByIdempotencyKey = new HashMap<>();
    private final AtomicLong jobIdSequence = new AtomicLong(1);
    private final AtomicLong partReservationIdSequence = new AtomicLong(1);

    @PostConstruct
    public void seed() {
        technicians.add(new Technician(1L, "Jordan Reyes", "North"));
        technicians.add(new Technician(2L, "Priya Nair", "South"));
        technicians.add(new Technician(3L, "Sam Okafor", "East"));

        parts.add(new Part(101L, "FLT-100", "HVAC Air Filter", 20));
        parts.add(new Part(102L, "BLT-220", "Compressor Belt", 8));
        parts.add(new Part(103L, "CAP-330", "Run Capacitor", 12));

        // Seed a couple of non-overlapping jobs so the calendar isn't empty on first run.
        jobs.add(new Job(nextJobId(), 1L, "Acme Corp",
                LocalDateTime.now().withHour(9).withMinute(0).withSecond(0).withNano(0),
                LocalDateTime.now().withHour(11).withMinute(0).withSecond(0).withNano(0),
                JobStatus.SCHEDULED));
        jobs.add(new Job(nextJobId(), 1L, "Northwind Traders",
                LocalDateTime.now().withHour(14).withMinute(0).withSecond(0).withNano(0),
                LocalDateTime.now().withHour(15).withMinute(30).withSecond(0).withNano(0),
                JobStatus.SCHEDULED));
        jobs.add(new Job(nextJobId(), 2L, "Globex", LocalDateTime.now().withHour(10).withMinute(0).withSecond(0).withNano(0),
                LocalDateTime.now().withHour(12).withMinute(0).withSecond(0).withNano(0),
                JobStatus.SCHEDULED));
    }

    public List<Technician> getAllTechnicians() {
        return Collections.unmodifiableList(technicians);
    }

    public Optional<Technician> findTechnician(Long id) {
        return technicians.stream().filter(t -> t.getId().equals(id)).findFirst();
    }

    public Optional<Job> findJob(Long id) {
        return jobs.stream().filter(job -> job.getId().equals(id)).findFirst();
    }

    public List<Job> getJobsForTechnician(Long technicianId) {
        return jobs.stream()
                .filter(j -> j.getTechnicianId().equals(technicianId))
                .collect(Collectors.toList());
    }

    public List<Job> getAllJobs() {
        return Collections.unmodifiableList(jobs);
    }

    public Job save(Job job) {
        jobs.add(job);
        return job;
    }

    public Long nextJobId() {
        return jobIdSequence.getAndIncrement();
    }

    public List<Part> getAllParts() {
        return Collections.unmodifiableList(parts.stream()
                .map(Part::copy)
                .collect(Collectors.toList()));
    }

    public Optional<Part> findPart(Long id) {
        return findStoredPart(id).map(Part::copy);
    }

    private Optional<Part> findStoredPart(Long id) {
        return parts.stream().filter(part -> part.getId().equals(id)).findFirst();
    }

    public Optional<PartReservation> findReservationByIdempotencyKey(String idempotencyKey) {
        return Optional.ofNullable(reservationsByIdempotencyKey.get(idempotencyKey));
    }

    public synchronized PartReservation commitReservation(
            String idempotencyKey, Long jobId, Map<Long, Integer> quantitiesByPart) {
        if (reservationsByIdempotencyKey.containsKey(idempotencyKey)) {
            throw new IllegalStateException("Reservation key was committed concurrently");
        }

        List<Part> partsToDeduct = new ArrayList<>();
        List<PartReservationLine> reservationLines = new ArrayList<>();
        for (Map.Entry<Long, Integer> requested : quantitiesByPart.entrySet()) {
            Part part = findStoredPart(requested.getKey())
                    .orElseThrow(() -> new IllegalStateException(
                            "Part " + requested.getKey() + " no longer exists"));
            if (part.getAvailableQuantity() < requested.getValue()) {
                throw new IllegalStateException(
                        "Insufficient stock for part " + part.getId()
                                + ": requested " + requested.getValue()
                                + ", available " + part.getAvailableQuantity());
            }
            partsToDeduct.add(part);
            reservationLines.add(new PartReservationLine(part.getId(), requested.getValue()));
        }

        PartReservation reservation = new PartReservation(
                partReservationIdSequence.getAndIncrement(), jobId, reservationLines);
        for (int i = 0; i < partsToDeduct.size(); i++) {
            partsToDeduct.get(i).decreaseAvailableQuantity(reservationLines.get(i).getQuantity());
        }
        reservations.add(reservation);
        reservationsByIdempotencyKey.put(idempotencyKey, reservation);
        return reservation;
    }
}
