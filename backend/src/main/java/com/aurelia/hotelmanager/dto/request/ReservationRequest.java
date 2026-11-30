package com.aurelia.hotelmanager.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Data
public class ReservationRequest {

    @NotNull(message = "Guest is required")
    private Long guestId;

    @NotNull(message = "Check-in date is required")
    private LocalDate checkInDate;

    @NotNull(message = "Check-out date is required")
    private LocalDate checkOutDate;

    @NotNull(message = "Adult count is required")
    @Min(value = 1, message = "At least one adult is required")
    private Integer adultCount;

    @Min(value = 0, message = "Child count cannot be negative")
    private Integer childCount = 0;

    @Valid
    @NotEmpty(message = "At least one room is required")
    private List<ReservationRoomRequest> rooms = new ArrayList<>();

    @Size(max = 1000)
    private String specialRequests;
}
