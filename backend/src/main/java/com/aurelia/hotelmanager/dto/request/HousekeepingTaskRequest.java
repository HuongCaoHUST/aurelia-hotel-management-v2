package com.aurelia.hotelmanager.dto.request;

import com.aurelia.hotelmanager.model.HousekeepingPriority;
import com.aurelia.hotelmanager.model.HousekeepingTaskType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class HousekeepingTaskRequest {

    @NotNull(message = "Room is required")
    private Long roomId;

    @NotNull(message = "Task type is required")
    private HousekeepingTaskType type;

    private HousekeepingPriority priority;

    @NotBlank(message = "Title is required")
    @Size(max = 160)
    private String title;

    @Size(max = 1000)
    private String description;

    private Long assigneeId;
}
