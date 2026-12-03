package com.aurelia.hotelmanager.dto.request;

import com.aurelia.hotelmanager.model.RoomStatus;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class RoomStatusUpdateRequest {

    @NotNull(message = "Room status is required")
    private RoomStatus status;
}
