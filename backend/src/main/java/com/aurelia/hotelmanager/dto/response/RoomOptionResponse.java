package com.aurelia.hotelmanager.dto.response;

import com.aurelia.hotelmanager.model.RoomStatus;

public record RoomOptionResponse(
        Long id,
        String roomNumber,
        Integer floor,
        RoomStatus status,
        boolean selectable) {
}
