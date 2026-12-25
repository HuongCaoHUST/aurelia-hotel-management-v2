package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.response.DashboardSummaryResponse;
import com.aurelia.hotelmanager.model.Guest;
import com.aurelia.hotelmanager.model.HousekeepingTask;
import com.aurelia.hotelmanager.model.HousekeepingTaskStatus;
import com.aurelia.hotelmanager.model.Payment;
import com.aurelia.hotelmanager.model.PaymentStatus;
import com.aurelia.hotelmanager.model.Reservation;
import com.aurelia.hotelmanager.model.ReservationRoom;
import com.aurelia.hotelmanager.model.ReservationStatus;
import com.aurelia.hotelmanager.model.Room;
import com.aurelia.hotelmanager.model.RoomStatus;
import com.aurelia.hotelmanager.model.RoomType;
import com.aurelia.hotelmanager.repository.AuditLogRepository;
import com.aurelia.hotelmanager.repository.HousekeepingTaskRepository;
import com.aurelia.hotelmanager.repository.PaymentRepository;
import com.aurelia.hotelmanager.repository.ReservationRepository;
import com.aurelia.hotelmanager.repository.RoomRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {

    @Mock
    private ReservationRepository reservationRepository;
    @Mock
    private RoomRepository roomRepository;
    @Mock
    private HousekeepingTaskRepository housekeepingTaskRepository;
    @Mock
    private PaymentRepository paymentRepository;
    @Mock
    private AuditLogRepository auditLogRepository;

    @InjectMocks
    private DashboardService dashboardService;

    @Test
    void returnsEmptySummaryWhenThereIsNoData() {
        when(reservationRepository.findAll()).thenReturn(List.of());
        when(paymentRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of());
        when(roomRepository.count()).thenReturn(0L);
        when(roomRepository.findAllByStatus(any())).thenReturn(List.of());
        when(housekeepingTaskRepository.findAll()).thenReturn(List.of());
        when(auditLogRepository.findTop500ByOrderByCreatedAtDesc()).thenReturn(List.of());

        DashboardSummaryResponse summary = dashboardService.summary();

        assertThat(summary.arrivalsToday()).isZero();
        assertThat(summary.stillToCheckIn()).isZero();
        assertThat(summary.occupancyRate()).isZero();
        assertThat(summary.totalRooms()).isZero();
        assertThat(summary.openTasks()).isZero();
        assertThat(summary.revenueToday()).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(summary.revenueMonth()).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(summary.occupancyWeek()).hasSize(7);
        assertThat(summary.recentActivity()).isEmpty();
        assertThat(summary.arrivalsTodayList()).isEmpty();
    }

    @Test
    void calculatesOccupancyArrivalsAndRevenue() {
        ZoneId zone = ZoneId.of("Asia/Ho_Chi_Minh");
        LocalDate today = LocalDate.now(zone);

        RoomType roomType = RoomType.builder().name("Deluxe").build();
        Room occupied = Room.builder()
                .roomNumber("101")
                .floor(1)
                .roomType(roomType)
                .status(RoomStatus.OCCUPIED)
                .build();
        Room available = Room.builder()
                .roomNumber("102")
                .floor(1)
                .roomType(roomType)
                .status(RoomStatus.AVAILABLE)
                .build();
        Guest guest = Guest.builder().firstName("Test").lastName("Guest").build();
        ReservationRoom reservationRoom = ReservationRoom.builder()
                .room(occupied)
                .roomType(roomType)
                .numberOfNights(1)
                .build();
        Reservation reservation = Reservation.builder()
                .reservationCode("RSV-TEST")
                .guest(guest)
                .checkInDate(today)
                .checkOutDate(today.plusDays(1))
                .adultCount(1)
                .childCount(0)
                .status(ReservationStatus.CONFIRMED)
                .totalAmount(BigDecimal.valueOf(1_500_000))
                .rooms(List.of(reservationRoom))
                .build();
        Payment payment = Payment.builder()
                .amount(BigDecimal.valueOf(1_500_000))
                .status(PaymentStatus.PAID)
                .paidAt(LocalDateTime.now(zone))
                .build();
        HousekeepingTask task = HousekeepingTask.builder()
                .status(HousekeepingTaskStatus.PENDING)
                .title("Cleaning")
                .build();

        when(reservationRepository.findAll()).thenReturn(List.of(reservation));
        when(paymentRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(payment));
        when(roomRepository.count()).thenReturn(2L);
        when(roomRepository.findAllByStatus(RoomStatus.OCCUPIED)).thenReturn(List.of(occupied));
        when(roomRepository.findAllByStatus(RoomStatus.AVAILABLE)).thenReturn(List.of(available));
        when(housekeepingTaskRepository.findAll()).thenReturn(List.of(task));
        when(auditLogRepository.findTop500ByOrderByCreatedAtDesc()).thenReturn(List.of());

        DashboardSummaryResponse summary = dashboardService.summary();

        assertThat(summary.arrivalsToday()).isEqualTo(1);
        assertThat(summary.stillToCheckIn()).isEqualTo(1);
        assertThat(summary.occupiedRooms()).isEqualTo(1);
        assertThat(summary.availableRooms()).isEqualTo(1);
        assertThat(summary.totalRooms()).isEqualTo(2);
        assertThat(summary.occupancyRate()).isEqualTo(50);
        assertThat(summary.openTasks()).isEqualTo(1);
        assertThat(summary.revenueToday()).isEqualByComparingTo(BigDecimal.valueOf(1_500_000));
        assertThat(summary.revenueMonth()).isEqualByComparingTo(BigDecimal.valueOf(1_500_000));
        assertThat(summary.arrivalsTodayList()).hasSize(1);
        assertThat(summary.arrivalsTodayList().get(0).guestName()).isEqualTo("Test Guest");
        assertThat(summary.arrivalsTodayList().get(0).roomNumbers()).isEqualTo("101");
    }
}
