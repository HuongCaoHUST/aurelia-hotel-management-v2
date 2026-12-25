package com.aurelia.hotelmanager.dto.response;

import java.time.LocalDateTime;

public record DashboardActivityResponse(
        Long id,
        String title,
        String detail,
        String tone,
        LocalDateTime time) {
}
