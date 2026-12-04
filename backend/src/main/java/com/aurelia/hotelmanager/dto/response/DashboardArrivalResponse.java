package com.aurelia.hotelmanager.dto.response;

public record DashboardArrivalResponse(
        Long id,
        String reservationCode,
        String guestName,
        String initials,
        String roomNumbers,
        int nights,
        int guests,
        String status) {
}
