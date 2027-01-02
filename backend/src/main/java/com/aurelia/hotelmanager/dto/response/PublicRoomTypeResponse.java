package com.aurelia.hotelmanager.dto.response;

import java.math.BigDecimal;
import java.util.List;

public record PublicRoomTypeResponse(
        Long id,
        String name,
        String description,
        BigDecimal basePrice,
        Integer maxOccupancy,
        Integer sizeInSquareMeters,
        String bedType,
        List<String> amenities,
        String imageUrl) {
}
