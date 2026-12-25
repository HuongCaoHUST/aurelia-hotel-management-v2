package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.response.AvailabilityResponse;
import com.aurelia.hotelmanager.service.ReservationService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/public/rooms")
@RequiredArgsConstructor
public class PublicRoomSearchController {

    private final ReservationService reservationService;

    @GetMapping("/search")
    public List<AvailabilityResponse> search(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkIn,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkOut,
            @RequestParam(required = false) Integer guests) {
        return reservationService.availability(checkIn, checkOut, guests);
    }
}
