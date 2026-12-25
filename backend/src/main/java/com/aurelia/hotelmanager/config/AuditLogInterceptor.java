package com.aurelia.hotelmanager.config;

import com.aurelia.hotelmanager.service.AuditLogService;
import com.aurelia.hotelmanager.service.NotificationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.ModelAndView;

import java.util.Locale;

@Component
@RequiredArgsConstructor
public class AuditLogInterceptor implements HandlerInterceptor {

    private final AuditLogService auditLogService;
    private final NotificationService notificationService;

    @Override
    public void postHandle(HttpServletRequest request,
                           HttpServletResponse response,
                           Object handler,
                           ModelAndView modelAndView) {
        String method = request.getMethod().toUpperCase(Locale.ROOT);
        if (!isMutation(method)) {
            return;
        }
        int status = response.getStatus();
        if (status < 200 || status >= 400) {
            return;
        }

        String path = normalizePath(request.getRequestURI());
        if (path.isEmpty() || path.equals("auth/login")) {
            return;
        }
        if (path.equals("notifications") || path.startsWith("notifications/")) {
            return;
        }

        String[] segments = path.split("/");
        String entityType = entityType(segments);
        String entityId = entityId(segments);
        String action = action(method, segments);
        String description = method + " /" + path;
        auditLogService.record(action, entityType, entityId, description, clientIp(request));
        notificationService.notifyRequest(method, segments, entityId);
    }

    private boolean isMutation(String method) {
        return method.equals("POST")
                || method.equals("PUT")
                || method.equals("PATCH")
                || method.equals("DELETE");
    }

    private String normalizePath(String uri) {
        String path = uri == null ? "" : uri;
        while (path.startsWith("/")) {
            path = path.substring(1);
        }
        if (path.startsWith("api/")) {
            path = path.substring(4);
        }
        return path;
    }

    private String entityType(String[] segments) {
        if (segments.length >= 2 && segments[0].equals("auth") && segments[1].equals("staff")) {
            return "STAFF";
        }
        if (segments.length == 0) {
            return "API";
        }
        return switch (segments[0]) {
            case "reservations" -> "RESERVATION";
            case "payments" -> "PAYMENT";
            case "guests" -> "GUEST";
            case "rooms" -> "ROOM";
            case "room-types" -> "ROOM_TYPE";
            case "amenities" -> "AMENITY";
            case "roles", "permissions" -> "ROLE";
            case "settings" -> "SETTINGS";
            case "audit-logs" -> "AUDIT_LOG";
            default -> segments[0].toUpperCase(Locale.ROOT).replace('-', '_');
        };
    }

    private String entityId(String[] segments) {
        for (int index = 1; index < segments.length; index++) {
            if (segments[index].matches("\\d+")) {
                return segments[index];
            }
        }
        return null;
    }

    private String action(String method, String[] segments) {
        String last = segments.length == 0 ? "" : segments[segments.length - 1].toLowerCase(Locale.ROOT);
        return switch (last) {
            case "cancel" -> "CANCEL";
            case "confirm" -> "CONFIRM";
            case "check-in" -> "CHECK_IN";
            case "check-out" -> "CHECK_OUT";
            case "refund" -> "REFUND";
            case "mark-paid" -> "MARK_PAID";
            case "permissions" -> "PERMISSION_UPDATE";
            case "status" -> "STATUS_UPDATE";
            case "avatar" -> "AVATAR_UPDATE";
            case "bulk" -> "BULK_CREATE";
            case "test" -> "TEST";
            default -> switch (method) {
                case "POST" -> "CREATE";
                case "PUT", "PATCH" -> "UPDATE";
                case "DELETE" -> "DELETE";
                default -> method;
            };
        };
    }

    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
