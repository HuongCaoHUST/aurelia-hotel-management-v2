package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.request.CheckInRequest;
import com.aurelia.hotelmanager.dto.request.ReservationRequest;
import com.aurelia.hotelmanager.dto.response.AvailabilityResponse;
import com.aurelia.hotelmanager.dto.response.CheckInOptionResponse;
import com.aurelia.hotelmanager.dto.response.ReservationResponse;
import com.aurelia.hotelmanager.model.ReservationStatus;
import com.aurelia.hotelmanager.service.ReservationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/reservations")
@RequiredArgsConstructor
@PreAuthorize("hasAnyAuthority('RESERVATION_VIEW', 'RESERVATION_MANAGE')")
public class ReservationController {

    private final ReservationService reservationService;

    @GetMapping
    public List<ReservationResponse> list(
            @RequestParam(required = false) ReservationStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String q) {
        return reservationService.list(status, from, to, q);
    }

    @GetMapping("/availability")
    public List<AvailabilityResponse> availability(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkIn,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkOut,
            @RequestParam(required = false) Integer guests) {
        return reservationService.availability(checkIn, checkOut, guests);
    }

    @GetMapping("/{id}")
    public ReservationResponse get(@PathVariable Long id) {
        return reservationService.get(id);
    }

    @PostMapping
    @PreAuthorize("hasAuthority('RESERVATION_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public ReservationResponse create(@Valid @RequestBody ReservationRequest request) {
        return reservationService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('RESERVATION_MANAGE')")
    public ReservationResponse update(@PathVariable Long id,
                                      @Valid @RequestBody ReservationRequest request) {
        return reservationService.update(id, request);
    }

    @PostMapping("/{id}/confirm")
    @PreAuthorize("hasAuthority('RESERVATION_MANAGE')")
    public ReservationResponse confirm(@PathVariable Long id) {
        return reservationService.confirm(id);
    }

    @GetMapping("/{id}/check-in-options")
    public List<CheckInOptionResponse> checkInOptions(@PathVariable Long id) {
        return reservationService.checkInOptions(id);
    }

    @PostMapping("/{id}/check-in")
    @PreAuthorize("hasAuthority('RESERVATION_MANAGE')")
    public ReservationResponse checkIn(@PathVariable Long id,
                                       @Valid @RequestBody(required = false) CheckInRequest request) {
        return reservationService.checkIn(id, request);
    }

    @PostMapping("/{id}/check-out")
    @PreAuthorize("hasAuthority('RESERVATION_MANAGE')")
    public ReservationResponse checkOut(@PathVariable Long id) {
        return reservationService.checkOut(id);
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAuthority('RESERVATION_MANAGE')")
    public ReservationResponse cancel(@PathVariable Long id) {
        return reservationService.cancel(id);
    }
}
