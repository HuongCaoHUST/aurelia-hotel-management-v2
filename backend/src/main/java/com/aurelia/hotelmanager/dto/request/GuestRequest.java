package com.aurelia.hotelmanager.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;

@Data
public class GuestRequest {

    @NotBlank(message = "First name is required")
    @Size(max = 80)
    private String firstName;

    @NotBlank(message = "Last name is required")
    @Size(max = 80)
    private String lastName;

    @Email(message = "Email is invalid")
    @Size(max = 160)
    private String email;

    @Size(max = 30)
    private String phone;

    @Size(max = 50)
    private String identityNumber;

    @Size(max = 80)
    private String nationality;

    private LocalDate dateOfBirth;

    @Size(max = 300)
    private String address;

    @Size(max = 1000)
    private String notes;
}
