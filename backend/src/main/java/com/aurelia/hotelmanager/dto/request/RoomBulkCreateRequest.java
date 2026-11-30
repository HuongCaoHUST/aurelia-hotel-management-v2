package com.aurelia.hotelmanager.dto.request;

import com.aurelia.hotelmanager.model.RoomStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RoomBulkCreateRequest {

    @NotNull(message = "Room type is required")
    private Long roomTypeId;

    @NotNull(message = "Floor is required")
    @Min(value = 0, message = "Floor cannot be negative")
    private Integer floor;

    @NotNull(message = "Quantity is required")
    @Min(value = 1, message = "Quantity must be at least 1")
    @Max(value = 200, message = "Quantity cannot exceed 200")
    private Integer quantity;

    @Min(value = 1, message = "Start number must be at least 1")
    private Integer startNumber;

    private RoomStatus status = RoomStatus.AVAILABLE;

    @Size(max = 500)
    private String notes;
}
