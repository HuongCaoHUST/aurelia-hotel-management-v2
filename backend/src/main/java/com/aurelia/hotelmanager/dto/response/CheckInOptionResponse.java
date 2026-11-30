package com.aurelia.hotelmanager.dto.response;

import java.util.List;

public record CheckInOptionResponse(
        Long reservationRoomId,
        Long roomTypeId,
        String roomTypeName,
        Long assignedRoomId,
        List<RoomOptionResponse> rooms) {
}
