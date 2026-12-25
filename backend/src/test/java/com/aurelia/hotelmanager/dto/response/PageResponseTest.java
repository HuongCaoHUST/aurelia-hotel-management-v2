package com.aurelia.hotelmanager.dto.response;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;

class PageResponseTest {

    @Test
    void emptyListHasZeroPagesAndItems() {
        PageResponse<Integer> page = PageResponse.of(List.of(), 0, 20);

        assertThat(page.items()).isEmpty();
        assertThat(page.totalElements()).isZero();
        assertThat(page.totalPages()).isZero();
        assertThat(page.page()).isZero();
        assertThat(page.size()).isEqualTo(20);
    }

    @Test
    void slicesItemsForRequestedPage() {
        PageResponse<Integer> page = PageResponse.of(numbers(5), 1, 2);

        assertThat(page.items()).containsExactly(3, 4);
        assertThat(page.totalElements()).isEqualTo(5);
        assertThat(page.totalPages()).isEqualTo(3);
    }

    @Test
    void negativePageIsClampedToZero() {
        PageResponse<Integer> page = PageResponse.of(numbers(5), -3, 2);

        assertThat(page.page()).isZero();
        assertThat(page.items()).containsExactly(1, 2);
    }

    @Test
    void nonPositiveSizeFallsBackToDefault() {
        PageResponse<Integer> page = PageResponse.of(numbers(30), 0, 0);

        assertThat(page.size()).isEqualTo(20);
        assertThat(page.items()).hasSize(20);
        assertThat(page.totalPages()).isEqualTo(2);
    }

    @Test
    void oversizedSizeIsCappedAtTwoHundred() {
        PageResponse<Integer> page = PageResponse.of(numbers(250), 0, 999);

        assertThat(page.size()).isEqualTo(200);
        assertThat(page.items()).hasSize(200);
        assertThat(page.totalPages()).isEqualTo(2);
    }

    @Test
    void pageBeyondRangeReturnsEmptySlice() {
        PageResponse<Integer> page = PageResponse.of(numbers(5), 10, 2);

        assertThat(page.items()).isEmpty();
        assertThat(page.totalElements()).isEqualTo(5);
        assertThat(page.totalPages()).isEqualTo(3);
    }

    private List<Integer> numbers(int count) {
        return IntStream.rangeClosed(1, count).boxed().toList();
    }
}
