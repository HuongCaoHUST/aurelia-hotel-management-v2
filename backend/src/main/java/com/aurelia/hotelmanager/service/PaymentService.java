package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.PaymentRequest;
import com.aurelia.hotelmanager.dto.response.PageResponse;
import com.aurelia.hotelmanager.dto.response.PaymentResponse;
import com.aurelia.hotelmanager.dto.response.PaymentSummaryResponse;
import com.aurelia.hotelmanager.mapper.PaymentMapper;
import com.aurelia.hotelmanager.model.Payment;
import com.aurelia.hotelmanager.model.PaymentMethod;
import com.aurelia.hotelmanager.model.PaymentStatus;
import com.aurelia.hotelmanager.model.Reservation;
import com.aurelia.hotelmanager.model.ReservationStatus;
import com.aurelia.hotelmanager.repository.PaymentRepository;
import com.aurelia.hotelmanager.repository.ReservationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final ReservationRepository reservationRepository;
    private final PaymentMapper paymentMapper;

    public PageResponse<PaymentResponse> list(PaymentStatus status,
                                              PaymentMethod method,
                                              String query,
                                              int page,
                                              int size) {
        String needle = normalizeQuery(query);
        List<PaymentResponse> payments = paymentRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(payment -> status == null || payment.getStatus() == status)
                .filter(payment -> method == null || payment.getMethod() == method)
                .filter(payment -> matches(payment, needle))
                .map(paymentMapper::toResponse)
                .toList();
        return PageResponse.of(payments, page, size);
    }

    public PaymentSummaryResponse summary() {
        BigDecimal paid = BigDecimal.ZERO;
        BigDecimal pending = BigDecimal.ZERO;
        BigDecimal refunded = BigDecimal.ZERO;
        for (Payment payment : paymentRepository.findAll()) {
            BigDecimal amount = payment.getAmount() == null ? BigDecimal.ZERO : payment.getAmount();
            switch (payment.getStatus()) {
                case PAID -> paid = paid.add(amount);
                case PENDING -> pending = pending.add(amount);
                case REFUNDED -> refunded = refunded.add(amount);
                default -> {
                }
            }
        }
        return new PaymentSummaryResponse(paid, pending, refunded);
    }

    public List<PaymentResponse> listByReservation(Long reservationId) {
        ensureReservationExists(reservationId);
        return paymentRepository.findAllByReservationId(reservationId).stream()
                .sorted((first, second) -> second.getCreatedAt().compareTo(first.getCreatedAt()))
                .map(paymentMapper::toResponse)
                .toList();
    }

    @Transactional
    public PaymentResponse create(PaymentRequest request) {
        Reservation reservation = reservationRepository.findById(request.getReservationId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Reservation not found"));
        if (reservation.getStatus() == ReservationStatus.CANCELLED
                || reservation.getStatus() == ReservationStatus.NO_SHOW) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Cannot record a payment for a cancelled reservation");
        }

        PaymentStatus status = request.getStatus() == null
                ? PaymentStatus.PAID
                : request.getStatus();
        if (status == PaymentStatus.REFUNDED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Use the refund action to refund a payment");
        }

        BigDecimal paidAmount = paidAmount(reservation.getId());
        BigDecimal remaining = reservation.getTotalAmount().subtract(paidAmount);
        if (request.getAmount().compareTo(remaining) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Payment exceeds the remaining balance of " + remaining);
        }

        String reference = normalizeOptional(request.getTransactionReference());
        if (reference != null) {
            paymentRepository.findByTransactionReference(reference).ifPresent(existing -> {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Transaction reference is already used");
            });
        }

        Payment payment = Payment.builder()
                .reservation(reservation)
                .amount(request.getAmount())
                .method(request.getMethod())
                .status(status)
                .transactionReference(reference)
                .paidAt(request.getPaidAt() == null && status == PaymentStatus.PAID
                        ? LocalDateTime.now()
                        : request.getPaidAt())
                .build();

        return paymentMapper.toResponse(paymentRepository.save(payment));
    }

    @Transactional
    public PaymentResponse refund(Long id) {
        Payment payment = paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Payment not found"));
        if (payment.getStatus() != PaymentStatus.PAID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only paid payments can be refunded");
        }
        payment.setStatus(PaymentStatus.REFUNDED);
        return paymentMapper.toResponse(paymentRepository.save(payment));
    }

    @Transactional
    public PaymentResponse markPaid(Long id) {
        Payment payment = paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Payment not found"));
        if (payment.getStatus() != PaymentStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only pending payments can be marked as paid");
        }
        Reservation reservation = payment.getReservation();
        BigDecimal remaining = reservation.getTotalAmount()
                .subtract(paidAmount(reservation.getId()));
        if (payment.getAmount().compareTo(remaining) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Payment exceeds the remaining balance of " + remaining);
        }
        payment.setStatus(PaymentStatus.PAID);
        if (payment.getPaidAt() == null) {
            payment.setPaidAt(LocalDateTime.now());
        }
        return paymentMapper.toResponse(paymentRepository.save(payment));
    }

    private BigDecimal paidAmount(Long reservationId) {
        return paymentRepository.findAllByReservationId(reservationId).stream()
                .filter(payment -> payment.getStatus() == PaymentStatus.PAID)
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private boolean matches(Payment payment, String needle) {
        if (needle.isEmpty()) {
            return true;
        }
        Reservation reservation = payment.getReservation();
        String guestName = (reservation.getGuest().getFirstName() + " "
                + reservation.getGuest().getLastName()).trim();
        return Stream.of(
                        reservation.getReservationCode(),
                        guestName,
                        payment.getTransactionReference())
                .filter(value -> value != null)
                .map(value -> value.toLowerCase(Locale.ROOT))
                .anyMatch(value -> value.contains(needle));
    }

    private void ensureReservationExists(Long reservationId) {
        if (!reservationRepository.existsById(reservationId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Reservation not found");
        }
    }

    private String normalizeQuery(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }

    private String normalizeOptional(String value) {
        if (value == null) {
            return null;
        }
        String normalized = value.trim();
        return normalized.isEmpty() ? null : normalized;
    }
}
