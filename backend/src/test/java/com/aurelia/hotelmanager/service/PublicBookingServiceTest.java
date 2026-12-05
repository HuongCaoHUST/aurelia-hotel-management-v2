package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.PublicBookingRequest;
import com.aurelia.hotelmanager.dto.request.ReservationRequest;
import com.aurelia.hotelmanager.dto.response.ReservationResponse;
import com.aurelia.hotelmanager.dto.response.ReservationRoomResponse;
import com.aurelia.hotelmanager.model.Guest;
import com.aurelia.hotelmanager.repository.GuestRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PublicBookingServiceTest {

    private static final LocalDate CHECK_IN = LocalDate.of(2026, 12, 10);
    private static final LocalDate CHECK_OUT = LocalDate.of(2026, 12, 12);

    @Mock
    private GuestRepository guestRepository;
    @Mock
    private ReservationService reservationService;
    @Mock
    private EmailService emailService;

    @InjectMocks
    private PublicBookingService service;

    @Test
    void createsGuestAndExpandsRoomQuantities() {
        PublicBookingRequest request = request();
        when(guestRepository.findByEmailIgnoreCase("an@example.com")).thenReturn(Optional.empty());
        when(guestRepository.findFirstByPhone("0912 345 678")).thenReturn(Optional.empty());
        when(guestRepository.save(any(Guest.class))).thenAnswer(invocation -> {
            Guest guest = invocation.getArgument(0);
            guest.setId(10L);
            return guest;
        });
        when(reservationService.create(any(ReservationRequest.class))).thenReturn(response("AUR-TEST"));

        ReservationResponse result = service.create(request);

        assertThat(result.reservationCode()).isEqualTo("AUR-TEST");

        ArgumentCaptor<Guest> guestCaptor = ArgumentCaptor.forClass(Guest.class);
        verify(guestRepository).save(guestCaptor.capture());
        Guest saved = guestCaptor.getValue();
        assertThat(saved.getFirstName()).isEqualTo("Nguyen Van");
        assertThat(saved.getLastName()).isEqualTo("An");
        assertThat(saved.getEmail()).isEqualTo("an@example.com");
        assertThat(saved.getPhone()).isEqualTo("0912 345 678");

        ArgumentCaptor<ReservationRequest> reservationCaptor = ArgumentCaptor.forClass(ReservationRequest.class);
        verify(reservationService).create(reservationCaptor.capture());
        ReservationRequest reservation = reservationCaptor.getValue();
        assertThat(reservation.getGuestId()).isEqualTo(10L);
        assertThat(reservation.getCheckInDate()).isEqualTo(CHECK_IN);
        assertThat(reservation.getCheckOutDate()).isEqualTo(CHECK_OUT);
        assertThat(reservation.getAdultCount()).isEqualTo(2);
        assertThat(reservation.getChildCount()).isZero();
        assertThat(reservation.getRooms()).hasSize(3);
        assertThat(reservation.getRooms()).extracting(room -> room.getRoomTypeId())
                .containsExactly(2L, 2L, 3L);
        assertThat(reservation.getSpecialRequests())
                .isEqualTo("Estimated arrival time: 14:00 | High floor");

        verify(emailService).sendHtmlEmail(
                eq("an@example.com"),
                contains("AUR-TEST"),
                contains("Deluxe"));
    }

    @Test
    void reusesExistingGuestByEmail() {
        PublicBookingRequest request = request();
        Guest existing = guest(5L, "Old", "Name");
        when(guestRepository.findByEmailIgnoreCase("an@example.com")).thenReturn(Optional.of(existing));
        when(guestRepository.save(any(Guest.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(reservationService.create(any(ReservationRequest.class))).thenReturn(response("AUR-EXISTING"));

        service.create(request);

        ArgumentCaptor<ReservationRequest> reservationCaptor = ArgumentCaptor.forClass(ReservationRequest.class);
        verify(reservationService).create(reservationCaptor.capture());
        assertThat(reservationCaptor.getValue().getGuestId()).isEqualTo(5L);
        assertThat(existing.getFirstName()).isEqualTo("Nguyen Van");
        assertThat(existing.getLastName()).isEqualTo("An");
    }

    @Test
    void reusesExistingGuestByPhoneWhenEmailIsNew() {
        PublicBookingRequest request = request();
        Guest existing = guest(6L, "Existing", "Guest");
        when(guestRepository.findByEmailIgnoreCase("an@example.com")).thenReturn(Optional.empty());
        when(guestRepository.findFirstByPhone("0912 345 678")).thenReturn(Optional.of(existing));
        when(guestRepository.save(any(Guest.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(reservationService.create(any(ReservationRequest.class))).thenReturn(response("AUR-PHONE"));

        service.create(request);

        ArgumentCaptor<ReservationRequest> reservationCaptor = ArgumentCaptor.forClass(ReservationRequest.class);
        verify(reservationService).create(reservationCaptor.capture());
        assertThat(reservationCaptor.getValue().getGuestId()).isEqualTo(6L);
        assertThat(existing.getEmail()).isEqualTo("an@example.com");
    }

    @Test
    void emailFailureDoesNotFailTheBooking() {
        PublicBookingRequest request = request();
        when(guestRepository.findByEmailIgnoreCase("an@example.com")).thenReturn(Optional.empty());
        when(guestRepository.findFirstByPhone("0912 345 678")).thenReturn(Optional.empty());
        when(guestRepository.save(any(Guest.class))).thenAnswer(invocation -> {
            Guest guest = invocation.getArgument(0);
            guest.setId(10L);
            return guest;
        });
        when(reservationService.create(any(ReservationRequest.class))).thenReturn(response("AUR-MAIL"));
        doThrow(new RuntimeException("smtp down"))
                .when(emailService).sendHtmlEmail(anyString(), anyString(), anyString());

        ReservationResponse result = service.create(request);

        assertThat(result.reservationCode()).isEqualTo("AUR-MAIL");
    }

    @Test
    void rejectsBlankFullNameBeforeTouchingRepositories() {
        PublicBookingRequest request = request();
        request.setFullName("   ");

        assertThatThrownBy(() -> service.create(request))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        verifyNoInteractions(guestRepository, reservationService, emailService);
    }

    @Test
    void rejectsEmptyRoomList() {
        PublicBookingRequest request = request();
        request.setRooms(List.of());

        assertThatThrownBy(() -> service.create(request))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        verifyNoInteractions(guestRepository, reservationService, emailService);
    }

    @Test
    void rejectsMissingAdultCount() {
        PublicBookingRequest request = request();
        request.setAdultCount(null);

        assertThatThrownBy(() -> service.create(request))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        verifyNoInteractions(guestRepository, reservationService, emailService);
    }

    private PublicBookingRequest request() {
        PublicBookingRequest request = new PublicBookingRequest();
        request.setFullName("Nguyen Van An");
        request.setEmail(" An@Example.com ");
        request.setPhone(" 0912 345 678 ");
        request.setCheckInDate(CHECK_IN);
        request.setCheckOutDate(CHECK_OUT);
        request.setAdultCount(2);
        request.setChildCount(0);
        request.setArrivalTime(" 14:00 ");
        request.setSpecialRequests(" High floor ");
        request.setRooms(List.of(roomItem(2L, 2), roomItem(3L, 1)));
        return request;
    }

    private PublicBookingRequest.PublicRoomItem roomItem(Long roomTypeId, int quantity) {
        PublicBookingRequest.PublicRoomItem item = new PublicBookingRequest.PublicRoomItem();
        item.setRoomTypeId(roomTypeId);
        item.setQuantity(quantity);
        return item;
    }

    private Guest guest(Long id, String firstName, String lastName) {
        Guest guest = Guest.builder().firstName(firstName).lastName(lastName).build();
        guest.setId(id);
        return guest;
    }

    private ReservationResponse response(String code) {
        return new ReservationResponse(
                1L, code, 10L, "Nguyen Van An", "an@example.com", "0912 345 678",
                CHECK_IN, CHECK_OUT, 2, 0, null,
                BigDecimal.valueOf(2_000_000), BigDecimal.ZERO, BigDecimal.valueOf(2_000_000), null,
                null, LocalDateTime.now(),
                List.of(new ReservationRoomResponse(1L, 2L, "Deluxe", null, null, 2,
                        BigDecimal.valueOf(1_000_000), BigDecimal.valueOf(2_000_000))),
                LocalDateTime.now(), LocalDateTime.now());
    }
}
