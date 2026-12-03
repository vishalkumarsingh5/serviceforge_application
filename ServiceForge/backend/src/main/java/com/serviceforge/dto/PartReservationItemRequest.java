package com.serviceforge.dto;

import java.math.BigDecimal;

public class PartReservationItemRequest {

    private Long partId;
    private BigDecimal quantity;

    public Long getPartId() {
        return partId;
    }

    public void setPartId(Long partId) {
        this.partId = partId;
    }

    public BigDecimal getQuantity() {
        return quantity;
    }

    public void setQuantity(BigDecimal quantity) {
        this.quantity = quantity;
    }
}
