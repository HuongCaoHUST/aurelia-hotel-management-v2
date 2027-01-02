package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.PublicBookingRequest;
import com.aurelia.hotelmanager.dto.request.ReservationRequest;
import com.aurelia.hotelmanager.dto.request.ReservationRoomRequest;
import com.aurelia.hotelmanager.dto.response.PublicReservationStatusResponse;
import com.aurelia.hotelmanager.dto.response.ReservationResponse;
import com.aurelia.hotelmanager.dto.response.ReservationRoomResponse;
import com.aurelia.hotelmanager.model.Guest;
import com.aurelia.hotelmanager.model.Reservation;
import com.aurelia.hotelmanager.model.ReservationRoom;
import com.aurelia.hotelmanager.repository.GuestRepository;
import com.aurelia.hotelmanager.repository.ReservationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class PublicBookingService {

    private static final DateTimeFormatter EMAIL_DATE = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);

    private final GuestRepository guestRepository;
    private final ReservationRepository reservationRepository;
    private final ReservationService reservationService;
    private final EmailService emailService;

    @Transactional
    public ReservationResponse create(PublicBookingRequest request) {
        if (request.getRooms() == null || request.getRooms().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least one room is required");
        }
        if (request.getAdultCount() == null || request.getAdultCount() < 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least one adult is required");
        }

        String fullName = normalizeRequired(request.getFullName(), "Full name is required");
        String email = normalizeRequired(request.getEmail(), "Email is required").toLowerCase(Locale.ROOT);
        String phone = normalizeRequired(request.getPhone(), "Phone is required");

        Guest guest = guestRepository.findByEmailIgnoreCase(email)
                .or(() -> guestRepository.findFirstByPhone(phone))
                .orElseGet(Guest::new);
        applyGuestDetails(guest, fullName, email, phone);
        Guest savedGuest = guestRepository.save(guest);

        ReservationRequest reservationRequest = new ReservationRequest();
        reservationRequest.setGuestId(savedGuest.getId());
        reservationRequest.setCheckInDate(request.getCheckInDate());
        reservationRequest.setCheckOutDate(request.getCheckOutDate());
        reservationRequest.setAdultCount(request.getAdultCount());
        reservationRequest.setChildCount(request.getChildCount() == null ? 0 : request.getChildCount());
        reservationRequest.setRooms(expandRooms(request.getRooms()));
        reservationRequest.setSpecialRequests(buildNotes(request.getArrivalTime(), request.getSpecialRequests()));

        ReservationResponse response = reservationService.create(reservationRequest);
        sendConfirmationEmail(savedGuest, response);
        return response;
    }

    @Transactional(readOnly = true)
    public PublicReservationStatusResponse status(String reservationCode, String email) {
        Reservation reservation = reservationRepository.findByReservationCodeAndGuest_EmailIgnoreCase(
                        reservationCode, email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Reservation not found"));
        String roomNumbers = reservation.getRooms().stream()
                .map(ReservationRoom::getRoom)
                .filter(room -> room != null && room.getRoomNumber() != null)
                .map(room -> room.getRoomNumber())
                .distinct()
                .collect(Collectors.joining(", "));
        return new PublicReservationStatusResponse(
                reservation.getReservationCode(), reservation.getStatus(), roomNumbers);
    }

    private void applyGuestDetails(Guest guest, String fullName, String email, String phone) {
        int lastSpace = fullName.lastIndexOf(' ');
        if (lastSpace > 0) {
            guest.setFirstName(fullName.substring(0, lastSpace).trim());
            guest.setLastName(fullName.substring(lastSpace + 1).trim());
        } else {
            guest.setFirstName(fullName);
            guest.setLastName("");
        }
        guest.setEmail(email);
        guest.setPhone(phone);
    }

    private List<ReservationRoomRequest> expandRooms(List<PublicBookingRequest.PublicRoomItem> rooms) {
        List<ReservationRoomRequest> result = new ArrayList<>();
        for (PublicBookingRequest.PublicRoomItem item : rooms) {
            int quantity = item.getQuantity() == null ? 1 : item.getQuantity();
            for (int index = 0; index < quantity; index++) {
                ReservationRoomRequest room = new ReservationRoomRequest();
                room.setRoomTypeId(item.getRoomTypeId());
                result.add(room);
            }
        }
        return result;
    }

    private String buildNotes(String arrivalTime, String specialRequests) {
        StringBuilder notes = new StringBuilder();
        if (arrivalTime != null && !arrivalTime.isBlank()) {
            notes.append("Estimated arrival time: ").append(arrivalTime.trim());
        }
        if (specialRequests != null && !specialRequests.isBlank()) {
            if (notes.length() > 0) notes.append(" | ");
            notes.append(specialRequests.trim());
        }
        return notes.length() == 0 ? null : notes.toString();
    }

    private void sendConfirmationEmail(Guest guest, ReservationResponse reservation) {
        if (guest.getEmail() == null || guest.getEmail().isBlank()) return;
        try {
            String subject = "Booking confirmed – " + reservation.reservationCode();
            emailService.sendHtmlEmail(guest.getEmail(), subject, buildEmailHtml(guest, reservation));
        } catch (RuntimeException exception) {
            log.warn("Could not send booking confirmation email to {}: {}", guest.getEmail(), exception.getMessage());
        }
    }

    private String buildEmailHtml(Guest guest, ReservationResponse reservation) {
        String rooms = "";
        if (reservation.rooms() != null && !reservation.rooms().isEmpty()) {
            Map<String, Long> counts = reservation.rooms().stream()
                    .collect(Collectors.groupingBy(
                            ReservationRoomResponse::roomTypeName,
                            LinkedHashMap::new,
                            Collectors.counting()));
            rooms = counts.entrySet().stream()
                    .map(entry -> escape(entry.getKey()) + " × " + entry.getValue())
                    .collect(Collectors.joining("<br>"));
        }
        String name = guest.getFirstName() == null || guest.getFirstName().isBlank()
                ? "guest"
                : escape(guest.getFirstName());
        return "<div style=\"font-family:Arial,sans-serif;color:#252321;line-height:1.6\">"
                + "<h2 style=\"font-family:Georgia,serif;margin-bottom:8px\">Thank you for choosing Aurelia Hotel!</h2>"
                + "<p>Dear " + name + ", your booking has been recorded.</p>"
                + "<p><strong>Confirmation code:</strong> " + escape(reservation.reservationCode()) + "</p>"
                + "<p><strong>Check-in:</strong> " + EMAIL_DATE.format(reservation.checkInDate())
                + "<br><strong>Check-out:</strong> " + EMAIL_DATE.format(reservation.checkOutDate()) + "</p>"
                + "<p><strong>Rooms:</strong><br>" + rooms + "</p>"
                + "<p><strong>Total:</strong> " + formatMoney(reservation.totalAmount())
                + "<br><small>Payment is made directly at the hotel upon check-in.</small></p>"
                + "<p>We look forward to welcoming you.</p></div>";
    }

    private String formatMoney(BigDecimal amount) {
        if (amount == null) return "—";
        return NumberFormat.getNumberInstance(Locale.US).format(amount) + " VND";
    }

    private String normalizeRequired(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
        return value.trim();
    }

    private String escape(String value) {
        if (value == null) return "";
        return value.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}
