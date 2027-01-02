package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.response.AvailabilityResponse;
import com.aurelia.hotelmanager.service.ReservationService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PublicRoomSearchControllerTest {

    @Mock
    private ReservationService reservationService;

    @Mock
    private com.aurelia.hotelmanager.repository.RoomPhotoRepository roomPhotoRepository;

    @Mock
    private com.aurelia.hotelmanager.service.RoomImageStorageService roomImageStorageService;

    @InjectMocks
    private PublicRoomSearchController controller;

    @Test
    void delegatesSearchToAvailabilityService() {
        LocalDate checkIn = LocalDate.of(2026, 12, 10);
        LocalDate checkOut = LocalDate.of(2026, 12, 12);
        List<AvailabilityResponse> expected = List.of(new AvailabilityResponse(
                1L, "Deluxe Room", BigDecimal.valueOf(1_200_000), 2, 10, 3, 7,
                "/public/rooms/images/42"));
        when(reservationService.availability(checkIn, checkOut, 2)).thenReturn(expected);

        List<AvailabilityResponse> result = controller.search(checkIn, checkOut, 2);

        assertThat(result).isSameAs(expected);
        verify(reservationService).availability(checkIn, checkOut, 2);
    }
}
