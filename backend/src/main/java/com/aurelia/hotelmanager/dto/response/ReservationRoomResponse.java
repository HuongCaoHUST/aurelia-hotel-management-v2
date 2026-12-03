package com.aurelia.hotelmanager.dto.response;

import java.math.BigDecimal;

public record ReservationRoomResponse(
        Long id,
        Long roomTypeId,
        String roomTypeName,
        Long roomId,
        String roomNumber,
        Integer numberOfNights,
        BigDecimal nightlyRate,
        BigDecimal subtotal) {
}
