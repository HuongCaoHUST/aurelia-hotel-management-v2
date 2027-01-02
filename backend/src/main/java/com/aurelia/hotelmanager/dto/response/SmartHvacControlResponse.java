package com.aurelia.hotelmanager.dto.response;

public record SmartHvacControlResponse(
        boolean power,
        double temperature,
        String operationMode,
        String fanSpeed,
        String lastModifiedAt,
        String lastModifiedBy) {
}
