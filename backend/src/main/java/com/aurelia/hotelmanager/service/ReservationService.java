package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.CheckInRequest;
import com.aurelia.hotelmanager.dto.request.ReservationRequest;
import com.aurelia.hotelmanager.dto.request.ReservationRoomRequest;
import com.aurelia.hotelmanager.dto.request.RoomAssignmentRequest;
import com.aurelia.hotelmanager.dto.response.AvailabilityResponse;
import com.aurelia.hotelmanager.dto.response.CheckInOptionResponse;
import com.aurelia.hotelmanager.dto.response.ReservationResponse;
import com.aurelia.hotelmanager.dto.response.ReservationRoomResponse;
import com.aurelia.hotelmanager.dto.response.RoomOptionResponse;
import com.aurelia.hotelmanager.model.Guest;
import com.aurelia.hotelmanager.model.PaymentStatus;
import com.aurelia.hotelmanager.model.Reservation;
import com.aurelia.hotelmanager.model.ReservationPaymentStatus;
import com.aurelia.hotelmanager.model.ReservationRoom;
import com.aurelia.hotelmanager.model.ReservationStatus;
import com.aurelia.hotelmanager.model.Room;
import com.aurelia.hotelmanager.model.RoomPhoto;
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
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReservationService {

    private static final Set<ReservationStatus> HOLDING_STATUSES = EnumSet.of(
            ReservationStatus.PENDING,
            ReservationStatus.CONFIRMED,
            ReservationStatus.CHECKED_IN);

    private final ReservationRepository reservationRepository;
    private final ReservationRoomRepository reservationRoomRepository;
    private final GuestRepository guestRepository;
    private final RoomTypeRepository roomTypeRepository;
    private final RoomRepository roomRepository;
    private final RoomPhotoRepository roomPhotoRepository;
    private final PaymentRepository paymentRepository;
    private final HousekeepingService housekeepingService;
    private final ReservationRealtimeHandler reservationRealtimeHandler;

    public List<ReservationResponse> list(ReservationStatus status,
                                          LocalDate from,
                                          LocalDate to,
                                          String query) {
        String needle = normalizeQuery(query);
        Specification<Reservation> specification = (root, criteriaQuery, builder) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(builder.equal(root.get("status"), status));
            }
            if (from != null) {
                predicates.add(builder.greaterThanOrEqualTo(root.get("checkInDate"), from));
            }
            if (to != null) {
                predicates.add(builder.lessThanOrEqualTo(root.get("checkOutDate"), to));
            }
            if (!needle.isEmpty()) {
                Join<Reservation, Guest> guest = root.join("guest");
                String like = "%" + needle + "%";
                predicates.add(builder.or(
                        builder.like(builder.lower(root.get("reservationCode")), like),
                        builder.like(builder.lower(builder.concat(
                                builder.concat(guest.get("firstName"), " "),
                                guest.get("lastName"))), like),
                        builder.like(builder.lower(guest.get("email")), like),
                        builder.like(builder.lower(guest.get("phone")), like)));
            }
            return builder.and(predicates.toArray(new Predicate[0]));
        };

        List<Reservation> reservations = reservationRepository.findAll(
                specification,
                Sort.by(Sort.Direction.DESC, "createdAt"));
        Map<Long, BigDecimal> paidAmounts = paidAmountsFor(reservations);
        return reservations.stream()
                .map(reservation -> toResponse(
                        reservation,
                        paidAmounts.getOrDefault(reservation.getId(), BigDecimal.ZERO)))
                .toList();
    }

    public ReservationResponse get(Long id) {
        return toResponse(findReservation(id));
    }

    public List<AvailabilityResponse> availability(LocalDate checkIn,
                                                   LocalDate checkOut,
                                                   Integer guests) {
        validateStay(checkIn, checkOut);
        return roomTypeRepository.findAll(Sort.by(Sort.Direction.ASC, "name")).stream()
                .filter(roomType -> roomType.getStatus() == RoomTypeStatus.ACTIVE)
                .filter(roomType -> guests == null || guests <= 0
                        || roomType.getMaxOccupancy() >= guests)
                .map(roomType -> {
                    int totalRooms = sellableRoomCount(roomType.getId());
                    int bookedRooms = reservationRoomRepository.findOverlappingByRoomType(
                            roomType.getId(), checkIn, checkOut, -1L, HOLDING_STATUSES).size();
                    return new AvailabilityResponse(
                            roomType.getId(),
                            roomType.getName(),
                            roomType.getBasePrice(),
                            roomType.getMaxOccupancy(),
                            totalRooms,
                            bookedRooms,
                            Math.max(0, totalRooms - bookedRooms),
                            representativeImageUrl(roomType.getId()));
                })
                .toList();
    }

    private String representativeImageUrl(Long roomTypeId) {
        List<RoomPhoto> photos = roomPhotoRepository
                .findRepresentativeByRoomTypeId(roomTypeId, PageRequest.of(0, 1));
        return photos.isEmpty() ? null : "/public/rooms/images/" + photos.get(0).getId();
    }

    private void publishStatus(Reservation reservation) {
        String roomNumbers = reservation.getRooms().stream()
                .map(ReservationRoom::getRoom)
                .filter(room -> room != null && room.getRoomNumber() != null)
                .map(Room::getRoomNumber)
                .distinct()
                .collect(Collectors.joining(", "));
        reservationRealtimeHandler.broadcast(
                "{\"type\":\"RESERVATION_STATUS\","
                        + "\"reservationCode\":\"" + reservation.getReservationCode() + "\","
                        + "\"status\":\"" + reservation.getStatus().name() + "\","
                        + "\"roomNumbers\":\"" + roomNumbers + "\"}");
    }

    @Transactional
    public ReservationResponse create(ReservationRequest request) {
        validateStay(request.getCheckInDate(), request.getCheckOutDate());
        Guest guest = findGuest(request.getGuestId());

        Reservation reservation = Reservation.builder()
                .reservationCode(generateReservationCode())
                .guest(guest)
                .checkInDate(request.getCheckInDate())
                .checkOutDate(request.getCheckOutDate())
                .adultCount(request.getAdultCount())
                .childCount(request.getChildCount() == null ? 0 : request.getChildCount())
                .status(ReservationStatus.PENDING)
                .specialRequests(normalizeOptional(request.getSpecialRequests()))
                .bookedAt(LocalDateTime.now())
                .build();

        List<ReservationRoom> rooms = buildRooms(reservation, request, null);
        reservation.setRooms(rooms);
        reservation.setTotalAmount(totalAmount(rooms));
        validateCapacity(reservation, rooms);

        return toResponse(reservationRepository.save(reservation));
    }

    @Transactional
    public ReservationResponse update(Long id, ReservationRequest request) {
        Reservation reservation = findReservation(id);
        if (reservation.getStatus() != ReservationStatus.PENDING
                && reservation.getStatus() != ReservationStatus.CONFIRMED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only pending or confirmed reservations can be edited");
        }
        validateStay(request.getCheckInDate(), request.getCheckOutDate());

        Guest guest = findGuest(request.getGuestId());
        reservation.setGuest(guest);
        reservation.setCheckInDate(request.getCheckInDate());
        reservation.setCheckOutDate(request.getCheckOutDate());
        reservation.setAdultCount(request.getAdultCount());
        reservation.setChildCount(request.getChildCount() == null ? 0 : request.getChildCount());
        reservation.setSpecialRequests(normalizeOptional(request.getSpecialRequests()));

        List<ReservationRoom> rooms = buildRooms(reservation, request, reservation.getId());
        reservation.getRooms().clear();
        reservation.getRooms().addAll(rooms);
        reservation.setTotalAmount(totalAmount(rooms));
        validateCapacity(reservation, rooms);

        return toResponse(reservationRepository.save(reservation));
    }

    @Transactional
    public ReservationResponse confirm(Long id) {
        Reservation reservation = findReservation(id);
        if (reservation.getStatus() != ReservationStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only pending reservations can be confirmed");
        }
        reservation.setStatus(ReservationStatus.CONFIRMED);
        ReservationResponse response = toResponse(reservationRepository.save(reservation));
        publishStatus(reservation);
        return response;
    }

    public List<CheckInOptionResponse> checkInOptions(Long id) {
        Reservation reservation = findReservation(id);
        return reservation.getRooms().stream()
                .map(reservationRoom -> new CheckInOptionResponse(
                        reservationRoom.getId(),
                        reservationRoom.getRoomType().getId(),
                        reservationRoom.getRoomType().getName(),
                        reservationRoom.getRoom() == null ? null : reservationRoom.getRoom().getId(),
                        roomRepository.findAllByRoomTypeId(reservationRoom.getRoomType().getId()).stream()
                                .sorted(Comparator.comparing(Room::getFloor)
                                        .thenComparing(Room::getRoomNumber))
                                .map(room -> new RoomOptionResponse(
                                        room.getId(),
                                        room.getRoomNumber(),
                                        room.getFloor(),
                                        room.getStatus(),
                                        isSelectableForCheckIn(room, reservation)))
                                .toList()))
                .toList();
    }

    @Transactional
    public ReservationResponse checkIn(Long id) {
        return checkIn(id, null);
    }

    @Transactional
    public ReservationResponse checkIn(Long id, CheckInRequest request) {
        Reservation reservation = findReservation(id);
        if (reservation.getStatus() != ReservationStatus.CONFIRMED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only confirmed reservations can be checked in");
        }
        if (reservation.getRooms().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Reservation has no rooms to check in");
        }

        reservation.getRooms().stream()
                .map(room -> room.getRoomType().getId())
                .distinct()
                .forEach(roomTypeRepository::findByIdForUpdate);

        Map<Long, Long> requestedRooms = new LinkedHashMap<>();
        if (request != null && request.getRooms() != null) {
            for (RoomAssignmentRequest assignment : request.getRooms()) {
                if (assignment.getReservationRoomId() != null && assignment.getRoomId() != null) {
                    requestedRooms.put(assignment.getReservationRoomId(), assignment.getRoomId());
                }
            }
        }

        Set<Long> usedRoomIds = new HashSet<>();
        for (ReservationRoom reservationRoom : reservation.getRooms()) {
            Long requestedRoomId = requestedRooms.get(reservationRoom.getId());
            Room room;
            if (requestedRoomId != null) {
                room = roomRepository.findById(requestedRoomId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                                "Room not found"));
                if (!room.getRoomType().getId().equals(reservationRoom.getRoomType().getId())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Room " + room.getRoomNumber() + " does not belong to "
                                    + reservationRoom.getRoomType().getName());
                }
                if (!isSelectableForCheckIn(room, reservation)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Room " + room.getRoomNumber() + " cannot be used for check-in (status "
                                    + room.getStatus() + ")");
                }
                reservationRoom.setRoom(room);
            } else {
                room = reservationRoom.getRoom();
                if (room == null) {
                    room = findAvailableRoom(reservationRoom.getRoomType().getId(), reservation, usedRoomIds);
                    if (room == null) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT,
                                "No available room for " + reservationRoom.getRoomType().getName()
                                        + ". Room statuses: "
                                        + roomStatusSummary(reservationRoom.getRoomType().getId()));
                    }
                    reservationRoom.setRoom(room);
                }
            }

            if (!usedRoomIds.add(room.getId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Room " + room.getRoomNumber() + " is assigned more than once");
            }
            room.setStatus(RoomStatus.OCCUPIED);
        }

        reservation.setStatus(ReservationStatus.CHECKED_IN);
        ReservationResponse response = toResponse(reservationRepository.save(reservation));
        publishStatus(reservation);
        return response;
    }

    private boolean isSelectableForCheckIn(Room room, Reservation reservation) {
        if (room.getStatus() != RoomStatus.AVAILABLE && room.getStatus() != RoomStatus.CLEANING) {
            return false;
        }
        return reservationRoomRepository.findOverlappingByRoomId(
                room.getId(),
                reservation.getCheckInDate(),
                reservation.getCheckOutDate(),
                reservation.getId(),
                HOLDING_STATUSES).isEmpty();
    }

    private String roomStatusSummary(Long roomTypeId) {
        Map<RoomStatus, Long> counts = roomRepository.findAllByRoomTypeId(roomTypeId).stream()
                .collect(Collectors.groupingBy(
                        Room::getStatus,
                        () -> new EnumMap<>(RoomStatus.class),
                        Collectors.counting()));
        if (counts.isEmpty()) {
            return "no rooms configured";
        }
        return counts.entrySet().stream()
                .map(entry -> entry.getValue() + " "
                        + entry.getKey().name().toLowerCase(Locale.ROOT).replace('_', ' '))
                .collect(Collectors.joining(", "));
    }

    @Transactional
    public ReservationResponse checkOut(Long id) {
        Reservation reservation = findReservation(id);
        if (reservation.getStatus() != ReservationStatus.CHECKED_IN) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only checked-in reservations can be checked out");
        }
        reservation.getRooms().stream()
                .map(ReservationRoom::getRoom)
                .filter(room -> room != null)
                .forEach(room -> room.setStatus(RoomStatus.CLEANING));
        reservation.setStatus(ReservationStatus.CHECKED_OUT);
        Reservation saved = reservationRepository.save(reservation);
        ReservationResponse response = toResponse(saved);
        saved.getRooms().stream()
                .map(ReservationRoom::getRoom)
                .filter(room -> room != null)
                .forEach(room -> housekeepingService.createCheckoutCleaningTask(saved, room));
        publishStatus(saved);
        return response;
    }

    @Transactional
    public ReservationResponse cancel(Long id) {
        Reservation reservation = findReservation(id);
        if (reservation.getStatus() != ReservationStatus.PENDING
                && reservation.getStatus() != ReservationStatus.CONFIRMED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only pending or confirmed reservations can be cancelled");
        }
        reservation.getRooms().stream()
                .map(ReservationRoom::getRoom)
                .filter(room -> room != null)
                .filter(room -> room.getStatus() == RoomStatus.OCCUPIED
                        || room.getStatus() == RoomStatus.RESERVED)
                .forEach(room -> room.setStatus(RoomStatus.AVAILABLE));
        reservation.setStatus(ReservationStatus.CANCELLED);
        ReservationResponse response = toResponse(reservationRepository.save(reservation));
        publishStatus(reservation);
        return response;
    }

    private List<ReservationRoom> buildRooms(Reservation reservation,
                                             ReservationRequest request,
                                             Long excludeReservationId) {
        LocalDate checkIn = request.getCheckInDate();
        LocalDate checkOut = request.getCheckOutDate();
        int nights = (int) ChronoUnit.DAYS.between(checkIn, checkOut);

        Map<Long, RoomType> roomTypes = new LinkedHashMap<>();
        Map<Long, Integer> requestedByType = new LinkedHashMap<>();
        List<ReservationRoom> rooms = new ArrayList<>();

        for (ReservationRoomRequest item : request.getRooms()) {
            RoomType roomType = roomTypes.computeIfAbsent(item.getRoomTypeId(), id ->
                    roomTypeRepository.findByIdForUpdate(id)
                            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                                    "Room type not found")));
            if (roomType.getStatus() != RoomTypeStatus.ACTIVE) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Room type " + roomType.getName() + " is not active");
            }

            Room room = null;
            if (item.getRoomId() != null) {
                room = roomRepository.findById(item.getRoomId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                                "Room not found"));
                if (!room.getRoomType().getId().equals(roomType.getId())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Room " + room.getRoomNumber() + " does not belong to "
                                    + roomType.getName());
                }
                if (room.getStatus() == RoomStatus.MAINTENANCE
                        || room.getStatus() == RoomStatus.OUT_OF_SERVICE) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Room " + room.getRoomNumber() + " is not available for booking");
                }
                boolean overlaps = !reservationRoomRepository.findOverlappingByRoomId(
                        room.getId(),
                        checkIn,
                        checkOut,
                        excludeReservationId == null ? -1L : excludeReservationId,
                        HOLDING_STATUSES).isEmpty();
                if (overlaps) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Room " + room.getRoomNumber() + " is already booked for these dates");
                }
            }

            requestedByType.merge(roomType.getId(), 1, Integer::sum);
            rooms.add(ReservationRoom.builder()
                    .reservation(reservation)
                    .roomType(roomType)
                    .room(room)
                    .numberOfNights(nights)
                    .nightlyRate(roomType.getBasePrice())
                    .build());
        }

        for (Map.Entry<Long, Integer> entry : requestedByType.entrySet()) {
            RoomType roomType = roomTypes.get(entry.getKey());
            int totalRooms = sellableRoomCount(entry.getKey());
            int bookedRooms = reservationRoomRepository.findOverlappingByRoomType(
                    entry.getKey(),
                    checkIn,
                    checkOut,
                    excludeReservationId == null ? -1L : excludeReservationId,
                    HOLDING_STATUSES).size();
            int availableRooms = Math.max(0, totalRooms - bookedRooms);
            if (entry.getValue() > availableRooms) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Only " + availableRooms + " " + roomType.getName()
                                + " room(s) available for these dates");
            }
        }

        return rooms;
    }

    private void validateCapacity(Reservation reservation, List<ReservationRoom> rooms) {
        int guests = reservation.getAdultCount()
                + (reservation.getChildCount() == null ? 0 : reservation.getChildCount());
        int capacity = rooms.stream()
                .mapToInt(room -> room.getRoomType().getMaxOccupancy())
                .sum();
        if (guests > capacity) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Selected rooms can accommodate at most " + capacity + " guest(s)");
        }
    }

    private BigDecimal totalAmount(List<ReservationRoom> rooms) {
        return rooms.stream()
                .map(room -> room.getNightlyRate()
                        .multiply(BigDecimal.valueOf(room.getNumberOfNights())))
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
    }

    private Room findAvailableRoom(Long roomTypeId,
                                   Reservation reservation,
                                   Set<Long> usedRoomIds) {
        return roomRepository.findAllByRoomTypeId(roomTypeId).stream()
                .filter(room -> room.getStatus() == RoomStatus.AVAILABLE)
                .filter(room -> !usedRoomIds.contains(room.getId()))
                .filter(room -> reservationRoomRepository.findOverlappingByRoomId(
                        room.getId(),
                        reservation.getCheckInDate(),
                        reservation.getCheckOutDate(),
                        reservation.getId(),
                        HOLDING_STATUSES).isEmpty())
                .sorted(Comparator.comparing(Room::getRoomNumber))
                .findFirst()
                .orElse(null);
    }

    private int sellableRoomCount(Long roomTypeId) {
        return (int) roomRepository.findAllByRoomTypeId(roomTypeId).stream()
                .filter(room -> room.getStatus() != RoomStatus.MAINTENANCE
                        && room.getStatus() != RoomStatus.OUT_OF_SERVICE)
                .count();
    }

    private Reservation findReservation(Long id) {
        return reservationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Reservation not found"));
    }

    private Guest findGuest(Long id) {
        return guestRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Guest not found"));
    }

    private void validateStay(LocalDate checkIn, LocalDate checkOut) {
        if (checkIn == null || checkOut == null || !checkOut.isAfter(checkIn)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Check-out date must be after check-in date");
        }
    }

    private String generateReservationCode() {
        String date = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        for (int attempt = 0; attempt < 20; attempt++) {
            String suffix = UUID.randomUUID().toString()
                    .replace("-", "")
                    .substring(0, 6)
                    .toUpperCase(Locale.ROOT);
            String code = "RSV-" + date + "-" + suffix;
            if (!reservationRepository.existsByReservationCode(code)) {
                return code;
            }
        }
        throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                "Could not generate a reservation code");
    }

    private ReservationResponse toResponse(Reservation reservation) {
        return toResponse(reservation, paidAmountFor(reservation.getId()));
    }

    private ReservationResponse toResponse(Reservation reservation, BigDecimal paidAmount) {
        Guest guest = reservation.getGuest();
        BigDecimal total = reservation.getTotalAmount() == null
                ? BigDecimal.ZERO
                : reservation.getTotalAmount();
        BigDecimal paid = paidAmount == null ? BigDecimal.ZERO : paidAmount;
        BigDecimal balance = total.subtract(paid).max(BigDecimal.ZERO);
        ReservationPaymentStatus paymentStatus;
        if (paid.compareTo(BigDecimal.ZERO) <= 0) {
            paymentStatus = ReservationPaymentStatus.UNPAID;
        } else if (paid.compareTo(total) >= 0) {
            paymentStatus = ReservationPaymentStatus.PAID;
        } else {
            paymentStatus = ReservationPaymentStatus.PARTIAL;
        }

        List<ReservationRoomResponse> rooms = reservation.getRooms().stream()
                .map(room -> new ReservationRoomResponse(
                        room.getId(),
                        room.getRoomType().getId(),
                        room.getRoomType().getName(),
                        room.getRoom() == null ? null : room.getRoom().getId(),
                        room.getRoom() == null ? null : room.getRoom().getRoomNumber(),
                        room.getNumberOfNights(),
                        room.getNightlyRate(),
                        room.getNightlyRate()
                                .multiply(BigDecimal.valueOf(room.getNumberOfNights()))
                                .setScale(2, RoundingMode.HALF_UP)))
                .toList();
        return new ReservationResponse(
                reservation.getId(),
                reservation.getReservationCode(),
                guest.getId(),
                (guest.getFirstName() + " " + guest.getLastName()).trim(),
                guest.getEmail(),
                guest.getPhone(),
                reservation.getCheckInDate(),
                reservation.getCheckOutDate(),
                reservation.getAdultCount(),
                reservation.getChildCount(),
                reservation.getStatus(),
                reservation.getTotalAmount(),
                paid,
                balance,
                paymentStatus,
                reservation.getSpecialRequests(),
                reservation.getBookedAt(),
                rooms,
                reservation.getCreatedAt(),
                reservation.getUpdatedAt());
    }

    private BigDecimal paidAmountFor(Long reservationId) {
        return toBigDecimal(paymentRepository.sumAmountByReservationId(
                reservationId, PaymentStatus.PAID));
    }

    private Map<Long, BigDecimal> paidAmountsFor(List<Reservation> reservations) {
        if (reservations.isEmpty()) {
            return Map.of();
        }
        List<Long> reservationIds = reservations.stream()
                .map(Reservation::getId)
                .toList();
        return paymentRepository.sumAmountByReservationIds(reservationIds, PaymentStatus.PAID).stream()
                .collect(Collectors.toMap(
                        row -> ((Number) row[0]).longValue(),
                        row -> toBigDecimal(row[1])));
    }

    private BigDecimal toBigDecimal(Object value) {
        if (value == null) {
            return BigDecimal.ZERO;
        }
        if (value instanceof BigDecimal decimal) {
            return decimal;
        }
        return new BigDecimal(value.toString());
    }

    private String normalizeQuery(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }

    private String normalizeOptional(String value) {
        if (value == null) {
            return null;
        }
        String normalized = value.trim();
        return normalized.isEmpty() ? null : normalized;
    }
}
