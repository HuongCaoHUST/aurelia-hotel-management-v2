package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.request.AmenityGroupRequest;
import com.aurelia.hotelmanager.dto.request.AmenityRequest;
import com.aurelia.hotelmanager.dto.response.AmenityGroupResponse;
import com.aurelia.hotelmanager.dto.response.AmenityResponse;
import com.aurelia.hotelmanager.service.AmenitySeedService;
import com.aurelia.hotelmanager.service.AmenityService;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/amenities")
@RequiredArgsConstructor
@PreAuthorize("hasAnyAuthority('AMENITY_VIEW', 'AMENITY_MANAGE')")
public class AmenityController {

    private final AmenityService amenityService;
    private final AmenitySeedService amenitySeedService;

    @PostMapping("/seed-defaults")
    @PreAuthorize("hasAuthority('AMENITY_MANAGE')")
    public Map<String, Integer> seedDefaults() {
        return Map.of("created", amenitySeedService.seedDefaults());
    }

    @GetMapping("/groups")
    public List<AmenityGroupResponse> listGroups() {
        return amenityService.listGroups();
    }

    @PostMapping("/groups")
    @PreAuthorize("hasAuthority('AMENITY_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public AmenityGroupResponse createGroup(@Valid @RequestBody AmenityGroupRequest request) {
        return amenityService.createGroup(request);
    }

    @PutMapping("/groups/{id}")
    @PreAuthorize("hasAuthority('AMENITY_MANAGE')")
    public AmenityGroupResponse updateGroup(@PathVariable Long id,
                                            @Valid @RequestBody AmenityGroupRequest request) {
        return amenityService.updateGroup(id, request);
    }

    @DeleteMapping("/groups/{id}")
    @PreAuthorize("hasAuthority('AMENITY_MANAGE')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteGroup(@PathVariable Long id) {
        amenityService.deleteGroup(id);
    }

    @GetMapping
    public List<AmenityResponse> listAmenities() {
        return amenityService.listAmenities();
    }

    @PostMapping
    @PreAuthorize("hasAuthority('AMENITY_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public AmenityResponse createAmenity(@Valid @RequestBody AmenityRequest request) {
        return amenityService.createAmenity(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('AMENITY_MANAGE')")
    public AmenityResponse updateAmenity(@PathVariable Long id,
                                         @Valid @RequestBody AmenityRequest request) {
        return amenityService.updateAmenity(id, request);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('AMENITY_MANAGE')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAmenity(@PathVariable Long id) {
        amenityService.deleteAmenity(id);
    }
}
