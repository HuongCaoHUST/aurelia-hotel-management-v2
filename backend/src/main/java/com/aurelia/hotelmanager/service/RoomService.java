package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.RoomBulkCreateRequest;
import com.aurelia.hotelmanager.dto.request.RoomRequest;
import com.aurelia.hotelmanager.dto.request.RoomUpdateRequest;
import com.aurelia.hotelmanager.dto.response.RoomPhotoResponse;
import com.aurelia.hotelmanager.dto.response.RoomResponse;
import com.aurelia.hotelmanager.model.Room;
import com.aurelia.hotelmanager.model.RoomPhoto;
import com.aurelia.hotelmanager.model.RoomStatus;
import com.aurelia.hotelmanager.model.RoomType;
import com.aurelia.hotelmanager.repository.RoomRepository;
import com.aurelia.hotelmanager.repository.RoomTypeRepository;
import com.aurelia.hotelmanager.repository.ReservationRoomRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RoomService {

    private static final int MAX_IMAGES_PER_ROOM = 10;

    private final RoomRepository roomRepository;
    private final RoomTypeRepository roomTypeRepository;
    private final ReservationRoomRepository reservationRoomRepository;
    private final RoomImageStorageService roomImageStorageService;

    public List<RoomResponse> list() {
        return list(null, null);
    }

    public List<RoomResponse> list(Integer floor, Long roomTypeId) {
        return roomRepository.findAllByOrderByRoomType_NameAscRoomNumberAsc().stream()
                .filter(room -> floor == null || floor.equals(room.getFloor()))
                .filter(room -> roomTypeId == null || roomTypeId.equals(room.getRoomType().getId()))
                .sorted(Comparator
                        .comparing(Room::getFloor)
                        .thenComparingInt(room -> numericRoomNumber(room.getRoomNumber()))
                        .thenComparing(Room::getRoomNumber))
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public RoomResponse create(RoomRequest request, List<MultipartFile> images) {
        String roomNumber = normalizeRoomNumber(request.getRoomNumber());
        if (roomRepository.existsByRoomNumber(roomNumber)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Room number already exists");
        }

        RoomType roomType = roomTypeRepository.findById(request.getRoomTypeId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Room type not found"));
        List<MultipartFile> validImages = images == null
                ? List.of()
                : images.stream().filter(file -> file != null && !file.isEmpty()).toList();
        if (validImages.size() > MAX_IMAGES_PER_ROOM) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A room can have up to " + MAX_IMAGES_PER_ROOM + " images");
        }

        Room room = Room.builder()
                .roomNumber(roomNumber)
                .floor(request.getFloor())
                .roomType(roomType)
                .status(request.getStatus() == null ? RoomStatus.AVAILABLE : request.getStatus())
                .notes(normalizeOptional(request.getNotes()))
                .build();
        Room savedRoom = roomRepository.save(room);
        List<String> uploadedKeys = new ArrayList<>();

        try {
            for (int index = 0; index < validImages.size(); index++) {
                RoomImageStorageService.StoredImage stored = roomImageStorageService
                        .upload(savedRoom, validImages.get(index));
                uploadedKeys.add(stored.objectKey());
                savedRoom.getPhotos().add(RoomPhoto.builder()
                        .room(savedRoom)
                        .objectKey(stored.objectKey())
                        .contentType(stored.contentType())
                        .originalFilename(stored.originalFilename())
                        .fileSize(stored.fileSize())
                        .displayOrder(index)
                        .build());
            }
            return toResponse(roomRepository.save(savedRoom));
        } catch (RuntimeException exception) {
            uploadedKeys.forEach(roomImageStorageService::delete);
            throw exception;
        }
    }

    @Transactional
    public RoomResponse addImages(Long id, List<MultipartFile> images) {
        Room room = findRoom(id);
        List<MultipartFile> validImages = images == null
                ? List.of()
                : images.stream().filter(file -> file != null && !file.isEmpty()).toList();
        if (validImages.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Please choose at least one room image");
        }
        int existingCount = room.getPhotos().size();
        if (existingCount + validImages.size() > MAX_IMAGES_PER_ROOM) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A room can have up to " + MAX_IMAGES_PER_ROOM + " images");
        }

        List<String> uploadedKeys = new ArrayList<>();
        try {
            int displayOrder = existingCount;
            for (MultipartFile file : validImages) {
                RoomImageStorageService.StoredImage stored = roomImageStorageService.upload(room, file);
                uploadedKeys.add(stored.objectKey());
                room.getPhotos().add(RoomPhoto.builder()
                        .room(room)
                        .objectKey(stored.objectKey())
                        .contentType(stored.contentType())
                        .originalFilename(stored.originalFilename())
                        .fileSize(stored.fileSize())
                        .displayOrder(displayOrder++)
                        .build());
            }
            return toResponse(roomRepository.save(room));
        } catch (RuntimeException exception) {
            uploadedKeys.forEach(roomImageStorageService::delete);
            throw exception;
        }
    }

    @Transactional
    public RoomResponse deleteImage(Long id, Long photoId) {
        Room room = findRoom(id);
        RoomPhoto photo = room.getPhotos().stream()
                .filter(item -> item.getId() != null && item.getId().equals(photoId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Room image not found"));

        room.getPhotos().remove(photo);
        int displayOrder = 0;
        for (RoomPhoto item : room.getPhotos()) {
            item.setDisplayOrder(displayOrder++);
        }
        Room saved = roomRepository.save(room);
        roomImageStorageService.delete(photo.getObjectKey());
        return toResponse(saved);
    }

    @Transactional
    public RoomResponse update(Long id, RoomUpdateRequest request) {
        Room room = findRoom(id);
        String roomNumber = normalizeRoomNumber(request.getRoomNumber());
        if (!roomNumber.equals(room.getRoomNumber())
                && roomRepository.existsByRoomNumber(roomNumber)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Room number already exists");
        }

        RoomType roomType = roomTypeRepository.findById(request.getRoomTypeId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Room type not found"));

        room.setRoomNumber(roomNumber);
        room.setFloor(request.getFloor());
        room.setRoomType(roomType);
        if (request.getStatus() != null) {
            room.setStatus(request.getStatus());
        }
        room.setNotes(normalizeOptional(request.getNotes()));
        return toResponse(roomRepository.save(room));
    }

    @Transactional
    public List<RoomResponse> bulkCreate(RoomBulkCreateRequest request) {
        RoomType roomType = roomTypeRepository.findById(request.getRoomTypeId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Room type not found"));

        int quantity = request.getQuantity();
        int base = request.getStartNumber() != null
                ? request.getStartNumber()
                : Math.max(1, request.getFloor() * 100 + 1);
        int startNumber = findRoomNumberBlock(base, quantity);
        RoomStatus status = request.getStatus() == null
                ? RoomStatus.AVAILABLE
                : request.getStatus();
        String notes = normalizeOptional(request.getNotes());

        List<Room> rooms = new ArrayList<>();
        for (int index = 0; index < quantity; index++) {
            rooms.add(Room.builder()
                    .roomNumber(String.valueOf(startNumber + index))
                    .floor(request.getFloor())
                    .roomType(roomType)
                    .status(status)
                    .notes(notes)
                    .build());
        }

        return roomRepository.saveAll(rooms).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public RoomResponse updateStatus(Long id, RoomStatus status) {
        Room room = roomRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Room not found"));
        room.setStatus(status);
        return toResponse(roomRepository.save(room));
    }

    @Transactional
    public void delete(Long id) {
        Room room = roomRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Room not found"));
        if (reservationRoomRepository.existsByRoomId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Room is linked to a reservation and cannot be deleted");
        }

        List<String> objectKeys = room.getPhotos().stream()
                .map(RoomPhoto::getObjectKey)
                .toList();
        roomRepository.delete(room);
        roomRepository.flush();
        objectKeys.forEach(roomImageStorageService::delete);
    }

    private Room findRoom(Long id) {
        return roomRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Room not found"));
    }

    private int findRoomNumberBlock(int base, int quantity) {
        Set<String> existingNumbers = roomRepository.findAll().stream()
                .map(Room::getRoomNumber)
                .collect(Collectors.toSet());
        int candidate = Math.max(1, base);
        for (int attempt = 0; attempt < 10000; attempt++) {
            if (candidate > Integer.MAX_VALUE - quantity) {
                break;
            }
            boolean available = true;
            for (int index = 0; index < quantity; index++) {
                if (existingNumbers.contains(String.valueOf(candidate + index))) {
                    available = false;
                    break;
                }
            }
            if (available) {
                return candidate;
            }
            candidate++;
        }
        throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Could not find " + quantity + " consecutive room numbers");
    }

    private static int numericRoomNumber(String value) {
        if (value == null) {
            return Integer.MAX_VALUE;
        }
        String digits = value.replaceAll("\\D", "");
        if (digits.isEmpty()) {
            return Integer.MAX_VALUE;
        }
        try {
            return Integer.parseInt(digits);
        } catch (NumberFormatException exception) {
            return Integer.MAX_VALUE;
        }
    }

    private RoomResponse toResponse(Room room) {
        List<RoomPhotoResponse> photos = room.getPhotos().stream()
                .sorted(Comparator.comparing(RoomPhoto::getDisplayOrder))
                .map(photo -> new RoomPhotoResponse(
                        photo.getId(),
                        photo.getOriginalFilename(),
                        photo.getContentType(),
                        photo.getFileSize(),
                        "/rooms/" + room.getId() + "/images/" + photo.getId(),
                        photo.getDisplayOrder()))
                .toList();
        return new RoomResponse(
                room.getId(),
                room.getRoomNumber(),
                room.getFloor(),
                room.getStatus(),
                room.getNotes(),
                room.getRoomType().getId(),
                room.getRoomType().getName(),
                photos,
                room.getCreatedAt(),
                room.getUpdatedAt());
    }

    private String normalizeRoomNumber(String value) {
        return value.trim().replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
    }

    private String normalizeOptional(String value) {
        if (value == null) return null;
        String normalized = value.trim();
        return normalized.isEmpty() ? null : normalized;
    }
}
