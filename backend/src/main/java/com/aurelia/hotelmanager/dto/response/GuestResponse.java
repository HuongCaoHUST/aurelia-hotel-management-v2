package com.aurelia.hotelmanager.dto.response;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record GuestResponse(
        Long id,
        String firstName,
        String lastName,
        String fullName,
        String email,
        String phone,
        String identityNumber,
        String nationality,
        LocalDate dateOfBirth,
        String address,
        String notes,
        long reservationCount,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
