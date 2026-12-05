package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.GuestRequest;
import com.aurelia.hotelmanager.dto.response.GuestResponse;
import com.aurelia.hotelmanager.dto.response.PageResponse;
import com.aurelia.hotelmanager.mapper.GuestMapper;
import com.aurelia.hotelmanager.model.Guest;
import com.aurelia.hotelmanager.repository.GuestRepository;
import com.aurelia.hotelmanager.repository.ReservationRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GuestServiceTest {

    @Mock
    private GuestRepository guestRepository;
    @Mock
    private ReservationRepository reservationRepository;
    @Mock
    private GuestMapper guestMapper;

    @InjectMocks
    private GuestService service;

    @Test
    void getReturnsMappedGuest() {
        Guest guest = guest(1L, "Alice", "Nguyen");
        when(guestRepository.findById(1L)).thenReturn(Optional.of(guest));
        when(reservationRepository.countByGuestId(1L)).thenReturn(3L);
        when(guestMapper.toResponse(guest, 3L)).thenReturn(response(1L, "Alice Nguyen"));

        GuestResponse result = service.get(1L);

        assertThat(result.fullName()).isEqualTo("Alice Nguyen");
    }

    @Test
    void getThrowsNotFoundWhenMissing() {
        when(guestRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.get(99L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void createTrimsAndNormalizesFields() {
        GuestRequest request = request("  John  ", "  Doe ", "  John@Example.COM ");
        when(guestRepository.findByEmailIgnoreCase("John@Example.COM")).thenReturn(Optional.empty());
        when(guestRepository.save(any(Guest.class))).thenAnswer(invocation -> {
            Guest saved = invocation.getArgument(0);
            saved.setId(5L);
            return saved;
        });
        when(guestMapper.toResponse(any(Guest.class), anyLong())).thenReturn(response(5L, "John Doe"));

        service.create(request);

        ArgumentCaptor<Guest> captor = ArgumentCaptor.forClass(Guest.class);
        verify(guestRepository).save(captor.capture());
        Guest saved = captor.getValue();
        assertThat(saved.getFirstName()).isEqualTo("John");
        assertThat(saved.getLastName()).isEqualTo("Doe");
        assertThat(saved.getEmail()).isEqualTo("john@example.com");
        assertThat(saved.getPhone()).isNull();
        assertThat(saved.getIdentityNumber()).isNull();
    }

    @Test
    void createRejectsDuplicateEmail() {
        GuestRequest request = request("John", "Doe", "john@example.com");
        Guest existing = guest(9L, "Other", "Guest");
        when(guestRepository.findByEmailIgnoreCase("john@example.com")).thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> service.create(request))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void createRejectsDuplicateIdentityNumber() {
        GuestRequest request = request("John", "Doe", null);
        request.setIdentityNumber("ID-123");
        when(guestRepository.existsByIdentityNumber("ID-123")).thenReturn(true);

        assertThatThrownBy(() -> service.create(request))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void createRejectsBlankName() {
        GuestRequest request = request("   ", "Doe", null);

        assertThatThrownBy(() -> service.create(request))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void updateAppliesNewValues() {
        Guest existing = guest(1L, "Old", "Name");
        when(guestRepository.findById(1L)).thenReturn(Optional.of(existing));
        when(guestRepository.findByEmailIgnoreCase("NEW@Example.com")).thenReturn(Optional.empty());
        when(guestRepository.save(any(Guest.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(guestMapper.toResponse(any(Guest.class), anyLong())).thenReturn(response(1L, "New Name"));

        GuestRequest request = request(" New ", " Name ", " NEW@Example.com ");
        service.update(1L, request);

        assertThat(existing.getFirstName()).isEqualTo("New");
        assertThat(existing.getLastName()).isEqualTo("Name");
        assertThat(existing.getEmail()).isEqualTo("new@example.com");
    }

    @Test
    void deleteRejectsGuestLinkedToReservation() {
        Guest guest = guest(1L, "Alice", "Nguyen");
        when(guestRepository.findById(1L)).thenReturn(Optional.of(guest));
        when(reservationRepository.existsByGuestId(1L)).thenReturn(true);

        assertThatThrownBy(() -> service.delete(1L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void deleteRemovesUnlinkedGuest() {
        Guest guest = guest(1L, "Alice", "Nguyen");
        when(guestRepository.findById(1L)).thenReturn(Optional.of(guest));
        when(reservationRepository.existsByGuestId(1L)).thenReturn(false);

        service.delete(1L);

        verify(guestRepository).delete(guest);
    }

    @Test
    void listFiltersByQueryAndPaginates() {
        Guest alice = guest(1L, "Alice", "Nguyen");
        alice.setEmail("alice@example.com");
        Guest bob = guest(2L, "Bob", "Tran");
        bob.setEmail("bob@example.com");
        when(guestRepository.findAll(any(Sort.class))).thenReturn(List.of(alice, bob));
        when(reservationRepository.countByGuestId(1L)).thenReturn(2L);
        when(guestMapper.toResponse(any(Guest.class), anyLong()))
                .thenAnswer(invocation -> {
                    Guest guest = invocation.getArgument(0);
                    return response(guest.getId(), guest.getFirstName() + " " + guest.getLastName());
                });

        PageResponse<GuestResponse> page = service.list("ali", 0, 20);

        assertThat(page.items()).hasSize(1);
        assertThat(page.items().get(0).fullName()).isEqualTo("Alice Nguyen");
    }

    private Guest guest(Long id, String firstName, String lastName) {
        Guest guest = Guest.builder().firstName(firstName).lastName(lastName).build();
        guest.setId(id);
        return guest;
    }

    private GuestRequest request(String firstName, String lastName, String email) {
        GuestRequest request = new GuestRequest();
        request.setFirstName(firstName);
        request.setLastName(lastName);
        request.setEmail(email);
        return request;
    }

    private GuestResponse response(Long id, String fullName) {
        return new GuestResponse(id, "First", "Last", fullName, null, null, null,
                null, null, null, null, 0L, null, null);
    }
}
