package com.aurelia.hotelmanager.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ChatStartRequest {

    @NotBlank(message = "Name is required")
    @Size(max = 160, message = "Name is too long")
    private String name;
}
