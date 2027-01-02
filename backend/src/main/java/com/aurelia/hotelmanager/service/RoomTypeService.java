package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.RoomTypeRequest;
import com.aurelia.hotelmanager.dto.response.AmenitySummaryResponse;
import com.aurelia.hotelmanager.dto.response.PublicRoomTypeResponse;
import com.aurelia.hotelmanager.dto.response.RoomTypeResponse;
import com.aurelia.hotelmanager.model.Amenity;
import com.aurelia.hotelmanager.model.RoomPhoto;
import com.aurelia.hotelmanager.model.RoomType;
import com.aurelia.hotelmanager.model.RoomTypeStatus;
import com.aurelia.hotelmanager.repository.AmenityRepository;
import com.aurelia.hotelmanager.repository.RoomPhotoRepository;
import com.aurelia.hotelmanager.repository.RoomTypeRepository;
import com.aurelia.hotelmanager.repository.ReservationRoomRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RoomTypeService {

    private final RoomTypeRepository roomTypeRepository;
    private final ReservationRoomRepository reservationRoomRepository;
    private final AmenityRepository amenityRepository;
    private final RoomPhotoRepository roomPhotoRepository;

    public List<RoomTypeResponse> list() {
        return roomTypeRepository.findAll(Sort.by(Sort.Direction.ASC, "name")).stream()
                .map(this::toResponse)
                .toList();
    }

    public List<PublicRoomTypeResponse> listPublic() {
        return roomTypeRepository.findAll(Sort.by(Sort.Direction.ASC, "name")).stream()
                .filter(roomType -> roomType.getStatus() == RoomTypeStatus.ACTIVE)
                .map(roomType -> new PublicRoomTypeResponse(
                        roomType.getId(),
                        roomType.getName(),
                        roomType.getDescription(),
                        roomType.getBasePrice(),
                        roomType.getMaxOccupancy(),
                        roomType.getSizeInSquareMeters(),
                        roomType.getBedType(),
                        roomType.getAmenities().stream()
                                .sorted(Comparator.comparing(
                                        Amenity::getName, String.CASE_INSENSITIVE_ORDER))
                                .map(Amenity::getName)
                                .toList(),
                        representativeImageUrl(roomType.getId())))
                .toList();
    }

    private String representativeImageUrl(Long roomTypeId) {
        List<RoomPhoto> photos = roomPhotoRepository
                .findRepresentativeByRoomTypeId(roomTypeId, PageRequest.of(0, 1));
        return photos.isEmpty() ? null : "/public/rooms/images/" + photos.get(0).getId();
    }

    @Transactional
    public RoomTypeResponse create(RoomTypeRequest request) {
        String name = normalizeName(request.getName());
        boolean duplicate = roomTypeRepository.findAll().stream()
                .anyMatch(existing -> existing.getName().equalsIgnoreCase(name));
        if (duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Room type name already exists");
        }

        RoomType roomType = RoomType.builder()
                .name(name)
                .description(normalizeOptional(request.getDescription()))
                .basePrice(request.getBasePrice())
                .maxOccupancy(request.getMaxOccupancy())
                .sizeInSquareMeters(request.getSizeInSquareMeters())
                .bedType(normalizeOptional(request.getBedType()))
                .status(RoomTypeStatus.ACTIVE)
                .build();
        roomType.setAmenities(resolveAmenities(request.getAmenityIds()));

        return toResponse(roomTypeRepository.save(roomType));
    }

    @Transactional
    public RoomTypeResponse update(Long id, RoomTypeRequest request) {
        RoomType roomType = roomTypeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Room type not found"));
        String name = normalizeName(request.getName());
        if (roomTypeRepository.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Room type name already exists");
        }

        roomType.setName(name);
        roomType.setDescription(normalizeOptional(request.getDescription()));
        roomType.setBasePrice(request.getBasePrice());
        roomType.setMaxOccupancy(request.getMaxOccupancy());
        roomType.setSizeInSquareMeters(request.getSizeInSquareMeters());
        roomType.setBedType(normalizeOptional(request.getBedType()));
        if (request.getAmenityIds() != null) {
            roomType.setAmenities(resolveAmenities(request.getAmenityIds()));
        }
        return toResponse(roomTypeRepository.save(roomType));
    }

    @Transactional
    public void delete(Long id) {
        RoomType roomType = roomTypeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Room type not found"));
        if (!roomType.getRooms().isEmpty() || reservationRoomRepository.existsByRoomTypeId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Room type is in use and cannot be deleted");
        }

        roomTypeRepository.delete(roomType);
        roomTypeRepository.flush();
    }

    private RoomTypeResponse toResponse(RoomType roomType) {
        List<AmenitySummaryResponse> amenities = roomType.getAmenities().stream()
                .sorted(Comparator.comparing(Amenity::getName, String.CASE_INSENSITIVE_ORDER))
                .map(amenity -> new AmenitySummaryResponse(
                        amenity.getId(),
                        amenity.getName(),
                        amenity.getIcon(),
                        amenity.getStatus()))
                .toList();
        return new RoomTypeResponse(
                roomType.getId(),
                roomType.getName(),
                roomType.getDescription(),
                roomType.getBasePrice(),
                roomType.getMaxOccupancy(),
                roomType.getSizeInSquareMeters(),
                roomType.getBedType(),
                roomType.getStatus(),
                roomType.getRooms().size(),
                amenities,
                roomType.getCreatedAt(),
                roomType.getUpdatedAt());
    }

    private Set<Amenity> resolveAmenities(List<Long> amenityIds) {
        if (amenityIds == null || amenityIds.isEmpty()) {
            return new HashSet<>();
        }
        List<Long> uniqueIds = amenityIds.stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        List<Amenity> amenities = amenityRepository.findAllById(uniqueIds);
        if (amenities.size() != uniqueIds.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Some amenities do not exist");
        }
        return new HashSet<>(amenities);
    }

    private String normalizeName(String value) {
        return value.trim().replaceAll("\\s+", " ");
    }

    private String normalizeOptional(String value) {
        if (value == null) return null;
        String normalized = value.trim();
        return normalized.isEmpty() ? null : normalized;
    }
}
