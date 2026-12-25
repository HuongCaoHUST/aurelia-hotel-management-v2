package com.aurelia.hotelmanager.repository;

import com.aurelia.hotelmanager.model.ReservationRoom;
import com.aurelia.hotelmanager.model.ReservationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

@Repository
public interface ReservationRoomRepository extends JpaRepository<ReservationRoom, Long>, JpaSpecificationExecutor<ReservationRoom> {

    List<ReservationRoom> findAllByReservationId(Long reservationId);

    List<ReservationRoom> findAllByRoomId(Long roomId);

    @Query("""
            select rr from ReservationRoom rr
            join fetch rr.reservation r
            join fetch r.guest
            where rr.room.id = :roomId
              and r.status in :statuses
              and r.checkInDate >= :from
            order by r.checkInDate asc, r.id asc
            """)
    List<ReservationRoom> findUpcomingByRoomId(
            @Param("roomId") Long roomId,
            @Param("from") LocalDate from,
            @Param("statuses") Collection<ReservationStatus> statuses);

    boolean existsByRoomId(Long roomId);

    boolean existsByRoomTypeId(Long roomTypeId);

    @Query("""
            select rr from ReservationRoom rr
            join rr.reservation r
            where rr.roomType.id = :roomTypeId
              and r.id <> :excludeReservationId
              and r.status in :statuses
              and r.checkInDate < :checkOut
              and r.checkOutDate > :checkIn
            """)
    List<ReservationRoom> findOverlappingByRoomType(
            @Param("roomTypeId") Long roomTypeId,
            @Param("checkIn") LocalDate checkIn,
            @Param("checkOut") LocalDate checkOut,
            @Param("excludeReservationId") Long excludeReservationId,
            @Param("statuses") Collection<ReservationStatus> statuses);

    @Query("""
            select rr from ReservationRoom rr
            join rr.reservation r
            where rr.room.id = :roomId
              and r.id <> :excludeReservationId
              and r.status in :statuses
              and r.checkInDate < :checkOut
              and r.checkOutDate > :checkIn
            """)
    List<ReservationRoom> findOverlappingByRoomId(
            @Param("roomId") Long roomId,
            @Param("checkIn") LocalDate checkIn,
            @Param("checkOut") LocalDate checkOut,
            @Param("excludeReservationId") Long excludeReservationId,
            @Param("statuses") Collection<ReservationStatus> statuses);
}
