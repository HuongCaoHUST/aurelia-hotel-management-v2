package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.request.GuestRequest;
import com.aurelia.hotelmanager.dto.response.GuestResponse;
import com.aurelia.hotelmanager.dto.response.PageResponse;
import com.aurelia.hotelmanager.service.GuestService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/guests")
@RequiredArgsConstructor
@PreAuthorize("hasAnyAuthority('GUEST_VIEW', 'GUEST_MANAGE')")
public class GuestController {

    private final GuestService guestService;

    @GetMapping
    public PageResponse<GuestResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return guestService.list(q, page, size);
    }

    @GetMapping("/{id}")
    public GuestResponse get(@PathVariable Long id) {
        return guestService.get(id);
    }

    @PostMapping
    @PreAuthorize("hasAuthority('GUEST_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public GuestResponse create(@Valid @RequestBody GuestRequest request) {
        return guestService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('GUEST_MANAGE')")
    public GuestResponse update(@PathVariable Long id,
                                @Valid @RequestBody GuestRequest request) {
        return guestService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('GUEST_MANAGE')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        guestService.delete(id);
    }
}
