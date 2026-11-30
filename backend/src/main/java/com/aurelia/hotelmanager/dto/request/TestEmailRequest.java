package com.aurelia.hotelmanager.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class TestEmailRequest {

    @NotBlank(message = "Recipient email is required")
    @Email(message = "Recipient email is invalid")
    private String recipient;
}
