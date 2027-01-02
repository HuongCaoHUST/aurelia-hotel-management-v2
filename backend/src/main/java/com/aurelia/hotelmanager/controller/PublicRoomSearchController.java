package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.response.AvailabilityResponse;
import com.aurelia.hotelmanager.model.RoomPhoto;
import com.aurelia.hotelmanager.repository.RoomPhotoRepository;
import com.aurelia.hotelmanager.service.ReservationService;
import com.aurelia.hotelmanager.service.RoomImageStorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/public/rooms")
@RequiredArgsConstructor
public class PublicRoomSearchController {

    private final ReservationService reservationService;
    private final RoomPhotoRepository roomPhotoRepository;
    private final RoomImageStorageService roomImageStorageService;

    @GetMapping("/search")
    public List<AvailabilityResponse> search(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkIn,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkOut,
            @RequestParam(required = false) Integer guests) {
        return reservationService.availability(checkIn, checkOut, guests);
    }

    @GetMapping("/images/{photoId}")
    public ResponseEntity<Resource> image(@PathVariable Long photoId) {
        RoomPhoto photo = roomPhotoRepository.findById(photoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Room image not found"));
        RoomImageStorageService.RoomImageFile image = roomImageStorageService.open(photo);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(image.contentType()))
                .contentLength(image.size())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .header("X-Content-Type-Options", "nosniff")
                .body(new InputStreamResource(image.stream()));
    }
}
