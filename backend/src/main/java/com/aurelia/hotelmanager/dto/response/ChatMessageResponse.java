package com.aurelia.hotelmanager.dto.response;

import java.time.LocalDateTime;

public record ChatMessageResponse(
        Long id,
        String sender,
        String senderName,
        String body,
        LocalDateTime createdAt,
        String imageUrl) {
}
