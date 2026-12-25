package com.aurelia.hotelmanager.dto.response;

import java.time.LocalDateTime;

public record AuditLogResponse(
        Long id,
        LocalDateTime createdAt,
        Long actorId,
        String actorName,
        String actorRole,
        String action,
        String entityType,
        String entityId,
        String description,
        String ipAddress) {
}
