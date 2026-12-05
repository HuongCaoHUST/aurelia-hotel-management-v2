package com.aurelia.hotelmanager.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Data
public class PublicBookingRequest {

    @NotBlank(message = "Full name is required")
    @Size(max = 160)
    private String fullName;

    @NotBlank(message = "Email is required")
    @Email(message = "Email is invalid")
    @Size(max = 160)
    private String email;

    @NotBlank(message = "Phone is required")
    @Size(max = 30)
    private String phone;

    @NotNull(message = "Check-in date is required")
    private LocalDate checkInDate;

    @NotNull(message = "Check-out date is required")
    private LocalDate checkOutDate;

    @NotNull(message = "Adult count is required")
    @Min(value = 1, message = "At least one adult is required")
    private Integer adultCount;

    @Min(value = 0, message = "Child count cannot be negative")
    private Integer childCount = 0;

    @Size(max = 80)
    private String arrivalTime;

    @Size(max = 1000)
    private String specialRequests;

    @Valid
    @NotEmpty(message = "At least one room is required")
    private List<PublicRoomItem> rooms = new ArrayList<>();

    @Data
    public static class PublicRoomItem {

        @NotNull(message = "Room type is required")
        private Long roomTypeId;

        @NotNull(message = "Quantity is required")
        @Min(value = 1, message = "Quantity must be at least 1")
        private Integer quantity;
    }
}
