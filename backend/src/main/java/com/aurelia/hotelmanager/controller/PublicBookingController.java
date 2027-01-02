package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.request.PublicBookingRequest;
import com.aurelia.hotelmanager.dto.response.PublicReservationStatusResponse;
import com.aurelia.hotelmanager.dto.response.ReservationResponse;
import com.aurelia.hotelmanager.service.PublicBookingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/public/booking")
@RequiredArgsConstructor
public class PublicBookingController {

    private final PublicBookingService publicBookingService;

    @PostMapping("/reservations")
    @ResponseStatus(HttpStatus.CREATED)
    public ReservationResponse create(@Valid @RequestBody PublicBookingRequest request) {
        return publicBookingService.create(request);
    }

    @GetMapping("/reservations/{reservationCode}/status")
    public PublicReservationStatusResponse status(@PathVariable String reservationCode,
                                                  @RequestParam String email) {
        return publicBookingService.status(reservationCode, email);
    }

}
