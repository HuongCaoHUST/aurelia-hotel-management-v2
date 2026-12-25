package com.aurelia.hotelmanager.dto.response;

import java.time.LocalDateTime;
import java.util.List;

public record ChatConversationResponse(
        Long id,
        String customerName,
        LocalDateTime createdAt,
        LocalDateTime lastMessageAt,
        String lastMessage,
        long unreadCount,
        List<ChatMessageResponse> messages) {
}
