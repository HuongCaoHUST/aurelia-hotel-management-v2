package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.response.AuditLogResponse;
import com.aurelia.hotelmanager.dto.response.PageResponse;
import com.aurelia.hotelmanager.model.AuditLog;
import com.aurelia.hotelmanager.model.User;
import com.aurelia.hotelmanager.repository.AuditLogRepository;
import com.aurelia.hotelmanager.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;

    public void record(String action,
                       String entityType,
                       String entityId,
                       String description,
                       String ipAddress) {
        try {
            save(action, entityType, entityId, description, currentUser(), ipAddress);
        } catch (RuntimeException ignored) {
            // Auditing must never block the business action it records.
        }
    }

    public void recordLogin(String email, boolean success, String ipAddress) {
        try {
            User user = email == null ? null : userRepository.findByEmail(email).orElse(null);
            String description = success
                    ? "Signed in to the staff workspace"
                    : "Failed sign-in attempt" + (email == null ? "" : " for " + email);
            save(success ? "LOGIN" : "LOGIN_FAILED", "SESSION", null, description, user, ipAddress);
        } catch (RuntimeException ignored) {
            // Auditing must never block the login flow.
        }
    }

    public PageResponse<AuditLogResponse> list(String query, String action, int page, int size) {
        String needle = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        List<AuditLogResponse> logs = auditLogRepository.findTop500ByOrderByCreatedAtDesc().stream()
                .filter(log -> action == null || action.isBlank()
                        || action.equalsIgnoreCase(log.getAction()))
                .filter(log -> needle.isEmpty() || Stream.of(
                                log.getActorName(),
                                log.getActorRole(),
                                log.getAction(),
                                log.getEntityType(),
                                log.getEntityId(),
                                log.getDescription())
                        .filter(Objects::nonNull)
                        .anyMatch(value -> value.toLowerCase(Locale.ROOT).contains(needle)))
                .map(this::toResponse)
                .toList();
        return PageResponse.of(logs, page, size);
    }

    private void save(String action,
                      String entityType,
                      String entityId,
                      String description,
                      User actor,
                      String ipAddress) {
        AuditLog log = AuditLog.builder()
                .action(action)
                .entityType(entityType)
                .entityId(entityId)
                .description(description)
                .actorId(actor == null ? null : actor.getId())
                .actorName(actor == null ? null : fullName(actor))
                .actorRole(actor == null ? null : roles(actor))
                .ipAddress(ipAddress)
                .build();
        auditLogRepository.save(log);
    }

    private User currentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            return null;
        }
        return userRepository.findByEmail(authentication.getName()).orElse(null);
    }

    private String fullName(User user) {
        return (user.getFirstName() + " " + user.getLastName()).trim();
    }

    private String roles(User user) {
        String value = user.getRoles().stream()
                .map(role -> role.getName())
                .collect(Collectors.joining(", "));
        return value.isBlank() ? null : value;
    }

    private AuditLogResponse toResponse(AuditLog log) {
        return new AuditLogResponse(
                log.getId(),
                log.getCreatedAt(),
                log.getActorId(),
                log.getActorName(),
                log.getActorRole(),
                log.getAction(),
                log.getEntityType(),
                log.getEntityId(),
                log.getDescription(),
                log.getIpAddress());
    }
}
