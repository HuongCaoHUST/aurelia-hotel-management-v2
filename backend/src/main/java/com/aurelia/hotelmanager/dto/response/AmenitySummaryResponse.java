package com.aurelia.hotelmanager.dto.response;

import com.aurelia.hotelmanager.model.AmenityStatus;

public record AmenitySummaryResponse(
        Long id,
        String name,
        String icon,
        AmenityStatus status) {
}
