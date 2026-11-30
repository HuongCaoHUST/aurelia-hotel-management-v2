package com.aurelia.hotelmanager.dto.request;

import com.aurelia.hotelmanager.model.RoomStatus;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RoomUpdateRequest {

    @NotBlank(message = "Room number is required")
    @Size(max = 20)
    private String roomNumber;

    @NotNull(message = "Floor is required")
    @Min(value = 0, message = "Floor cannot be negative")
    private Integer floor;

    @NotNull(message = "Room type is required")
    private Long roomTypeId;

    private RoomStatus status;

    @Size(max = 500)
    private String notes;
}
