package com.aurelia.hotelmanager.dto.response;

import com.aurelia.hotelmanager.model.ReservationStatus;

public record PublicReservationStatusResponse(
        String reservationCode,
        ReservationStatus status,
        String roomNumbers) {
}
