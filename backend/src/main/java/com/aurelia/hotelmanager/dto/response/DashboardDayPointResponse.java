package com.aurelia.hotelmanager.dto.response;

import java.time.LocalDate;

public record DashboardDayPointResponse(
        String label,
        LocalDate date,
        int rate) {
}
