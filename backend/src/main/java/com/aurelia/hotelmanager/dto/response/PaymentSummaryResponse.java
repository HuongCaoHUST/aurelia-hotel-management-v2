package com.aurelia.hotelmanager.dto.response;

import java.math.BigDecimal;

public record PaymentSummaryResponse(
        BigDecimal paid,
        BigDecimal pending,
        BigDecimal refunded) {
}
