package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.HousekeepingTaskRequest;
import com.aurelia.hotelmanager.dto.response.HousekeepingOptionsResponse;
import com.aurelia.hotelmanager.dto.response.HousekeepingRoomOptionResponse;
import com.aurelia.hotelmanager.dto.response.HousekeepingStaffOptionResponse;
import com.aurelia.hotelmanager.dto.response.HousekeepingTaskResponse;
import com.aurelia.hotelmanager.model.AccountStatus;
import com.aurelia.hotelmanager.model.HousekeepingPriority;
import com.aurelia.hotelmanager.model.HousekeepingTask;
import com.aurelia.hotelmanager.model.HousekeepingTaskStatus;
import com.aurelia.hotelmanager.model.HousekeepingTaskType;
import com.aurelia.hotelmanager.model.Room;
import com.aurelia.hotelmanager.model.RoomStatus;
import com.aurelia.hotelmanager.model.User;
import com.aurelia.hotelmanager.repository.HousekeepingTaskRepository;
import com.aurelia.hotelmanager.repository.RoomRepository;
import com.aurelia.hotelmanager.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class HousekeepingService {

    private static final List<HousekeepingTaskStatus> ACTIVE_STATUSES = List.of(
            HousekeepingTaskStatus.PENDING,
            HousekeepingTaskStatus.IN_PROGRESS);

    private final HousekeepingTaskRepository taskRepository;
    private final RoomRepository roomRepository;
    private final UserRepository userRepository;

    public List<HousekeepingTaskResponse> list(HousekeepingTaskStatus status,
                                               HousekeepingTaskType type,
                                               String query) {
        String needle = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        return taskRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(task -> status == null || task.getStatus() == status)
                .filter(task -> type == null || task.getType() == type)
                .filter(task -> needle.isEmpty() || matches(task, needle))
                .map(this::toResponse)
                .toList();
    }

    public HousekeepingOptionsResponse options() {
        List<HousekeepingRoomOptionResponse> rooms = roomRepository
                .findAll(Sort.by(Sort.Order.asc("floor"), Sort.Order.asc("roomNumber")))
                .stream()
                .map(room -> new HousekeepingRoomOptionResponse(
                        room.getId(),
                        room.getRoomNumber(),
                        room.getFloor(),
                        room.getRoomType().getName(),
                        room.getStatus()))
                .toList();
        List<HousekeepingStaffOptionResponse> staff = userRepository.findAll().stream()
                .filter(user -> user.getStatus() == AccountStatus.ACTIVE)
                .sorted(Comparator.comparing(this::fullName, String.CASE_INSENSITIVE_ORDER))
                .map(user -> new HousekeepingStaffOptionResponse(
                        user.getId(),
                        fullName(user),
                        roleName(user),
                        user.getDepartment()))
                .toList();
        return new HousekeepingOptionsResponse(rooms, staff);
    }

    @Transactional
    public HousekeepingTaskResponse create(HousekeepingTaskRequest request) {
        HousekeepingTask task = HousekeepingTask.builder()
                .room(findRoom(request.getRoomId()))
                .type(request.getType())
                .status(HousekeepingTaskStatus.PENDING)
                .priority(request.getPriority() == null
                        ? HousekeepingPriority.NORMAL
                        : request.getPriority())
                .title(request.getTitle().trim())
                .description(normalize(request.getDescription()))
                .assignee(findAssignee(request.getAssigneeId()))
                .build();
        return toResponse(taskRepository.save(task));
    }

    @Transactional
    public HousekeepingTaskResponse update(Long id, HousekeepingTaskRequest request) {
        HousekeepingTask task = findTask(id);
        task.setRoom(findRoom(request.getRoomId()));
        task.setType(request.getType());
        task.setPriority(request.getPriority() == null
                ? HousekeepingPriority.NORMAL
                : request.getPriority());
        task.setTitle(request.getTitle().trim());
        task.setDescription(normalize(request.getDescription()));
        task.setAssignee(findAssignee(request.getAssigneeId()));
        if (task.getStatus() == HousekeepingTaskStatus.IN_PROGRESS) {
            applyRoomStatus(task);
        }
        return toResponse(taskRepository.save(task));
    }

    @Transactional
    public HousekeepingTaskResponse updateStatus(Long id, HousekeepingTaskStatus status) {
        HousekeepingTask task = findTask(id);
        task.setStatus(status);
        if (status == HousekeepingTaskStatus.IN_PROGRESS) {
            task.setCompletedAt(null);
            applyRoomStatus(task);
        } else if (status == HousekeepingTaskStatus.DONE) {
            task.setCompletedAt(LocalDateTime.now());
            if (!hasOtherActiveTasks(task)) {
                markRoomAvailable(task.getRoom());
            }
        } else {
            task.setCompletedAt(null);
        }
        return toResponse(taskRepository.save(task));
    }

    @Transactional
    public void delete(Long id) {
        HousekeepingTask task = findTask(id);
        Room room = task.getRoom();
        boolean hasOtherActiveTasks = hasOtherActiveTasks(task);
        taskRepository.delete(task);
        if (!hasOtherActiveTasks) {
            markRoomAvailable(room);
        }
    }

    private boolean hasOtherActiveTasks(HousekeepingTask task) {
        return taskRepository.existsByRoomIdAndStatusInAndIdNot(
                task.getRoom().getId(), ACTIVE_STATUSES, task.getId());
    }

    private void applyRoomStatus(HousekeepingTask task) {
        RoomStatus target = switch (task.getType()) {
            case CLEANING -> RoomStatus.CLEANING;
            case MAINTENANCE -> RoomStatus.MAINTENANCE;
            case INSPECTION -> null;
        };
        Room room = task.getRoom();
        if (target == null || room.getStatus() == RoomStatus.OCCUPIED) {
            return;
        }
        room.setStatus(target);
        roomRepository.save(room);
    }

    private void markRoomAvailable(Room room) {
        if (room.getStatus() == RoomStatus.CLEANING || room.getStatus() == RoomStatus.MAINTENANCE) {
            room.setStatus(RoomStatus.AVAILABLE);
            roomRepository.save(room);
        }
    }

    private HousekeepingTask findTask(Long id) {
        return taskRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Housekeeping task not found"));
    }

    private Room findRoom(Long id) {
        return roomRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Room not found"));
    }

    private User findAssignee(Long id) {
        if (id == null) {
            return null;
        }
        return userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Assignee not found"));
    }

    private boolean matches(HousekeepingTask task, String needle) {
        return Stream.of(
                        task.getTitle(),
                        task.getDescription(),
                        task.getRoom().getRoomNumber(),
                        task.getRoom().getRoomType().getName(),
                        task.getAssignee() == null ? null : fullName(task.getAssignee()))
                .filter(Objects::nonNull)
                .anyMatch(value -> value.toLowerCase(Locale.ROOT).contains(needle));
    }

    private String fullName(User user) {
        return (user.getFirstName() + " " + user.getLastName()).trim();
    }

    private String roleName(User user) {
        return user.getRoles().stream()
                .map(role -> role.getName())
                .findFirst()
                .orElse(null);
    }

    private String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private HousekeepingTaskResponse toResponse(HousekeepingTask task) {
        Room room = task.getRoom();
        User assignee = task.getAssignee();
        return new HousekeepingTaskResponse(
                task.getId(),
                room.getId(),
                room.getRoomNumber(),
                room.getFloor(),
                room.getRoomType().getName(),
                room.getStatus(),
                task.getType(),
                task.getStatus(),
                task.getPriority(),
                task.getTitle(),
                task.getDescription(),
                assignee == null ? null : assignee.getId(),
                assignee == null ? null : fullName(assignee),
                task.getCompletedAt(),
                task.getCreatedAt(),
                task.getUpdatedAt());
    }
}
