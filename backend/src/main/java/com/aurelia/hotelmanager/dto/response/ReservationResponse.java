package com.aurelia.hotelmanager.dto.response;

import com.aurelia.hotelmanager.model.ReservationPaymentStatus;
import com.aurelia.hotelmanager.model.ReservationStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record ReservationResponse(
        Long id,
        String reservationCode,
        Long guestId,
        String guestName,
        String guestEmail,
        String guestPhone,
        LocalDate checkInDate,
        LocalDate checkOutDate,
        Integer adultCount,
        Integer childCount,
        ReservationStatus status,
        BigDecimal totalAmount,
        BigDecimal paidAmount,
        BigDecimal balance,
        ReservationPaymentStatus paymentStatus,
        String specialRequests,
        LocalDateTime bookedAt,
        List<ReservationRoomResponse> rooms,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
