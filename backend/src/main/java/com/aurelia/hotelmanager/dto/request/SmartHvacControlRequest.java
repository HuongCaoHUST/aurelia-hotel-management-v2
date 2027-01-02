package com.aurelia.hotelmanager.dto.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record SmartHvacControlRequest(
        @NotBlank @Email String email,
        @NotNull Boolean power,
        @NotNull @DecimalMin("16.0") @DecimalMax("30.0") Double temperature,
        @NotBlank @Pattern(regexp = "cool|heat|fan") String operationMode,
        @NotBlank @Pattern(regexp = "low|medium|high|auto") String fanSpeed) {
}
