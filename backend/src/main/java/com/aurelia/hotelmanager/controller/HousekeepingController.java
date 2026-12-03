package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.request.HousekeepingTaskRequest;
import com.aurelia.hotelmanager.dto.request.HousekeepingTaskStatusRequest;
import com.aurelia.hotelmanager.dto.response.HousekeepingOptionsResponse;
import com.aurelia.hotelmanager.dto.response.HousekeepingTaskResponse;
import com.aurelia.hotelmanager.model.HousekeepingTaskStatus;
import com.aurelia.hotelmanager.model.HousekeepingTaskType;
import com.aurelia.hotelmanager.service.HousekeepingService;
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
@RequestMapping("/housekeeping")
@RequiredArgsConstructor
@PreAuthorize("hasAnyAuthority('HOUSEKEEPING_VIEW', 'HOUSEKEEPING_MANAGE')")
public class HousekeepingController {

    private final HousekeepingService housekeepingService;

    @GetMapping("/tasks")
    public List<HousekeepingTaskResponse> list(
            @RequestParam(required = false) HousekeepingTaskStatus status,
            @RequestParam(required = false) HousekeepingTaskType type,
            @RequestParam(required = false) String q) {
        return housekeepingService.list(status, type, q);
    }

    @GetMapping("/options")
    public HousekeepingOptionsResponse options() {
        return housekeepingService.options();
    }

    @PostMapping("/tasks")
    @PreAuthorize("hasAuthority('HOUSEKEEPING_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public HousekeepingTaskResponse create(@Valid @RequestBody HousekeepingTaskRequest request) {
        return housekeepingService.create(request);
    }

    @PutMapping("/tasks/{id}")
    @PreAuthorize("hasAuthority('HOUSEKEEPING_MANAGE')")
    public HousekeepingTaskResponse update(@PathVariable Long id,
                                           @Valid @RequestBody HousekeepingTaskRequest request) {
        return housekeepingService.update(id, request);
    }

    @PutMapping("/tasks/{id}/status")
    @PreAuthorize("hasAuthority('HOUSEKEEPING_MANAGE')")
    public HousekeepingTaskResponse updateStatus(@PathVariable Long id,
                                                 @Valid @RequestBody HousekeepingTaskStatusRequest request) {
        return housekeepingService.updateStatus(id, request.getStatus());
    }

    @DeleteMapping("/tasks/{id}")
    @PreAuthorize("hasAuthority('HOUSEKEEPING_MANAGE')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        housekeepingService.delete(id);
    }
}
