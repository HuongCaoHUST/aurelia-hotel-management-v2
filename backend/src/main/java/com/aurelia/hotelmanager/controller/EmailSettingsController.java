package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.request.EmailSettingsRequest;
import com.aurelia.hotelmanager.dto.request.TestEmailRequest;
import com.aurelia.hotelmanager.dto.response.EmailSettingsResponse;
import com.aurelia.hotelmanager.service.EmailService;
import com.aurelia.hotelmanager.service.EmailSettingsService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/settings/email")
@RequiredArgsConstructor
@PreAuthorize("hasAnyAuthority('SETTINGS_VIEW', 'SETTINGS_MANAGE')")
public class EmailSettingsController {

    private final EmailSettingsService emailSettingsService;
    private final EmailService emailService;

    @GetMapping
    public EmailSettingsResponse get() {
        return emailSettingsService.get();
    }

    @PutMapping
    @PreAuthorize("hasAuthority('SETTINGS_MANAGE')")
    public EmailSettingsResponse update(@Valid @RequestBody EmailSettingsRequest request) {
        return emailSettingsService.update(request);
    }

    @PostMapping("/test")
    @PreAuthorize("hasAuthority('SETTINGS_MANAGE')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void sendTestEmail(@Valid @RequestBody TestEmailRequest request) {
        emailService.sendTestEmail(request.getRecipient());
    }
}
