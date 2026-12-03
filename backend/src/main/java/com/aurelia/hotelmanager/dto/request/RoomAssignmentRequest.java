package com.aurelia.hotelmanager.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class RoomAssignmentRequest {

    @NotNull(message = "Reservation room is required")
    private Long reservationRoomId;

    @NotNull(message = "Room is required")
    private Long roomId;
}
