package com.aurelia.hotelmanager.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class ReservationRoomRequest {

    @NotNull(message = "Room type is required")
    private Long roomTypeId;

    private Long roomId;
}
