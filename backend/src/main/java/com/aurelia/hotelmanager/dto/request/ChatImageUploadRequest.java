package com.aurelia.hotelmanager.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ChatImageUploadRequest {

    @NotBlank(message = "Image data is required")
    private String imageBase64;

    @Size(max = 120)
    private String contentType;

    @Size(max = 255)
    private String filename;
}
