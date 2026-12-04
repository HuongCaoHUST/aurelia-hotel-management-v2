package com.aurelia.hotelmanager.dto.response;

import java.util.List;

public record PageResponse<T>(
        List<T> items,
        int page,
        int size,
        long totalElements,
        int totalPages) {

    public static <T> PageResponse<T> of(List<T> allItems, int page, int size) {
        int safeSize = size <= 0 ? 20 : Math.min(size, 200);
        int safePage = Math.max(page, 0);
        int total = allItems.size();
        int from = Math.min(safePage * safeSize, total);
        int to = Math.min(from + safeSize, total);
        int totalPages = total == 0 ? 0 : (int) Math.ceil(total / (double) safeSize);
        return new PageResponse<>(
                List.copyOf(allItems.subList(from, to)),
                safePage,
                safeSize,
                total,
                totalPages);
    }
}
