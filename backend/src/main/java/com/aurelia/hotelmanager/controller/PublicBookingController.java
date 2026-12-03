package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.request.ReservationRequest;
import com.aurelia.hotelmanager.dto.request.ReservationRoomRequest;
import com.aurelia.hotelmanager.dto.response.AvailabilityResponse;
import com.aurelia.hotelmanager.dto.response.ReservationResponse;
import com.aurelia.hotelmanager.model.Guest;
import com.aurelia.hotelmanager.repository.GuestRepository;
import com.aurelia.hotelmanager.service.ReservationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/public/booking")
@RequiredArgsConstructor
public class PublicBookingController {

    private final ReservationService reservationService;
    private final GuestRepository guestRepository;

    @GetMapping("/availability")
    public List<AvailabilityResponse> getAvailability(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkIn,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkOut) {
        // Truyền guests = null để trả về tất cả hạng phòng đang mở bán,
        // giúp khách có thể ghép nhiều phòng cho đoàn đông người
        return reservationService.availability(checkIn, checkOut, null);
    }

    @PostMapping("/reservations")
    @ResponseStatus(HttpStatus.CREATED)
    public ReservationResponse createPublicReservation(@Valid @RequestBody PublicBookingRequest request) {
        Guest guest = findOrCreateGuest(request);

        List<ReservationRoomRequest> roomRequests = new ArrayList<>();
        for (PublicRoomItem item : request.getRooms()) {
            for (int i = 0; i < item.getQuantity(); i++) {
                ReservationRoomRequest roomReq = new ReservationRoomRequest();
                roomReq.setRoomTypeId(item.getRoomTypeId());
                roomRequests.add(roomReq);
            }
        }

        StringBuilder notes = new StringBuilder();
        if (request.getArrivalTime() != null && !request.getArrivalTime().isBlank()) {
            notes.append("Giờ nhận phòng dự kiến: ").append(request.getArrivalTime().trim());
        }
        if (request.getSpecialRequests() != null && !request.getSpecialRequests().isBlank()) {
            if (!notes.isEmpty()) notes.append(" | ");
            notes.append(request.getSpecialRequests().trim());
        }

        ReservationRequest reservationRequest = new ReservationRequest();
        reservationRequest.setGuestId(guest.getId());
        reservationRequest.setCheckInDate(request.getCheckInDate());
        reservationRequest.setCheckOutDate(request.getCheckOutDate());
        reservationRequest.setAdultCount(request.getAdultCount());
        reservationRequest.setChildCount(request.getChildCount() == null ? 0 : request.getChildCount());
        reservationRequest.setRooms(roomRequests);
        reservationRequest.setSpecialRequests(notes.isEmpty() ? null : notes.toString());

        return reservationService.create(reservationRequest);
    }

    private Guest findOrCreateGuest(PublicBookingRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        String phone = request.getPhone().trim();
        String fullName = request.getFullName().trim();

        String firstName = fullName;
        String lastName = "";
        int lastSpace = fullName.lastIndexOf(' ');
        if (lastSpace > 0) {
            firstName = fullName.substring(0, lastSpace).trim();
            lastName = fullName.substring(lastSpace + 1).trim();
        }

        Guest guest = guestRepository.findAll().stream()
                .filter(g -> (g.getEmail() != null && g.getEmail().equalsIgnoreCase(email))
                        || (g.getPhone() != null && g.getPhone().equals(phone)))
                .findFirst()
                .orElseGet(Guest::new);

        guest.setFirstName(firstName);
        guest.setLastName(lastName);
        guest.setEmail(email);
        guest.setPhone(phone);
        return guestRepository.save(guest);
    }

    @Data
    public static class PublicBookingRequest {
        @NotBlank(message = "Vui lòng nhập họ và tên")
        private String fullName;

        @NotBlank(message = "Vui lòng nhập email")
        @Email(message = "Email không hợp lệ")
        private String email;

        @NotBlank(message = "Vui lòng nhập số điện thoại")
        private String phone;

        private String arrivalTime;
        private String specialRequests;

        @NotNull
        private LocalDate checkInDate;

        @NotNull
        private LocalDate checkOutDate;

        @NotNull
        @Min(1)
        private Integer adultCount;

        @Min(0)
        private Integer childCount = 0;

        @Valid
        @NotEmpty(message = "Vui lòng chọn ít nhất 1 phòng")
        private List<PublicRoomItem> rooms;
    }

    @Data
    public static class PublicRoomItem {
        @NotNull
        private Long roomTypeId;

        @NotNull
        @Min(1)
        private Integer quantity;
    }
}