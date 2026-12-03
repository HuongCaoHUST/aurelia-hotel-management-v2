package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.response.AuditLogResponse;
import com.aurelia.hotelmanager.service.AuditLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/audit-logs")
@RequiredArgsConstructor
public class AuditLogController {

    private final AuditLogService auditLogService;

    @GetMapping
    @PreAuthorize("hasAuthority('AUDIT_VIEW')")
    public List<AuditLogResponse> list(@RequestParam(required = false) String q,
                                       @RequestParam(required = false) String action) {
        return auditLogService.list(q, action);
    }
}
