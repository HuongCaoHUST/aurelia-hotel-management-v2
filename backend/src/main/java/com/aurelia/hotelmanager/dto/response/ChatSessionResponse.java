package com.aurelia.hotelmanager.dto.response;

import java.time.LocalDateTime;
import java.util.List;

public record ChatSessionResponse(
        Long id,
        String accessToken,
        String customerName,
        LocalDateTime createdAt,
        List<ChatMessageResponse> messages) {
}
