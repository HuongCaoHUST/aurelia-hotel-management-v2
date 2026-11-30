package com.aurelia.hotelmanager.dto.response;

import com.aurelia.hotelmanager.model.EmailSecurity;

import java.time.LocalDateTime;

public record EmailSettingsResponse(
        Long id,
        boolean enabled,
        String host,
        Integer port,
        String username,
        String fromName,
        String fromAddress,
        String replyTo,
        EmailSecurity security,
        boolean passwordConfigured,
        LocalDateTime updatedAt) {
}
