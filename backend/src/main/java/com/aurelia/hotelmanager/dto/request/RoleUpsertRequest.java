package com.aurelia.hotelmanager.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public record RoleUpsertRequest(
        @NotBlank(message = "Role name is required")
        @Size(max = 80, message = "Role name must not exceed 80 characters")
        String name,
        @Size(max = 500, message = "Description must not exceed 500 characters")
        String description,
        List<Long> permissionIds
) {
}
