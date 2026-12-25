package com.aurelia.hotelmanager.dto.response;

import java.time.LocalDateTime;

public record NotificationResponse(
        Long id,
        String title,
        String message,
        String type,
        String linkTab,
        boolean read,
        LocalDateTime createdAt) {
}
