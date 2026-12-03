package com.aurelia.hotelmanager.repository;

import com.aurelia.hotelmanager.model.Payment;
import com.aurelia.hotelmanager.model.PaymentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Long>, JpaSpecificationExecutor<Payment> {

    Optional<Payment> findByTransactionReference(String transactionReference);

    List<Payment> findAllByReservationId(Long reservationId);

    List<Payment> findAllByStatus(PaymentStatus status);

    List<Payment> findAllByOrderByCreatedAtDesc();

    @Query("""
            select payment.reservation.id, coalesce(sum(payment.amount), 0)
            from Payment payment
            where payment.status = :status
              and payment.reservation.id in :reservationIds
            group by payment.reservation.id
            """)
    List<Object[]> sumAmountByReservationIds(
            @Param("reservationIds") Collection<Long> reservationIds,
            @Param("status") PaymentStatus status);

    @Query("""
            select coalesce(sum(payment.amount), 0)
            from Payment payment
            where payment.reservation.id = :reservationId
              and payment.status = :status
            """)
    BigDecimal sumAmountByReservationId(
            @Param("reservationId") Long reservationId,
            @Param("status") PaymentStatus status);
}
