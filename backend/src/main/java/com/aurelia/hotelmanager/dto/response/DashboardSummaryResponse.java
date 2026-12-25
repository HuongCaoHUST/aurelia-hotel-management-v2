package com.aurelia.hotelmanager.dto.response;

import java.math.BigDecimal;
import java.util.List;

public record DashboardSummaryResponse(
        long arrivalsToday,
        long stillToCheckIn,
        int occupancyRate,
        long occupiedRooms,
        long availableRooms,
        long totalRooms,
        long openTasks,
        BigDecimal revenueToday,
        BigDecimal revenueMonth,
        List<DashboardDayPointResponse> occupancyWeek,
        List<DashboardActivityResponse> recentActivity,
        List<DashboardArrivalResponse> arrivalsTodayList) {
}
