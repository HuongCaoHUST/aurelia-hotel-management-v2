package com.aurelia.hotelmanager.dto.request;

import com.aurelia.hotelmanager.model.PaymentMethod;
import com.aurelia.hotelmanager.model.PaymentStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
public class PaymentRequest {

    @NotNull(message = "Reservation is required")
    private Long reservationId;

    @NotNull(message = "Amount is required")
    @DecimalMin(value = "0.01", message = "Amount must be greater than zero")
    private BigDecimal amount;

    @NotNull(message = "Payment method is required")
    private PaymentMethod method;

    private PaymentStatus status = PaymentStatus.PAID;

    @Size(max = 120)
    private String transactionReference;

    private LocalDateTime paidAt;
}
