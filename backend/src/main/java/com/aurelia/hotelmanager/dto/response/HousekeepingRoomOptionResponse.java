package com.aurelia.hotelmanager.dto.response;

import com.aurelia.hotelmanager.model.RoomStatus;

public record HousekeepingRoomOptionResponse(
        Long id,
        String roomNumber,
        Integer floor,
        String roomTypeName,
        RoomStatus status) {
}
