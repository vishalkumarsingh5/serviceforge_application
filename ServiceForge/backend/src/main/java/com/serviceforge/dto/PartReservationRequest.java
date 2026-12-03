package com.serviceforge.dto;

import java.util.List;

public class PartReservationRequest {

    private List<PartReservationItemRequest> items;

    public List<PartReservationItemRequest> getItems() {
        return items;
    }

    public void setItems(List<PartReservationItemRequest> items) {
        this.items = items;
    }
}
