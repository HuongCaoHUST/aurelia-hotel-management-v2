package com.aurelia.hotelmanager.dto.response;

import com.aurelia.hotelmanager.model.RoomTypeStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record RoomTypeResponse(
        Long id,
        String name,
        String description,
        BigDecimal basePrice,
        Integer maxOccupancy,
        Integer sizeInSquareMeters,
        String bedType,
        RoomTypeStatus status,
        int roomCount,
        List<AmenitySummaryResponse> amenities,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
