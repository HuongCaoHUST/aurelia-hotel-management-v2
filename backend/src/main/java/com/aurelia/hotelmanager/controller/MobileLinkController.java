package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.response.MobileLinkResponse;
import com.aurelia.hotelmanager.service.MobileLinkService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/settings/mobile-link")
@RequiredArgsConstructor
@PreAuthorize("hasAnyAuthority('SETTINGS_VIEW', 'SETTINGS_MANAGE')")
public class MobileLinkController {

    private final MobileLinkService mobileLinkService;

    @GetMapping
    public MobileLinkResponse get() {
        return mobileLinkService.getLink();
    }
}
