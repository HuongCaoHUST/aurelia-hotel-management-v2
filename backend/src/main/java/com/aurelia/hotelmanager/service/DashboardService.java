package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.response.DashboardActivityResponse;
import com.aurelia.hotelmanager.dto.response.DashboardArrivalResponse;
import com.aurelia.hotelmanager.dto.response.DashboardDayPointResponse;
import com.aurelia.hotelmanager.dto.response.DashboardSummaryResponse;
import com.aurelia.hotelmanager.model.AuditLog;
import com.aurelia.hotelmanager.model.HousekeepingTaskStatus;
import com.aurelia.hotelmanager.model.Payment;
import com.aurelia.hotelmanager.model.PaymentStatus;
import com.aurelia.hotelmanager.model.Reservation;
import com.aurelia.hotelmanager.model.ReservationRoom;
import com.aurelia.hotelmanager.model.ReservationStatus;
import com.aurelia.hotelmanager.model.RoomStatus;
import com.aurelia.hotelmanager.repository.AuditLogRepository;
import com.aurelia.hotelmanager.repository.HousekeepingTaskRepository;
import com.aurelia.hotelmanager.repository.PaymentRepository;
import com.aurelia.hotelmanager.repository.ReservationRepository;
import com.aurelia.hotelmanager.repository.RoomRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardService {

    private static final ZoneId HOTEL_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DAY_LABEL = DateTimeFormatter.ofPattern("EEE", Locale.ENGLISH);

    private final ReservationRepository reservationRepository;
    private final RoomRepository roomRepository;
    private final HousekeepingTaskRepository housekeepingTaskRepository;
    private final PaymentRepository paymentRepository;
    private final AuditLogRepository auditLogRepository;

    public DashboardSummaryResponse summary() {
        LocalDate today = LocalDate.now(HOTEL_ZONE);
        List<Reservation> reservations = reservationRepository.findAll();
        List<Payment> payments = paymentRepository.findAllByOrderByCreatedAtDesc();

        long totalRooms = roomRepository.count();
        long occupiedRooms = roomRepository.findAllByStatus(RoomStatus.OCCUPIED).size();
        long availableRooms = roomRepository.findAllByStatus(RoomStatus.AVAILABLE).size();
        int occupancyRate = totalRooms == 0
                ? 0
                : (int) Math.min(100, Math.round(occupiedRooms * 100.0 / totalRooms));

        List<Reservation> arrivals = reservations.stream()
                .filter(reservation -> today.equals(reservation.getCheckInDate()))
                .filter(reservation -> reservation.getStatus() != ReservationStatus.CANCELLED
                        && reservation.getStatus() != ReservationStatus.NO_SHOW)
                .sorted(Comparator
                        .comparing((Reservation reservation) -> arrivalStatusOrder(reservation.getStatus()))
                        .thenComparing(reservation -> reservation.getGuest().getFirstName(),
                                String.CASE_INSENSITIVE_ORDER))
                .toList();

        long stillToCheckIn = arrivals.stream()
                .filter(reservation -> reservation.getStatus() != ReservationStatus.CHECKED_IN
                        && reservation.getStatus() != ReservationStatus.CHECKED_OUT)
                .count();

        BigDecimal revenueToday = paidRevenue(payments, today);
        BigDecimal revenueMonth = paidRevenueForMonth(payments, YearMonth.from(today));

        List<DashboardDayPointResponse> occupancyWeek = java.util.stream.IntStream.rangeClosed(0, 6)
                .mapToObj(offset -> today.minusDays(6L - offset))
                .map(date -> new DashboardDayPointResponse(
                        DAY_LABEL.format(date),
                        date,
                        occupancyForDate(reservations, date, totalRooms)))
                .toList();

        List<DashboardActivityResponse> recentActivity = auditLogRepository
                .findTop500ByOrderByCreatedAtDesc()
                .stream()
                .limit(6)
                .map(this::toActivity)
                .toList();

        List<DashboardArrivalResponse> arrivalsTodayList = arrivals.stream()
                .map(this::toArrival)
                .toList();

        long openTasks = housekeepingTaskRepository.findAll().stream()
                .filter(task -> task.getStatus() != HousekeepingTaskStatus.DONE)
                .count();

        return new DashboardSummaryResponse(
                arrivals.size(),
                stillToCheckIn,
                occupancyRate,
                occupiedRooms,
                availableRooms,
                totalRooms,
                openTasks,
                revenueToday,
                revenueMonth,
                occupancyWeek,
                recentActivity,
                arrivalsTodayList);
    }

    private int occupancyForDate(List<Reservation> reservations, LocalDate date, long totalRooms) {
        if (totalRooms == 0) {
            return 0;
        }
        long bookedRooms = reservations.stream()
                .filter(reservation -> reservation.getStatus() != ReservationStatus.CANCELLED
                        && reservation.getStatus() != ReservationStatus.NO_SHOW)
                .filter(reservation -> !reservation.getCheckInDate().isAfter(date)
                        && reservation.getCheckOutDate().isAfter(date))
                .mapToLong(reservation -> reservation.getRooms().size())
                .sum();
        return (int) Math.min(100, Math.round(bookedRooms * 100.0 / totalRooms));
    }

    private BigDecimal paidRevenue(List<Payment> payments, LocalDate date) {
        return payments.stream()
                .filter(payment -> payment.getStatus() == PaymentStatus.PAID)
                .filter(payment -> payment.getPaidAt() != null
                        && payment.getPaidAt().toLocalDate().equals(date))
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private BigDecimal paidRevenueForMonth(List<Payment> payments, YearMonth month) {
        return payments.stream()
                .filter(payment -> payment.getStatus() == PaymentStatus.PAID)
                .filter(payment -> payment.getPaidAt() != null
                        && YearMonth.from(payment.getPaidAt()).equals(month))
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private DashboardArrivalResponse toArrival(Reservation reservation) {
        String guestName = (reservation.getGuest().getFirstName() + " "
                + reservation.getGuest().getLastName()).trim();
        String roomNumbers = reservation.getRooms().stream()
                .map(this::roomLabel)
                .filter(value -> value != null && !value.isBlank())
                .distinct()
                .reduce((first, second) -> first + ", " + second)
                .orElse("Unassigned");
        int nights = (int) Math.max(1, ChronoUnit.DAYS.between(
                reservation.getCheckInDate(), reservation.getCheckOutDate()));
        int guests = (reservation.getAdultCount() == null ? 0 : reservation.getAdultCount())
                + (reservation.getChildCount() == null ? 0 : reservation.getChildCount());
        return new DashboardArrivalResponse(
                reservation.getId(),
                reservation.getReservationCode(),
                guestName,
                initials(guestName),
                roomNumbers,
                nights,
                guests,
                reservation.getStatus().name());
    }

    private String roomLabel(ReservationRoom reservationRoom) {
        if (reservationRoom.getRoom() != null && reservationRoom.getRoom().getRoomNumber() != null) {
            return reservationRoom.getRoom().getRoomNumber();
        }
        return reservationRoom.getRoomType() == null ? null : reservationRoom.getRoomType().getName();
    }

    private DashboardActivityResponse toActivity(AuditLog log) {
        String entity = entityLabel(log.getEntityType());
        String action = actionLabel(log.getAction());
        String title = entity == null ? "Activity" : capitalize(entity) + " " + action;
        String detail = log.getDescription() == null ? "" : log.getDescription();
        if (log.getActorName() != null && !log.getActorName().isBlank()) {
            detail = detail.isBlank() ? log.getActorName() : detail + " · " + log.getActorName();
        }
        return new DashboardActivityResponse(
                log.getId(),
                title,
                detail,
                tone(log.getAction()),
                log.getCreatedAt());
    }

    private int arrivalStatusOrder(ReservationStatus status) {
        return switch (status) {
            case PENDING -> 0;
            case CONFIRMED -> 1;
            case CHECKED_IN -> 2;
            default -> 3;
        };
    }

    private String entityLabel(String entityType) {
        if (entityType == null) {
            return null;
        }
        return switch (entityType) {
            case "RESERVATION" -> "reservation";
            case "PAYMENT" -> "payment";
            case "GUEST" -> "guest";
            case "ROOM" -> "room";
            case "ROOM_TYPE" -> "room type";
            case "STAFF" -> "staff account";
            case "ROLE" -> "role";
            case "HOUSEKEEPING" -> "housekeeping task";
            case "SETTINGS" -> "settings";
            case "AUDIT_LOG" -> "audit log";
            case "SESSION" -> "session";
            default -> entityType.toLowerCase(Locale.ROOT).replace('_', ' ');
        };
    }

    private String actionLabel(String action) {
        if (action == null) {
            return "updated";
        }
        return switch (action) {
            case "CREATE" -> "created";
            case "UPDATE" -> "updated";
            case "DELETE" -> "deleted";
            case "CONFIRM" -> "confirmed";
            case "CHECK_IN" -> "checked in";
            case "CHECK_OUT" -> "checked out";
            case "CANCEL" -> "cancelled";
            case "REFUND" -> "refunded";
            case "MARK_PAID" -> "marked paid";
            case "PERMISSION_UPDATE" -> "permissions updated";
            case "STATUS_UPDATE" -> "status updated";
            case "AVATAR_UPDATE" -> "avatar updated";
            case "LOGIN" -> "signed in";
            case "LOGIN_FAILED" -> "failed sign-in";
            default -> action.toLowerCase(Locale.ROOT).replace('_', ' ');
        };
    }

    private String tone(String action) {
        if (action == null) {
            return "gold";
        }
        return switch (action) {
            case "DELETE", "CANCEL", "REFUND", "LOGIN_FAILED" -> "rose";
            case "CREATE", "CONFIRM", "CHECK_IN", "MARK_PAID", "LOGIN" -> "teal";
            case "UPDATE", "STATUS_UPDATE", "PERMISSION_UPDATE", "AVATAR_UPDATE", "CHECK_OUT" -> "blue";
            default -> "gold";
        };
    }

    private String capitalize(String value) {
        if (value == null || value.isBlank()) {
            return value;
        }
        return value.substring(0, 1).toUpperCase(Locale.ROOT) + value.substring(1);
    }

    private String initials(String name) {
        String value = String.valueOf(name == null ? "" : name);
        String initials = java.util.Arrays.stream(value.split("\\s+"))
                .filter(part -> !part.isBlank())
                .map(part -> part.substring(0, 1))
                .limit(2)
                .reduce("", String::concat)
                .toUpperCase(Locale.ROOT);
        return initials.isBlank() ? "G" : initials;
    }
}
