package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.response.AvailabilityResponse;
import com.aurelia.hotelmanager.model.ReservationRoom;
import com.aurelia.hotelmanager.model.Room;
import com.aurelia.hotelmanager.model.RoomStatus;
import com.aurelia.hotelmanager.model.RoomType;
import com.aurelia.hotelmanager.model.RoomTypeStatus;
import com.aurelia.hotelmanager.repository.GuestRepository;
import com.aurelia.hotelmanager.repository.PaymentRepository;
import com.aurelia.hotelmanager.repository.ReservationRepository;
import com.aurelia.hotelmanager.repository.ReservationRoomRepository;
import com.aurelia.hotelmanager.repository.RoomPhotoRepository;
import com.aurelia.hotelmanager.repository.RoomRepository;
import com.aurelia.hotelmanager.repository.RoomTypeRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReservationServiceTest {

    private static final LocalDate CHECK_IN = LocalDate.of(2026, 12, 10);
    private static final LocalDate CHECK_OUT = LocalDate.of(2026, 12, 12);

    @Mock
    private ReservationRepository reservationRepository;
    @Mock
    private ReservationRoomRepository reservationRoomRepository;
    @Mock
    private GuestRepository guestRepository;
    @Mock
    private RoomTypeRepository roomTypeRepository;
    @Mock
    private RoomRepository roomRepository;
    @Mock
    private RoomPhotoRepository roomPhotoRepository;
    @Mock
    private PaymentRepository paymentRepository;
    @Mock
    private HousekeepingService housekeepingService;
    @Mock
    private ReservationRealtimeHandler reservationRealtimeHandler;

    @InjectMocks
    private ReservationService service;

    @Test
    void availabilityIncludesOnlyTypesThatFitTheGuests() {
        RoomType standard = roomType(1L, "Standard", 2, RoomTypeStatus.ACTIVE);
        RoomType family = roomType(2L, "Family Suite", 4, RoomTypeStatus.ACTIVE);
        when(roomTypeRepository.findAll(any(Sort.class))).thenReturn(List.of(standard, family));
        when(roomRepository.findAllByRoomTypeId(anyLong())).thenReturn(List.of(room(RoomStatus.AVAILABLE)));
        when(reservationRoomRepository.findOverlappingByRoomType(anyLong(), eq(CHECK_IN), eq(CHECK_OUT), eq(-1L), any()))
                .thenReturn(List.of());

        List<AvailabilityResponse> result = service.availability(CHECK_IN, CHECK_OUT, 4);

        assertThat(result).extracting(AvailabilityResponse::roomTypeName).containsExactly("Family Suite");
    }

    @Test
    void availabilityIncludesAllActiveTypesWhenGuestsIsMissing() {
        RoomType standard = roomType(1L, "Standard", 2, RoomTypeStatus.ACTIVE);
        RoomType family = roomType(2L, "Family Suite", 4, RoomTypeStatus.ACTIVE);
        when(roomTypeRepository.findAll(any(Sort.class))).thenReturn(List.of(standard, family));
        when(roomRepository.findAllByRoomTypeId(anyLong())).thenReturn(List.of(room(RoomStatus.AVAILABLE)));
        when(reservationRoomRepository.findOverlappingByRoomType(anyLong(), eq(CHECK_IN), eq(CHECK_OUT), eq(-1L), any()))
                .thenReturn(List.of());

        List<AvailabilityResponse> result = service.availability(CHECK_IN, CHECK_OUT, null);

        assertThat(result).extracting(AvailabilityResponse::roomTypeName)
                .containsExactly("Standard", "Family Suite");
    }

    @Test
    void availabilityExcludesInactiveRoomTypes() {
        RoomType active = roomType(1L, "Standard", 2, RoomTypeStatus.ACTIVE);
        RoomType inactive = roomType(2L, "Old Wing", 2, RoomTypeStatus.INACTIVE);
        when(roomTypeRepository.findAll(any(Sort.class))).thenReturn(List.of(active, inactive));
        when(roomRepository.findAllByRoomTypeId(1L)).thenReturn(List.of(room(RoomStatus.AVAILABLE)));
        when(reservationRoomRepository.findOverlappingByRoomType(eq(1L), eq(CHECK_IN), eq(CHECK_OUT), eq(-1L), any()))
                .thenReturn(List.of());

        List<AvailabilityResponse> result = service.availability(CHECK_IN, CHECK_OUT, 2);

        assertThat(result).extracting(AvailabilityResponse::roomTypeName).containsExactly("Standard");
    }

    @Test
    void availabilityCountsOnlySellableRooms() {
        RoomType standard = roomType(1L, "Standard", 2, RoomTypeStatus.ACTIVE);
        when(roomTypeRepository.findAll(any(Sort.class))).thenReturn(List.of(standard));
        when(roomRepository.findAllByRoomTypeId(1L)).thenReturn(List.of(
                room(RoomStatus.AVAILABLE),
                room(RoomStatus.CLEANING),
                room(RoomStatus.RESERVED),
                room(RoomStatus.OCCUPIED),
                room(RoomStatus.MAINTENANCE),
                room(RoomStatus.OUT_OF_SERVICE)));
        when(reservationRoomRepository.findOverlappingByRoomType(eq(1L), eq(CHECK_IN), eq(CHECK_OUT), eq(-1L), any()))
                .thenReturn(List.of());

        AvailabilityResponse response = service.availability(CHECK_IN, CHECK_OUT, 2).get(0);

        assertThat(response.totalRooms()).isEqualTo(4);
        assertThat(response.availableRooms()).isEqualTo(4);
    }

    @Test
    void availabilitySubtractsOverlappingReservations() {
        RoomType standard = roomType(1L, "Standard", 2, RoomTypeStatus.ACTIVE);
        when(roomTypeRepository.findAll(any(Sort.class))).thenReturn(List.of(standard));
        when(roomRepository.findAllByRoomTypeId(1L)).thenReturn(List.of(
                room(RoomStatus.AVAILABLE), room(RoomStatus.AVAILABLE), room(RoomStatus.AVAILABLE),
                room(RoomStatus.AVAILABLE), room(RoomStatus.AVAILABLE)));
        when(reservationRoomRepository.findOverlappingByRoomType(eq(1L), eq(CHECK_IN), eq(CHECK_OUT), eq(-1L), any()))
                .thenReturn(List.of(mock(ReservationRoom.class), mock(ReservationRoom.class)));

        AvailabilityResponse response = service.availability(CHECK_IN, CHECK_OUT, 2).get(0);

        assertThat(response.totalRooms()).isEqualTo(5);
        assertThat(response.bookedRooms()).isEqualTo(2);
        assertThat(response.availableRooms()).isEqualTo(3);
    }

    @Test
    void availabilityNeverReturnsNegativeRooms() {
        RoomType standard = roomType(1L, "Standard", 2, RoomTypeStatus.ACTIVE);
        when(roomTypeRepository.findAll(any(Sort.class))).thenReturn(List.of(standard));
        when(roomRepository.findAllByRoomTypeId(1L)).thenReturn(List.of(room(RoomStatus.AVAILABLE)));
        when(reservationRoomRepository.findOverlappingByRoomType(eq(1L), eq(CHECK_IN), eq(CHECK_OUT), eq(-1L), any()))
                .thenReturn(List.of(mock(ReservationRoom.class), mock(ReservationRoom.class), mock(ReservationRoom.class)));

        AvailabilityResponse response = service.availability(CHECK_IN, CHECK_OUT, 2).get(0);

        assertThat(response.availableRooms()).isZero();
    }

    @Test
    void availabilityReturnsZeroWhenTypeHasNoRooms() {
        RoomType standard = roomType(1L, "Standard", 2, RoomTypeStatus.ACTIVE);
        when(roomTypeRepository.findAll(any(Sort.class))).thenReturn(List.of(standard));
        when(roomRepository.findAllByRoomTypeId(1L)).thenReturn(List.of());
        when(reservationRoomRepository.findOverlappingByRoomType(eq(1L), eq(CHECK_IN), eq(CHECK_OUT), eq(-1L), any()))
                .thenReturn(List.of());

        AvailabilityResponse response = service.availability(CHECK_IN, CHECK_OUT, 2).get(0);

        assertThat(response.totalRooms()).isZero();
        assertThat(response.bookedRooms()).isZero();
        assertThat(response.availableRooms()).isZero();
    }

    @Test
    void availabilityRejectsInvalidStay() {
        assertThatThrownBy(() -> service.availability(CHECK_IN, CHECK_IN, 2))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        assertThatThrownBy(() -> service.availability(CHECK_OUT, CHECK_IN, 2))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    private RoomType roomType(Long id, String name, int maxOccupancy, RoomTypeStatus status) {
        RoomType roomType = RoomType.builder()
                .name(name)
                .maxOccupancy(maxOccupancy)
                .basePrice(BigDecimal.valueOf(1_000_000))
                .status(status)
                .build();
        roomType.setId(id);
        return roomType;
    }

    private Room room(RoomStatus status) {
        return Room.builder().status(status).build();
    }
}
