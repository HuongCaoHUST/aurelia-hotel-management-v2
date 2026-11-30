package com.aurelia.hotelmanager.dto.request;

import com.aurelia.hotelmanager.model.EmailSecurity;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class EmailSettingsRequest {

    private boolean enabled;

    @NotBlank(message = "SMTP host is required")
    @Size(max = 120)
    private String host;

    @NotNull(message = "SMTP port is required")
    @Min(value = 1, message = "SMTP port is invalid")
    @Max(value = 65535, message = "SMTP port is invalid")
    private Integer port;

    @NotBlank(message = "Sender email is required")
    @Email(message = "Sender email is invalid")
    @Size(max = 160)
    private String username;

    @Size(max = 200)
    private String password;

    @Size(max = 120)
    private String fromName;

    @Email(message = "From address is invalid")
    @Size(max = 160)
    private String fromAddress;

    @Email(message = "Reply-to address is invalid")
    @Size(max = 160)
    private String replyTo;

    @NotNull(message = "Security mode is required")
    private EmailSecurity security;
}
