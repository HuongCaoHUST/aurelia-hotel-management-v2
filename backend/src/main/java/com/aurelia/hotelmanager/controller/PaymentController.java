package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.request.PaymentRequest;
import com.aurelia.hotelmanager.dto.response.PageResponse;
import com.aurelia.hotelmanager.dto.response.PaymentResponse;
import com.aurelia.hotelmanager.dto.response.PaymentSummaryResponse;
import com.aurelia.hotelmanager.model.PaymentMethod;
import com.aurelia.hotelmanager.model.PaymentStatus;
import com.aurelia.hotelmanager.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/payments")
@RequiredArgsConstructor
@PreAuthorize("hasAnyAuthority('PAYMENT_VIEW', 'PAYMENT_MANAGE')")
public class PaymentController {

    private final PaymentService paymentService;

    @GetMapping
    public PageResponse<PaymentResponse> list(
            @RequestParam(required = false) PaymentStatus status,
            @RequestParam(required = false) PaymentMethod method,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return paymentService.list(status, method, q, page, size);
    }

    @GetMapping("/summary")
    public PaymentSummaryResponse summary() {
        return paymentService.summary();
    }

    @GetMapping("/reservation/{reservationId}")
    public List<PaymentResponse> listByReservation(@PathVariable Long reservationId) {
        return paymentService.listByReservation(reservationId);
    }

    @PostMapping
    @PreAuthorize("hasAuthority('PAYMENT_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public PaymentResponse create(@Valid @RequestBody PaymentRequest request) {
        return paymentService.create(request);
    }

    @PostMapping("/{id}/refund")
    @PreAuthorize("hasAuthority('PAYMENT_MANAGE')")
    public PaymentResponse refund(@PathVariable Long id) {
        return paymentService.refund(id);
    }

    @PostMapping("/{id}/mark-paid")
    @PreAuthorize("hasAuthority('PAYMENT_MANAGE')")
    public PaymentResponse markPaid(@PathVariable Long id) {
        return paymentService.markPaid(id);
    }
}
