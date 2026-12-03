package com.aurelia.hotelmanager.dto.request;

import com.aurelia.hotelmanager.model.HousekeepingTaskStatus;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class HousekeepingTaskStatusRequest {

    @NotNull(message = "Status is required")
    private HousekeepingTaskStatus status;
}
