package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.RoomTypeRequest;
import com.aurelia.hotelmanager.dto.response.RoomTypeResponse;
import com.aurelia.hotelmanager.model.Amenity;
import com.aurelia.hotelmanager.model.Room;
import com.aurelia.hotelmanager.model.RoomType;
import com.aurelia.hotelmanager.model.RoomTypeStatus;
import com.aurelia.hotelmanager.repository.AmenityRepository;
import com.aurelia.hotelmanager.repository.ReservationRoomRepository;
import com.aurelia.hotelmanager.repository.RoomPhotoRepository;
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
import java.util.HashSet;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RoomTypeServiceTest {

    @Mock
    private RoomTypeRepository roomTypeRepository;
    @Mock
    private ReservationRoomRepository reservationRoomRepository;
    @Mock
    private AmenityRepository amenityRepository;
    @Mock
    private RoomPhotoRepository roomPhotoRepository;

    @InjectMocks
    private RoomTypeService service;

    @Test
    void createNormalizesFieldsAndUsesActiveStatus() {
        when(roomTypeRepository.findAll()).thenReturn(List.of());
        when(roomTypeRepository.save(any(RoomType.class))).thenAnswer(invocation -> {
            RoomType saved = invocation.getArgument(0);
            saved.setId(10L);
            return saved;
        });

        RoomTypeResponse response = service.create(request("  Deluxe   Suite  ", null));

        assertThat(response.name()).isEqualTo("Deluxe Suite");
        assertThat(response.description()).isEqualTo("Desc");
        assertThat(response.bedType()).isEqualTo("King");
        assertThat(response.status()).isEqualTo(RoomTypeStatus.ACTIVE);
        assertThat(response.roomCount()).isZero();
        assertThat(response.amenities()).isEmpty();
    }

    @Test
    void createRejectsDuplicateNameIgnoringCase() {
        when(roomTypeRepository.findAll()).thenReturn(List.of(roomType(1L, "deluxe suite")));

        assertThatThrownBy(() -> service.create(request("  DELUXE SUITE ", null)))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void createRejectsUnknownAmenities() {
        when(roomTypeRepository.findAll()).thenReturn(List.of());
        when(amenityRepository.findAllById(List.of(1L, 2L)))
                .thenReturn(List.of(amenity(1L, "Wi-Fi")));

        assertThatThrownBy(() -> service.create(request("Deluxe", List.of(1L, 2L))))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void updateThrowsNotFound() {
        when(roomTypeRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.update(99L, request("Deluxe", null)))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void updateRejectsDuplicateName() {
        when(roomTypeRepository.findById(1L)).thenReturn(Optional.of(roomType(1L, "Old")));
        when(roomTypeRepository.existsByNameIgnoreCaseAndIdNot("New Name", 1L)).thenReturn(true);

        assertThatThrownBy(() -> service.update(1L, request("New Name", null)))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void updateAppliesNewValues() {
        RoomType existing = roomType(1L, "Old");
        when(roomTypeRepository.findById(1L)).thenReturn(Optional.of(existing));
        when(roomTypeRepository.existsByNameIgnoreCaseAndIdNot("New Name", 1L)).thenReturn(false);
        when(roomTypeRepository.save(any(RoomType.class))).thenAnswer(invocation -> invocation.getArgument(0));

        RoomTypeResponse response = service.update(1L, request("New Name", null));

        assertThat(response.name()).isEqualTo("New Name");
        assertThat(response.description()).isEqualTo("Desc");
        assertThat(response.bedType()).isEqualTo("King");
    }

    @Test
    void deleteThrowsNotFound() {
        when(roomTypeRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete(99L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void deleteRejectsRoomTypeThatStillHasRooms() {
        RoomType roomType = roomType(1L, "Deluxe");
        roomType.getRooms().add(Room.builder().roomNumber("101").build());
        when(roomTypeRepository.findById(1L)).thenReturn(Optional.of(roomType));

        assertThatThrownBy(() -> service.delete(1L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void deleteRejectsRoomTypeUsedByReservations() {
        when(roomTypeRepository.findById(1L)).thenReturn(Optional.of(roomType(1L, "Deluxe")));
        when(reservationRoomRepository.existsByRoomTypeId(1L)).thenReturn(true);

        assertThatThrownBy(() -> service.delete(1L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void deleteRemovesUnusedRoomType() {
        RoomType roomType = roomType(1L, "Deluxe");
        when(roomTypeRepository.findById(1L)).thenReturn(Optional.of(roomType));
        when(reservationRoomRepository.existsByRoomTypeId(1L)).thenReturn(false);

        service.delete(1L);

        verify(roomTypeRepository).delete(roomType);
        verify(roomTypeRepository).flush();
    }

    @Test
    void listSortsAmenitiesByNameIgnoringCase() {
        RoomType roomType = roomType(1L, "Deluxe");
        roomType.setAmenities(new HashSet<>(List.of(
                amenity(2L, "Wi-Fi"),
                amenity(1L, "Air conditioning"))));
        when(roomTypeRepository.findAll(any(Sort.class))).thenReturn(List.of(roomType));

        List<RoomTypeResponse> responses = service.list();

        assertThat(responses).hasSize(1);
        assertThat(responses.get(0).amenities())
                .extracting(amenity -> amenity.name())
                .containsExactly("Air conditioning", "Wi-Fi");
    }

    private RoomTypeRequest request(String name, List<Long> amenityIds) {
        RoomTypeRequest request = new RoomTypeRequest();
        request.setName(name);
        request.setDescription("  Desc  ");
        request.setBasePrice(BigDecimal.valueOf(100));
        request.setMaxOccupancy(2);
        request.setSizeInSquareMeters(30);
        request.setBedType("  King  ");
        request.setAmenityIds(amenityIds);
        return request;
    }

    private RoomType roomType(Long id, String name) {
        RoomType roomType = RoomType.builder()
                .name(name)
                .basePrice(BigDecimal.valueOf(100))
                .maxOccupancy(2)
                .build();
        roomType.setId(id);
        return roomType;
    }

    private Amenity amenity(Long id, String name) {
        Amenity amenity = Amenity.builder().name(name).icon("icon").build();
        amenity.setId(id);
        return amenity;
    }
}
