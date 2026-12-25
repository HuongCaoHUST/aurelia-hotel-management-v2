package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.response.RoomResponse;
import com.aurelia.hotelmanager.model.Room;
import com.aurelia.hotelmanager.model.RoomPhoto;
import com.aurelia.hotelmanager.model.RoomStatus;
import com.aurelia.hotelmanager.model.RoomType;
import com.aurelia.hotelmanager.repository.ReservationRoomRepository;
import com.aurelia.hotelmanager.repository.RoomRepository;
import com.aurelia.hotelmanager.repository.RoomTypeRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RoomServiceTest {

    @Mock
    private RoomRepository roomRepository;
    @Mock
    private RoomTypeRepository roomTypeRepository;
    @Mock
    private ReservationRoomRepository reservationRoomRepository;
    @Mock
    private RoomImageStorageService roomImageStorageService;

    @InjectMocks
    private RoomService service;

    @Test
    void addImagesRejectsEmptySelection() {
        Room room = room(1L, "101");
        when(roomRepository.findById(1L)).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> service.addImages(1L, List.of()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));

        verifyNoInteractions(roomImageStorageService);
    }

    @Test
    void addImagesRejectsWhenRoomWouldExceedImageLimit() {
        Room room = room(1L, "101");
        for (int index = 0; index < 10; index++) {
            room.getPhotos().add(photo(room, (long) index + 1, "existing-" + index, index));
        }
        when(roomRepository.findById(1L)).thenReturn(Optional.of(room));

        MockMultipartFile file = image("new.jpg");
        assertThatThrownBy(() -> service.addImages(1L, List.of(file)))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));

        verifyNoInteractions(roomImageStorageService);
    }

    @Test
    void addImagesUploadsAndAppendsInOrder() {
        Room room = room(1L, "101");
        room.getPhotos().add(photo(room, 10L, "existing.jpg", 0));
        when(roomRepository.findById(1L)).thenReturn(Optional.of(room));
        when(roomImageStorageService.upload(eq(room), any()))
                .thenAnswer(invocation -> {
                    var file = invocation.getArgument(1, org.springframework.web.multipart.MultipartFile.class);
                    return new RoomImageStorageService.StoredImage(
                            "rooms/1/" + file.getOriginalFilename(),
                            file.getContentType(),
                            file.getSize(),
                            file.getOriginalFilename());
                });
        when(roomRepository.save(any(Room.class))).thenAnswer(invocation -> invocation.getArgument(0));

        RoomResponse response = service.addImages(1L, List.of(image("one.jpg"), image("two.jpg")));

        assertThat(response.photos()).hasSize(3);
        assertThat(response.photos())
                .extracting(photo -> photo.displayOrder())
                .containsExactly(0, 1, 2);
        assertThat(response.photos())
                .extracting(photo -> photo.originalFilename())
                .containsExactly("existing.jpg", "one.jpg", "two.jpg");
    }

    @Test
    void deleteImageRemovesPhotoAndReindexes() {
        Room room = room(1L, "101");
        room.getPhotos().add(photo(room, 10L, "first.jpg", 0));
        room.getPhotos().add(photo(room, 11L, "second.jpg", 1));
        when(roomRepository.findById(1L)).thenReturn(Optional.of(room));
        when(roomRepository.save(any(Room.class))).thenAnswer(invocation -> invocation.getArgument(0));

        RoomResponse response = service.deleteImage(1L, 10L);

        assertThat(response.photos()).hasSize(1);
        assertThat(response.photos().get(0).originalFilename()).isEqualTo("second.jpg");
        assertThat(response.photos().get(0).displayOrder()).isZero();
        verify(roomImageStorageService).delete("first.jpg");
    }

    @Test
    void deleteImageRejectsUnknownPhoto() {
        Room room = room(1L, "101");
        room.getPhotos().add(photo(room, 10L, "first.jpg", 0));
        when(roomRepository.findById(1L)).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> service.deleteImage(1L, 99L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    private Room room(Long id, String roomNumber) {
        RoomType roomType = RoomType.builder()
                .name("Deluxe")
                .basePrice(BigDecimal.valueOf(1_000_000))
                .maxOccupancy(2)
                .build();
        roomType.setId(2L);
        Room room = Room.builder()
                .roomNumber(roomNumber)
                .floor(1)
                .roomType(roomType)
                .status(RoomStatus.AVAILABLE)
                .build();
        room.setId(id);
        return room;
    }

    private RoomPhoto photo(Room room, Long id, String objectKey, int displayOrder) {
        RoomPhoto photo = RoomPhoto.builder()
                .room(room)
                .objectKey(objectKey)
                .contentType("image/jpeg")
                .originalFilename(objectKey)
                .fileSize(4L)
                .displayOrder(displayOrder)
                .build();
        photo.setId(id);
        return photo;
    }

    private MockMultipartFile image(String filename) {
        return new MockMultipartFile("images", filename, "image/jpeg", "data".getBytes());
    }
}
