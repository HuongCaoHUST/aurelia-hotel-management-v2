package com.aurelia.hotelmanager.dto.response;

import com.aurelia.hotelmanager.model.PaymentMethod;
import com.aurelia.hotelmanager.model.PaymentStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PaymentResponse(
        Long id,
        Long reservationId,
        String reservationCode,
        Long guestId,
        String guestName,
        BigDecimal amount,
        PaymentMethod method,
        PaymentStatus status,
        String transactionReference,
        LocalDateTime paidAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
