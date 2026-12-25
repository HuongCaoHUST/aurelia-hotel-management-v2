package com.aurelia.hotelmanager.dto.response;

import java.util.List;

public record HousekeepingOptionsResponse(
        List<HousekeepingRoomOptionResponse> rooms,
        List<HousekeepingStaffOptionResponse> staff) {
}
