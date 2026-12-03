package com.serviceforge.model;

public class PartReservationLine {

    private final Long partId;
    private final int quantity;

    public PartReservationLine(Long partId, int quantity) {
        this.partId = partId;
        this.quantity = quantity;
    }

    public Long getPartId() {
        return partId;
    }

    public int getQuantity() {
        return quantity;
    }
}
