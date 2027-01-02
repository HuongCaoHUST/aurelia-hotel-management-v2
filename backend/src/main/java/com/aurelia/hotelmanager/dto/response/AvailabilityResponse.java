package com.aurelia.hotelmanager.dto.response;

import java.math.BigDecimal;

public record AvailabilityResponse(
        Long roomTypeId,
        String roomTypeName,
        BigDecimal basePrice,
        Integer maxOccupancy,
        int totalRooms,
        int bookedRooms,
        int availableRooms,
        String imageUrl) {
}
