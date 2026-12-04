package com.aurelia.hotelmanager.dto.request;

import jakarta.validation.constraints.NotNull;

import java.util.List;

public record RolePermissionsUpdateRequest(
        @NotNull(message = "Permission list cannot be empty")
        List<Long> permissionIds
) {
}
