package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.response.NotificationListResponse;
import com.aurelia.hotelmanager.dto.response.NotificationResponse;
import com.aurelia.hotelmanager.model.AccountStatus;
import com.aurelia.hotelmanager.model.Notification;
import com.aurelia.hotelmanager.model.User;
import com.aurelia.hotelmanager.repository.NotificationRepository;
import com.aurelia.hotelmanager.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    public NotificationListResponse listForCurrentUser() {
        User user = currentUser();
        if (user == null) {
            return new NotificationListResponse(List.of(), 0);
        }
        List<NotificationResponse> items = notificationRepository
                .findTop50ByRecipientIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::toResponse)
                .toList();
        long unreadCount = notificationRepository.countByRecipientIdAndReadAtIsNull(user.getId());
        return new NotificationListResponse(items, unreadCount);
    }

    @Transactional
    public NotificationResponse markRead(Long id) {
        User user = requireCurrentUser();
        Notification notification = notificationRepository.findByIdAndRecipientId(id, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Notification not found"));
        if (notification.getReadAt() == null) {
            notification.setReadAt(LocalDateTime.now());
            notification = notificationRepository.save(notification);
        }
        return toResponse(notification);
    }

    @Transactional
    public void markAllRead() {
        User user = requireCurrentUser();
        List<Notification> unread = notificationRepository.findByRecipientIdAndReadAtIsNull(user.getId());
        if (unread.isEmpty()) {
            return;
        }
        LocalDateTime now = LocalDateTime.now();
        unread.forEach(notification -> notification.setReadAt(now));
        notificationRepository.saveAll(unread);
    }

    @Transactional
    public void notifyHousekeeping(String title, String message) {
        broadcast(title, message, "HOUSEKEEPING", "housekeeping");
    }

    @Transactional
    public void notifyChat(String customerName, String preview) {
        try {
            broadcast("New chat message",
                    customerName + ": " + preview,
                    "CHAT",
                    "messages");
        } catch (RuntimeException ignored) {
            // Chat notifications must never block customer messages.
        }
    }

    @Transactional
    public void notifyRequest(String method, String[] segments, String entityId) {
        try {
            if (segments.length == 0) {
                return;
            }
            String root = segments[0];
            String last = segments[segments.length - 1].toLowerCase();
            String suffix = entityId == null ? "" : " #" + entityId;

            switch (root) {
                case "reservations" -> {
                    if (method.equals("POST") && segments.length == 1) {
                        broadcast("New reservation", "A new reservation was created.",
                                "RESERVATION", "reservations");
                    } else if (segments.length >= 3) {
                        switch (last) {
                            case "confirm" -> broadcast("Reservation confirmed",
                                    "Reservation" + suffix + " was confirmed.", "RESERVATION", "reservations");
                            case "cancel" -> broadcast("Reservation cancelled",
                                    "Reservation" + suffix + " was cancelled.", "RESERVATION", "reservations");
                            case "check-in" -> broadcast("Guest checked in",
                                    "Reservation" + suffix + " was checked in.", "RESERVATION", "reservations");
                            case "check-out" -> broadcast("Guest checked out",
                                    "Reservation" + suffix + " was checked out.", "RESERVATION", "reservations");
                            default -> {
                            }
                        }
                    }
                }
                case "payments" -> {
                    if (method.equals("POST") && segments.length == 1) {
                        broadcast("Payment recorded", "A payment was recorded.",
                                "PAYMENT", "payments");
                    } else if (segments.length >= 3) {
                        switch (last) {
                            case "refund" -> broadcast("Payment refunded",
                                    "Payment" + suffix + " was refunded.", "PAYMENT", "payments");
                            case "mark-paid" -> broadcast("Payment marked paid",
                                    "Payment" + suffix + " was marked as paid.", "PAYMENT", "payments");
                            default -> {
                            }
                        }
                    }
                }
                case "housekeeping" -> {
                    if (method.equals("POST") && segments.length == 2 && segments[1].equals("tasks")) {
                        broadcast("New housekeeping task",
                                "A cleaning or maintenance task was added to the board.",
                                "HOUSEKEEPING", "housekeeping");
                    }
                }
                case "guests" -> {
                    if (method.equals("POST") && segments.length == 1) {
                        broadcast("New guest profile", "A new guest profile was created.",
                                "GUEST", "guests");
                    }
                }
                case "auth" -> {
                    if (method.equals("POST") && segments.length == 2 && segments[1].equals("staff")) {
                        broadcast("Staff account created", "A new staff account was created.",
                                "STAFF", "accounts");
                    }
                }
                case "roles" -> {
                    if (segments.length >= 3 && last.equals("permissions")) {
                        broadcast("Permissions updated", "Role permissions were updated.",
                                "SYSTEM", "accounts");
                    }
                }
                case "settings" -> {
                    if (method.equals("PUT") && segments.length >= 2 && segments[1].equals("email")) {
                        broadcast("Email settings updated", "Email delivery settings were changed.",
                                "SYSTEM", "settings");
                    }
                }
                default -> {
                }
            }
        } catch (RuntimeException ignored) {
            // Notifications must never block the business action they describe.
        }
    }

    private void broadcast(String title, String message, String type, String linkTab) {
        List<Notification> notifications = userRepository.findAll().stream()
                .filter(user -> user.getStatus() == AccountStatus.ACTIVE)
                .filter(user -> canReceive(user, type))
                .map(user -> Notification.builder()
                        .recipient(user)
                        .title(title)
                        .message(message)
                        .type(type)
                        .linkTab(linkTab)
                        .build())
                .toList();
        if (!notifications.isEmpty()) {
            notificationRepository.saveAll(notifications);
        }
    }

    private boolean canReceive(User user, String type) {
        Set<String> codes = user.getRoles().stream()
                .flatMap(role -> role.getPermissions().stream())
                .map(permission -> permission.getCode())
                .collect(Collectors.toSet());
        return switch (type) {
            case "RESERVATION" -> codes.contains("RESERVATION_VIEW") || codes.contains("RESERVATION_MANAGE");
            case "PAYMENT" -> codes.contains("PAYMENT_VIEW") || codes.contains("PAYMENT_MANAGE");
            case "HOUSEKEEPING" -> codes.contains("HOUSEKEEPING_VIEW") || codes.contains("HOUSEKEEPING_MANAGE");
            case "CHAT" -> codes.contains("CHAT_VIEW") || codes.contains("CHAT_MANAGE");
            case "GUEST" -> codes.contains("GUEST_VIEW") || codes.contains("GUEST_MANAGE");
            case "STAFF" -> codes.contains("ROLE_MANAGE_ROLES");
            case "SYSTEM" -> codes.contains("ROLE_MANAGE_ROLES")
                    || codes.contains("DASHBOARD_VIEW")
                    || codes.contains("SETTINGS_VIEW");
            default -> true;
        };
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

    private User requireCurrentUser() {
        User user = currentUser();
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return user;
    }

    private NotificationResponse toResponse(Notification notification) {
        return new NotificationResponse(
                notification.getId(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getType(),
                notification.getLinkTab(),
                notification.getReadAt() != null,
                notification.getCreatedAt());
    }
}
