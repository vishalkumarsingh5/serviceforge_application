package com.serviceforge.model;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class PartReservation {

    private final Long id;
    private final Long jobId;
    private final List<PartReservationLine> items;

    public PartReservation(Long id, Long jobId, List<PartReservationLine> items) {
        this.id = id;
        this.jobId = jobId;
        this.items = Collections.unmodifiableList(new ArrayList<>(items));
    }

    public Long getId() {
        return id;
    }

    public Long getJobId() {
        return jobId;
    }

    public List<PartReservationLine> getItems() {
        return items;
    }
}
