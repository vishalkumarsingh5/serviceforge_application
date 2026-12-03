package com.serviceforge.model;

public class Part {

    private final Long id;
    private final String sku;
    private final String name;
    private int availableQuantity;

    public Part(Long id, String sku, String name, int availableQuantity) {
        this.id = id;
        this.sku = sku;
        this.name = name;
        this.availableQuantity = availableQuantity;
    }

    public Long getId() {
        return id;
    }

    public String getSku() {
        return sku;
    }

    public String getName() {
        return name;
    }

    public int getAvailableQuantity() {
        return availableQuantity;
    }

    public void decreaseAvailableQuantity(int quantity) {
        if (quantity <= 0 || quantity > availableQuantity) {
            throw new IllegalArgumentException("Invalid stock deduction quantity " + quantity);
        }
        availableQuantity -= quantity;
    }

    public Part copy() {
        return new Part(id, sku, name, availableQuantity);
    }
}
