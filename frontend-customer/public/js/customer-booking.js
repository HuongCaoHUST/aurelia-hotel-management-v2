document.addEventListener("DOMContentLoaded", function () {
    const searchForm = document.getElementById("aurelia-search-form");
    const guestForm = document.getElementById("aurelia-guest-form");

    if (!searchForm || !guestForm) return;

    const checkin = document.getElementById("booking-checkin");
    const checkout = document.getElementById("booking-checkout");

    const adults = document.getElementById("booking-adults");
    const children = document.getElementById("booking-children");
    const rooms = document.getElementById("booking-rooms");

    const roomResults = document.getElementById("aurelia-room-results");
    const guestSection = document.getElementById("aurelia-guest-section");

    const searchError = document.getElementById("booking-search-error");
    const roomError = document.getElementById("booking-room-error");
    const submitError = document.getElementById("booking-submit-error");

    const continueButton = document.getElementById("booking-continue");
    const backButton = document.getElementById("booking-back-to-rooms");

    const roomCards = Array.from(
        document.querySelectorAll(".aurelia-room-card")
    );

    const modal = document.getElementById("aurelia-room-modal");
    const modalImage = document.getElementById("aurelia-modal-image");
    const modalTitle = document.getElementById("aurelia-modal-title");
    const modalDescription = document.getElementById("aurelia-modal-description");
    const modalCapacity = document.getElementById("aurelia-modal-capacity");
    const modalBed = document.getElementById("aurelia-modal-bed");
    const modalArea = document.getElementById("aurelia-modal-area");
    const modalPrice = document.getElementById("aurelia-modal-price");
    const modalSelect = document.getElementById("aurelia-modal-select");

    const selectedRoomCounts = new Map();

    let stayNights = 0;
    let modalRoomCard = null;

    // -----------------------------------------
    // Helpers
    // -----------------------------------------

    function localDateString(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    function parseDate(value) {
        if (!value) return null;

        const parts = value.split("-").map(Number);

        if (parts.length !== 3 || parts.some(Number.isNaN)) {
            return null;
        }

        const date = new Date(parts[0], parts[1] - 1, parts[2]);

        if (
            date.getFullYear() !== parts[0] ||
            date.getMonth() !== parts[1] - 1 ||
            date.getDate() !== parts[2]
        ) {
            return null;
        }

        return date;
    }

    function formatDate(value) {
        const date = parseDate(value);

        if (!date) return "—";

        return date.toLocaleDateString("vi-VN");
    }

    function formatCurrency(value) {
        return new Intl.NumberFormat("vi-VN").format(value) + "đ";
    }

    function showError(element, message) {
        if (element) element.textContent = message;
    }

    function clearError(element) {
        if (element) element.textContent = "";
    }

    function getRoomId(card) {
        return card.dataset.room;
    }

    function getRoomCount() {
        let total = 0;

        selectedRoomCounts.forEach(count => {
            total += count;
        });

        return total;
    }

    function getSelectedRooms() {
        return roomCards
            .map(card => ({
                card,
                name: getRoomId(card),
                count: selectedRoomCounts.get(getRoomId(card)) || 0,
                capacity: Number(card.dataset.capacity),
                price: Number(card.dataset.price)
            }))
            .filter(item => item.count > 0);
    }

    function getTotalCapacity() {
        return getSelectedRooms().reduce((total, item) => {
            return total + item.capacity * item.count;
        }, 0);
    }

    function getTotalPricePerNight() {
        return getSelectedRooms().reduce((total, item) => {
            return total + item.price * item.count;
        }, 0);
    }

    function getEstimatedTotal() {
        return getTotalPricePerNight() * stayNights;
    }

    // -----------------------------------------
    // Date validation
    // -----------------------------------------

    function updateCheckoutMin() {
        const selectedCheckin = parseDate(checkin.value);

        if (!selectedCheckin) return;

        const nextDay = new Date(selectedCheckin);
        nextDay.setDate(nextDay.getDate() + 1);

        const minDate = localDateString(nextDay);

        checkout.min = minDate;

        if (checkout.value && checkout.value < minDate) {
            checkout.value = "";
        }
    }

    const today = localDateString(new Date());

    checkin.min = today;
    checkout.min = today;

    checkin.addEventListener("change", updateCheckoutMin);

    // -----------------------------------------
    // Guest and room counters
    // -----------------------------------------

    document.querySelectorAll("[data-counter]").forEach(button => {
        button.addEventListener("click", function () {
            const type = this.dataset.counter;
            const step = Number(this.dataset.step);

            const inputMap = {
                adults,
                children,
                rooms
            };

            const input = inputMap[type];

            if (!input) return;

            const min = Number(input.min);
            const max = Number(input.max);

            let value = Number(input.value) || min;

            value = Math.max(min, Math.min(max, value + step));

            input.value = value;
        });
    });

    [adults, children, rooms].forEach(input => {
        input.addEventListener("change", function () {
            const min = Number(this.min);
            const max = Number(this.max);

            let value = Number(this.value);

            if (!Number.isFinite(value)) value = min;

            value = Math.max(min, Math.min(max, value));

            this.value = value;
        });
    });

    // -----------------------------------------
    // Search form
    // -----------------------------------------

    searchForm.addEventListener("submit", function (event) {
        event.preventDefault();

        clearError(searchError);
        clearError(roomError);

        const checkinDate = parseDate(checkin.value);
        const checkoutDate = parseDate(checkout.value);

        const todayDate = parseDate(today);

        const adultCount = Number(adults.value);
        const childCount = Number(children.value);
        const roomCount = Number(rooms.value);

        if (!checkinDate || !checkoutDate) {
            showError(searchError, "Vui lòng chọn ngày nhận phòng và trả phòng.");
            return;
        }

        if (checkinDate < todayDate) {
            showError(searchError, "Ngày nhận phòng không thể nằm trong quá khứ.");
            return;
        }

        if (checkoutDate <= checkinDate) {
            showError(searchError, "Ngày trả phòng phải sau ngày nhận phòng.");
            return;
        }

        if (
            !Number.isInteger(adultCount) ||
            !Number.isInteger(childCount) ||
            !Number.isInteger(roomCount) ||
            adultCount < 1 ||
            childCount < 0 ||
            roomCount < 1
        ) {
            showError(searchError, "Thông tin số khách hoặc số phòng không hợp lệ.");
            return;
        }

        const diffTime = checkoutDate.getTime() - checkinDate.getTime();

        stayNights = Math.round(diffTime / (1000 * 60 * 60 * 24));

        // Reset selection when searching again.
        selectedRoomCounts.clear();

        roomCards.forEach(card => {
            card.classList.remove("is-selected");

            const quantity = card.querySelector(
                ".aurelia-room-quantity-value"
            );

            if (quantity) quantity.textContent = "0";
        });

        continueButton.disabled = true;

        guestSection.hidden = true;
        roomResults.hidden = false;

        document.getElementById("booking-stay-info").textContent =
            `${formatDate(checkin.value)} – ${formatDate(checkout.value)} · ${stayNights} đêm`;

        updateSummary();

        roomResults.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });

    // -----------------------------------------
    // Room quantity selection
    // -----------------------------------------

    function updateRoomQuantity(card) {
        const roomName = getRoomId(card);
        const count = selectedRoomCounts.get(roomName) || 0;

        const quantity = card.querySelector(
            ".aurelia-room-quantity-value"
        );

        if (quantity) {
            quantity.textContent = count;
        }

        card.classList.toggle("is-selected", count > 0);

        updateSummary();
    }

    roomCards.forEach(card => {
        const quantityButtons = card.querySelectorAll(
            "[data-quantity-step]"
        );

        quantityButtons.forEach(button => {
            button.addEventListener("click", function () {
                clearError(roomError);

                const roomName = getRoomId(card);
                const step = Number(this.dataset.quantityStep);

                const currentCount =
                    selectedRoomCounts.get(roomName) || 0;

                const requestedRooms = Number(rooms.value);
                const totalSelected = getRoomCount();

                const nextCount = currentCount + step;

                if (nextCount < 0) return;

                if (step > 0 && totalSelected >= requestedRooms) {
                    showError(
                        roomError,
                        `Bạn chỉ yêu cầu ${requestedRooms} phòng. Vui lòng điều chỉnh số lượng.`
                    );
                    return;
                }

                if (nextCount === 0) {
                    selectedRoomCounts.delete(roomName);
                } else {
                    selectedRoomCounts.set(roomName, nextCount);
                }

                updateRoomQuantity(card);
            });
        });

        // Open room detail modal.
        const detailButton = card.querySelector(".aurelia-room-detail");

        if (detailButton) {
            detailButton.addEventListener("click", function () {
                openRoomModal(card);
            });
        }
    });

    // -----------------------------------------
    // Room detail modal
    // -----------------------------------------

    function openRoomModal(card) {
        if (!modal) return;

        modalRoomCard = card;

        const roomName = card.dataset.room;
        const capacity = card.dataset.capacity;
        const image = card.dataset.image;
        const bed = card.dataset.bed;
        const area = card.dataset.area;
        const price = Number(card.dataset.price);

        modalImage.src = image;
        modalImage.alt = roomName;

        modalTitle.textContent = roomName;
        modalDescription.textContent = card.dataset.description;

        modalCapacity.textContent = `Tối đa ${capacity} khách/phòng`;
        modalBed.textContent = bed;
        modalArea.textContent = area;

        modalPrice.textContent = formatCurrency(price);

        modal.classList.add("is-open");
        modal.setAttribute("aria-hidden", "false");

        document.body.style.overflow = "hidden";
    }

    function closeRoomModal() {
        if (!modal) return;

        modal.classList.remove("is-open");
        modal.setAttribute("aria-hidden", "true");

        document.body.style.overflow = "";
        modalRoomCard = null;
    }

    if (modal) {
        modal.querySelectorAll("[data-modal-close]").forEach(button => {
            button.addEventListener("click", closeRoomModal);
        });
    }

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && modal?.classList.contains("is-open")) {
            closeRoomModal();
        }
    });

    if (modalSelect) {
        modalSelect.addEventListener("click", function () {
            if (!modalRoomCard) return;

            const roomName = getRoomId(modalRoomCard);
            const currentCount =
                selectedRoomCounts.get(roomName) || 0;

            if (currentCount === 0) {
                const requestedRooms = Number(rooms.value);

                if (getRoomCount() >= requestedRooms) {
                    showError(
                        roomError,
                        `Bạn chỉ yêu cầu ${requestedRooms} phòng. Vui lòng điều chỉnh số lượng.`
                    );

                    closeRoomModal();
                    return;
                }

                selectedRoomCounts.set(roomName, 1);
                updateRoomQuantity(modalRoomCard);
            }

            closeRoomModal();
        });
    }

    // -----------------------------------------
    // Summary
    // -----------------------------------------

    function updateSummary() {
        document.getElementById("summary-checkin").textContent =
            formatDate(checkin.value);

        document.getElementById("summary-checkout").textContent =
            formatDate(checkout.value);

        document.getElementById("summary-nights").textContent =
            stayNights ? `${stayNights} đêm` : "—";

        document.getElementById("summary-guests").textContent =
            `${Number(adults.value) + Number(children.value)} khách`;

        document.getElementById("summary-rooms").textContent =
            `${rooms.value} phòng`;

        const selectedRooms = getSelectedRooms();

        const roomSummary = selectedRooms.length
            ? selectedRooms.map(item => `${item.name} × ${item.count}`).join(", ")
            : "Chưa chọn phòng";

        document.getElementById("summary-room").textContent = roomSummary;

        document.getElementById("summary-total").textContent =
            formatCurrency(getEstimatedTotal());

        const selectedCount = getRoomCount();
        const requestedCount = Number(rooms.value);

        continueButton.disabled = selectedCount !== requestedCount;
    }

    // -----------------------------------------
    // Continue to guest information
    // -----------------------------------------

    continueButton.addEventListener("click", function () {
        clearError(roomError);

        const selectedRooms = getSelectedRooms();
        const requestedRooms = Number(rooms.value);

        if (getRoomCount() !== requestedRooms) {
            showError(
                roomError,
                `Vui lòng chọn đủ ${requestedRooms} phòng trước khi tiếp tục.`
            );
            return;
        }

        const totalGuests =
            Number(adults.value) + Number(children.value);

        const totalCapacity = getTotalCapacity();

        if (totalGuests > totalCapacity) {
            showError(
                roomError,
                `Sức chứa của các phòng đã chọn là ${totalCapacity} khách, nhưng bạn đang có ${totalGuests} khách. Vui lòng chọn thêm phòng hoặc loại phòng có sức chứa lớn hơn.`
            );
            return;
        }

        if (selectedRooms.length === 0) {
            showError(roomError, "Vui lòng chọn loại phòng.");
            return;
        }

        roomResults.hidden = true;
        guestSection.hidden = false;

        guestSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });

    // -----------------------------------------
    // Back to room selection
    // -----------------------------------------

    if (backButton) {
        backButton.addEventListener("click", function () {
            guestSection.hidden = true;
            roomResults.hidden = false;

            roomResults.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        });
    }

    // -----------------------------------------
    // Guest form
    // -----------------------------------------

    guestForm.addEventListener("submit", function (event) {
        event.preventDefault();

        clearError(submitError);

        const name = document.getElementById("guest-name").value.trim();
        const email = document.getElementById("guest-email").value.trim();
        const phone = document.getElementById("guest-phone").value.trim();

        const selectedRooms = getSelectedRooms();

        if (selectedRooms.length === 0) {
            showError(submitError, "Vui lòng chọn phòng trước.");
            return;
        }

        if (getRoomCount() !== Number(rooms.value)) {
            showError(submitError, "Số phòng đã chọn chưa khớp với yêu cầu.");
            return;
        }

        const totalGuests =
            Number(adults.value) + Number(children.value);

        if (totalGuests > getTotalCapacity()) {
            showError(submitError, "Tổng sức chứa phòng chưa đủ cho số khách.");
            return;
        }

        if (!name || !email || !phone) {
            showError(submitError, "Vui lòng nhập đầy đủ thông tin bắt buộc.");
            return;
        }

        const phonePattern = /^[0-9+\s().-]{8,20}$/;

        if (!phonePattern.test(phone)) {
            showError(submitError, "Số điện thoại chưa hợp lệ.");
            return;
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email)) {
            showError(submitError, "Địa chỉ email chưa hợp lệ.");
            return;
        }

        // Frontend demonstration only.
        // This is NOT a real booking submission.
        const bookingPreview = {
            checkin: checkin.value,
            checkout: checkout.value,
            nights: stayNights,
            adults: Number(adults.value),
            children: Number(children.value),
            rooms: selectedRooms.map(item => ({
                roomType: item.name,
                quantity: item.count,
                pricePerNight: item.price
            })),
            estimatedTotal: getEstimatedTotal(),
            guest: {
                name,
                email,
                phone,
                note: document.getElementById("guest-note").value.trim()
            }
        };

        console.log("Booking request preview:", bookingPreview);

        showError(
            submitError,
            "Thông tin đã được kiểm tra trên giao diện. Hiện tại hệ thống chưa kết nối API để gửi yêu cầu đặt phòng."
        );
    });
});