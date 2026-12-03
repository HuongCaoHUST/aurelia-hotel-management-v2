package com.aurelia.hotelmanager.dto.response;

import com.aurelia.hotelmanager.model.HousekeepingPriority;
import com.aurelia.hotelmanager.model.HousekeepingTaskStatus;
import com.aurelia.hotelmanager.model.HousekeepingTaskType;
import com.aurelia.hotelmanager.model.RoomStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record HousekeepingTaskResponse(
        Long id,
        Long roomId,
        String roomNumber,
        Integer floor,
        String roomTypeName,
        RoomStatus roomStatus,
        HousekeepingTaskType type,
        HousekeepingTaskStatus status,
        HousekeepingPriority priority,
        String title,
        String description,
        Long assigneeId,
        String assigneeName,
        LocalDate nextArrivalDate,
        String nextArrivalGuest,
        LocalDateTime completedAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
