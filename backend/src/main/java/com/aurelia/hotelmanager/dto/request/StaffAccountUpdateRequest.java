package com.aurelia.hotelmanager.dto.request;

import com.aurelia.hotelmanager.model.AccountStatus;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class StaffAccountUpdateRequest {

    @NotBlank(message = "Full name is required")
    private String fullName;

    @NotBlank(message = "Email is required")
    @Email(message = "Email is invalid")
    private String email;

    private String department;

    @NotBlank(message = "Role is required")
    private String roleName;

    @NotNull(message = "Account status is required")
    private Boolean enabled;

    private AccountStatus status;
}
