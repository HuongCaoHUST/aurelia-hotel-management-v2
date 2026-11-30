document.addEventListener("DOMContentLoaded", () => {
    const mainSearchForm = document.getElementById("aurelia-search-form");
    const guestForm = document.getElementById("aurelia-guest-form");

    if (!mainSearchForm || !guestForm) return;

    const $ = (id) => document.getElementById(id);

    // State
    const state = {
        checkin: "",
        checkout: "",
        nights: 1,
        adults: 2,
        children: 0,
        requestedRooms: 1,
        selectedCounts: new Map(),
        step: 1
    };

    // Elements
    const mainCheckin = $("booking-checkin");
    const mainCheckout = $("booking-checkout");
    const searchError = $("booking-search-error");
    const roomError = $("booking-room-error");
    const capacityWarning = $("booking-capacity-warning");
    const submitError = $("booking-submit-error");

    const mainLayout = $("aurelia-booking-main");
    const stepRoomsPanel = $("aurelia-step-rooms");
    const stepGuestPanel = $("aurelia-step-guest");
    const stepConfirmPanel = $("aurelia-step-confirmation");

    const continueButton = $("booking-continue");
    const changeRoomsButton = $("booking-change-rooms");
    const backButton = $("booking-back-to-rooms");
    const newBookingButton = $("booking-new-btn");
    const submitButton = $("booking-submit-btn");

    const recommendBox = $("aurelia-smart-recommend");
    const recommendText = $("aurelia-recommend-text");
    const applyRecommendBtn = $("aurelia-apply-recommend");
    let currentRecommendation = null;

    // Modal elements
    const modal = $("aurelia-room-modal");
    const modalImage = $("aurelia-modal-image");
    const modalTitle = $("aurelia-modal-title");
    const modalDescription = $("aurelia-modal-description");
    const modalCapacity = $("aurelia-modal-capacity");
    const modalBed = $("aurelia-modal-bed");
    const modalArea = $("aurelia-modal-area");
    const modalPrice = $("aurelia-modal-price");
    const modalSelect = $("aurelia-modal-select");
    let currentModalCard = null;

    const cards = [...document.querySelectorAll(".aurelia-room-card")];
    const roomDataList = cards.map((card) => ({
        name: card.dataset.room,
        capacity: Number(card.dataset.capacity || 2),
        price: Number(card.dataset.price || 0),
        stock: Number(card.dataset.stock || 5),
        card
    }));

    // Date helpers
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    function toDateInputValue(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, "0");
        const d = String(date.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }

    function addDays(baseDate, days) {
        const copy = new Date(baseDate);
        copy.setDate(copy.getDate() + days);
        return copy;
    }

    function parseDate(value) {
        if (!value) return null;
        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(year, month - 1, day);
        if (
            date.getFullYear() !== year ||
            date.getMonth() !== month - 1 ||
            date.getDate() !== day
        ) {
            return null;
        }
        return date;
    }

    function formatDate(value) {
        const date = parseDate(value);
        if (!date) return "—";
        return date.toLocaleDateString("vi-VN", {
            weekday: "short",
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        });
    }

    function money(value) {
        return new Intl.NumberFormat("vi-VN").format(value) + "đ";
    }

    // Calculations
    function getTotalGuests() {
        return state.adults + state.children;
    }

    function getSelectedRoomCount() {
        return [...state.selectedCounts.values()].reduce((sum, count) => sum + count, 0);
    }

    function getTotalCapacity() {
        return roomDataList.reduce((sum, item) => {
            const count = state.selectedCounts.get(item.name) || 0;
            return sum + count * item.capacity;
        }, 0);
    }

    function getTotalPrice() {
        return roomDataList.reduce((sum, item) => {
            const count = state.selectedCounts.get(item.name) || 0;
            return sum + item.price * count * state.nights;
        }, 0);
    }

    // Sync Occupancy Texts & Popover Counters
    function syncOccupancyUI() {
        const roomDisplay = getSelectedRoomCount() > 0 ? getSelectedRoomCount() : state.requestedRooms;
        const label = `${state.adults} người lớn · ${state.children} trẻ em · ${roomDisplay} phòng`;

        if ($("booking-occupancy-text")) {
            $("booking-occupancy-text").textContent = label;
        }

        document.querySelectorAll("[data-counter-value]").forEach((el) => {
            const type = el.dataset.counterValue;
            if (type === "adults") el.textContent = state.adults;
            if (type === "children") el.textContent = state.children;
            if (type === "rooms") el.textContent = state.requestedRooms;
        });

        document.querySelectorAll("[data-counter-btn]").forEach((btn) => {
            const type = btn.dataset.counterBtn;
            const step = Number(btn.dataset.step);
            if (type === "adults") {
                btn.disabled = (step < 0 && state.adults <= 1) || (step > 0 && state.adults >= 20);
            } else if (type === "children") {
                btn.disabled = (step < 0 && state.children <= 0) || (step > 0 && state.children >= 20);
            } else if (type === "rooms") {
                btn.disabled = (step < 0 && state.requestedRooms <= 1) || (step > 0 && state.requestedRooms >= 10);
            }
        });
    }

    function syncDateInputs() {
        mainCheckin.min = toDateInputValue(today);
        mainCheckin.value = state.checkin;

        const startDate = parseDate(state.checkin) || today;
        mainCheckout.min = toDateInputValue(addDays(startDate, 1));
        mainCheckout.value = state.checkout;
    }

    // Populate Room Card Selects & Dynamic Stay Pricing
    function renderRoomCards() {
        const totalGuests = getTotalGuests();

        roomDataList.forEach(({ name, capacity, price, stock, card }) => {
            const currentCount = state.selectedCounts.get(name) || 0;
            const stayPriceEl = card.querySelector(".aurelia-room-price");
            const stayLabelEl = card.querySelector(".aurelia-room-stay-label");
            const capacityHintEl = card.querySelector(".aurelia-capacity-hint");
            const selectEl = card.querySelector(".aurelia-room-select");

            const stayTotalPerRoom = price * state.nights;
            if (stayLabelEl) {
                stayLabelEl.textContent = `Tổng cho ${state.nights} đêm (đã gồm thuế & phí)`;
            }
            if (stayPriceEl) {
                stayPriceEl.textContent = money(stayTotalPerRoom);
            }

            if (capacityHintEl) {
                if (totalGuests > capacity) {
                    const needed = Math.ceil(totalGuests / capacity);
                    capacityHintEl.hidden = false;
                    capacityHintEl.textContent = `Phù hợp nhóm ${totalGuests} khách khi đặt từ ${needed} phòng loại này.`;
                } else {
                    capacityHintEl.hidden = true;
                }
            }

            if (selectEl) {
                selectEl.innerHTML = "";
                for (let i = 0; i <= stock; i++) {
                    const opt = document.createElement("option");
                    opt.value = String(i);
                    opt.textContent = i === 0
                        ? "0 phòng"
                        : `${i} phòng — ${money(stayTotalPerRoom * i)}`;
                    if (i === currentCount) opt.selected = true;
                    selectEl.appendChild(opt);
                }
            }

            card.classList.toggle("is-selected", currentCount > 0);
        });
    }

    // Smart Recommendation
    function updateSmartRecommendation() {
        const totalGuests = getTotalGuests();
        const reqRooms = state.requestedRooms;

        let bestCombo = null;
        let bestPrice = Infinity;

        roomDataList.forEach((room) => {
            const minRoomsForGuests = Math.ceil(totalGuests / room.capacity);
            const count = Math.max(reqRooms, minRoomsForGuests);
            if (count <= room.stock) {
                const total = room.price * count * state.nights;
                if (total < bestPrice) {
                    bestPrice = total;
                    bestCombo = [{ name: room.name, count }];
                }
            }
        });

        if (!bestCombo || !recommendBox) {
            if (recommendBox) recommendBox.hidden = true;
            return;
        }

        currentRecommendation = bestCombo;
        const summaryStr = bestCombo.map((item) => `${item.count} × ${item.name}`).join(" + ");
        recommendText.innerHTML = `Đề xuất cho <strong>${totalGuests} khách</strong> (${state.nights} đêm): <strong>${summaryStr}</strong> — Tổng <strong>${money(bestPrice)}</strong>`;
        recommendBox.hidden = false;
    }

    // Update Sticky Summary Sidebar
    function updateSummary() {
        $("booking-stay-info").textContent =
            `${formatDate(state.checkin)} – ${formatDate(state.checkout)} · ${state.nights} đêm · ${getTotalGuests()} khách`;

        $("summary-checkin").textContent = formatDate(state.checkin);
        $("summary-checkout").textContent = formatDate(state.checkout);
        $("summary-nights").textContent = `${state.nights} đêm`;
        $("summary-guests").textContent =
            `${state.adults} người lớn${state.children > 0 ? `, ${state.children} trẻ em` : ""}`;

        const selectedCount = getSelectedRoomCount();
        $("summary-rooms-count").textContent = `${selectedCount} phòng`;

        const listEl = $("summary-room-list");
        listEl.innerHTML = "";

        if (selectedCount === 0) {
            const li = document.createElement("li");
            li.className = "is-empty";
            li.textContent = "Vui lòng chọn ít nhất 1 phòng ở danh sách bên trái.";
            listEl.appendChild(li);
        } else {
            roomDataList.forEach(({ name, price }) => {
                const count = state.selectedCounts.get(name) || 0;
                if (count > 0) {
                    const li = document.createElement("li");
                    const left = document.createElement("span");
                    left.textContent = `${count} × ${name}`;
                    const right = document.createElement("strong");
                    right.textContent = money(price * count * state.nights);
                    li.appendChild(left);
                    li.appendChild(right);
                    listEl.appendChild(li);
                }
            });
        }

        $("summary-total").textContent = money(getTotalPrice());

        const totalGuests = getTotalGuests();
        const totalCap = getTotalCapacity();

        if (selectedCount > 0 && totalCap < totalGuests) {
            capacityWarning.hidden = false;
            capacityWarning.textContent =
                `Lưu ý: Các phòng đã chọn có sức chứa tối đa ${totalCap} khách, chưa đủ cho ${totalGuests} khách. Vui lòng chọn thêm phòng.`;
        } else {
            capacityWarning.hidden = true;
        }

        const isValid = selectedCount >= 1 && totalCap >= totalGuests;
        continueButton.disabled = !isValid;

        syncOccupancyUI();
    }

    // Step Navigation
    function goToStep(stepNumber) {
        state.step = stepNumber;

        document.querySelectorAll("[data-step-indicator]").forEach((el) => {
            const s = Number(el.dataset.stepIndicator);
            el.classList.toggle("is-active", s === stepNumber);
            el.classList.toggle("is-completed", s < stepNumber);
        });

        if (stepNumber === 1) {
            mainLayout.hidden = false;
            stepRoomsPanel.hidden = false;
            stepGuestPanel.hidden = true;
            stepConfirmPanel.hidden = true;
            continueButton.hidden = false;
            changeRoomsButton.hidden = true;
        } else if (stepNumber === 2) {
            mainLayout.hidden = false;
            stepRoomsPanel.hidden = true;
            stepGuestPanel.hidden = false;
            stepConfirmPanel.hidden = true;
            continueButton.hidden = true;
            changeRoomsButton.hidden = false;
        } else if (stepNumber === 3) {
            mainLayout.hidden = true;
            stepConfirmPanel.hidden = false;
        }
    }

    // Occupancy Popover
    const trigger = $("booking-occupancy-trigger");
    const popover = $("booking-occupancy-popover");
    const doneBtn = $("booking-occupancy-done");

    if (trigger && popover) {
        trigger.addEventListener("click", (e) => {
            e.stopPropagation();
            const isOpen = !popover.hidden;
            popover.hidden = isOpen;
            trigger.setAttribute("aria-expanded", String(!isOpen));
        });

        popover.addEventListener("click", (e) => e.stopPropagation());

        doneBtn?.addEventListener("click", () => {
            popover.hidden = true;
            trigger.setAttribute("aria-expanded", "false");
        });

        document.addEventListener("click", () => {
            popover.hidden = true;
            trigger.setAttribute("aria-expanded", "false");
        });
    }

    // Counter Buttons
    document.querySelectorAll("[data-counter-btn]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const type = btn.dataset.counterBtn;
            const step = Number(btn.dataset.step);

            if (type === "adults") {
                state.adults = Math.max(1, Math.min(20, state.adults + step));
            } else if (type === "children") {
                state.children = Math.max(0, Math.min(20, state.children + step));
            } else if (type === "rooms") {
                state.requestedRooms = Math.max(1, Math.min(10, state.requestedRooms + step));
            }

            syncOccupancyUI();
        });
    });

    // Date Change Handlers
    mainCheckin.addEventListener("change", (e) => {
        const start = parseDate(e.target.value);
        if (!start || start < today) return;
        state.checkin = e.target.value;

        const end = parseDate(state.checkout);
        if (!end || end <= start) {
            state.checkout = toDateInputValue(addDays(start, 1));
        }
        syncDateInputs();
    });

    mainCheckout.addEventListener("change", (e) => {
        const start = parseDate(state.checkin) || today;
        const end = parseDate(e.target.value);
        if (!end || end <= start) {
            state.checkout = toDateInputValue(addDays(start, 1));
        } else {
            state.checkout = e.target.value;
        }
        syncDateInputs();
    });

    // Search Form Submit
    mainSearchForm.addEventListener("submit", (e) => {
        e.preventDefault();
        searchError.textContent = "";

        const start = parseDate(mainCheckin.value);
        const end = parseDate(mainCheckout.value);

        if (!start || !end || start < today || end <= start) {
            searchError.textContent = "Vui lòng chọn ngày nhận phòng và ngày trả phòng hợp lệ.";
            return;
        }

        state.checkin = mainCheckin.value;
        state.checkout = mainCheckout.value;
        state.nights = Math.round((end - start) / 86400000);

        syncDateInputs();
        renderRoomCards();
        updateSmartRecommendation();
        updateSummary();

        if (state.step !== 1) {
            goToStep(1);
        }
    });

    // Room Select Dropdowns
    cards.forEach((card) => {
        const selectEl = card.querySelector(".aurelia-room-select");
        selectEl?.addEventListener("change", (e) => {
            const count = Number(e.target.value);
            const name = card.dataset.room;
            if (count <= 0) {
                state.selectedCounts.delete(name);
            } else {
                state.selectedCounts.set(name, count);
            }
            roomError.textContent = "";
            card.classList.toggle("is-selected", count > 0);
            updateSummary();
        });

        const detailBtn = card.querySelector(".aurelia-room-detail");
        detailBtn?.addEventListener("click", () => {
            currentModalCard = card;
            modalImage.src = card.dataset.image;
            modalTitle.textContent = card.dataset.room;
            modalDescription.textContent = card.dataset.description;
            modalCapacity.textContent = `Sức chứa: Tối đa ${card.dataset.capacity} khách/phòng`;
            modalBed.textContent = `Giường: ${card.dataset.bed}`;
            modalArea.textContent = `Diện tích: ${card.dataset.area}`;
            modalPrice.textContent = money(Number(card.dataset.price));

            modal.classList.add("is-open");
            modal.setAttribute("aria-hidden", "false");
            document.body.style.overflow = "hidden";
        });
    });

    // Apply Smart Recommendation
    applyRecommendBtn?.addEventListener("click", () => {
        if (!currentRecommendation) return;
        state.selectedCounts.clear();
        currentRecommendation.forEach(({ name, count }) => {
            state.selectedCounts.set(name, count);
        });
        roomError.textContent = "";
        renderRoomCards();
        updateSummary();
    });

    // Modal Controls
    function closeModal() {
        modal.classList.remove("is-open");
        modal.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
        currentModalCard = null;
    }

    modal.querySelectorAll("[data-modal-close]").forEach((el) => {
        el.addEventListener("click", closeModal);
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modal.classList.contains("is-open")) {
            closeModal();
        }
    });

    modalSelect.addEventListener("click", () => {
        if (!currentModalCard) return;
        const name = currentModalCard.dataset.room;
        const stock = Number(currentModalCard.dataset.stock || 5);
        const current = state.selectedCounts.get(name) || 0;

        if (current >= stock) {
            roomError.textContent = `Loại phòng ${name} chỉ còn tối đa ${stock} phòng.`;
            closeModal();
            return;
        }

        state.selectedCounts.set(name, current + 1);
        roomError.textContent = "";
        renderRoomCards();
        updateSummary();
        closeModal();
    });

    // Step 1 -> Step 2
    continueButton.addEventListener("click", () => {
        const selectedCount = getSelectedRoomCount();
        const totalCap = getTotalCapacity();
        const totalGuests = getTotalGuests();

        if (selectedCount < 1) {
            roomError.textContent = "Vui lòng chọn ít nhất 1 phòng để tiếp tục.";
            return;
        }
        if (totalCap < totalGuests) {
            roomError.textContent = "Tổng sức chứa các phòng đã chọn chưa đủ cho số khách.";
            return;
        }

        roomError.textContent = "";
        goToStep(2);
        $("section_form").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // Step 2 -> Step 1
    [backButton, changeRoomsButton].forEach((btn) => {
        btn?.addEventListener("click", () => {
            goToStep(1);
            $("section_form").scrollIntoView({ behavior: "smooth", block: "start" });
        });
    });

    document.querySelector('[data-step-indicator="1"]')?.addEventListener("click", () => {
        if (state.step === 2) {
            goToStep(1);
        }
    });

    // Step 2 -> Step 3 (Submit Booking)
    guestForm.addEventListener("submit", (e) => {
        e.preventDefault();
        submitError.textContent = "";

        const name = $("guest-name").value.trim();
        const email = $("guest-email").value.trim();
        const phone = $("guest-phone").value.trim();
        const arrival = $("guest-arrival").value;
        const note = $("guest-note").value.trim();

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const phoneRegex = /^[0-9+\s().-]{8,15}$/;

        if (!name) {
            submitError.textContent = "Vui lòng nhập họ và tên người đặt phòng.";
            return;
        }
        if (!emailRegex.test(email)) {
            submitError.textContent = "Địa chỉ email không hợp lệ.";
            return;
        }
        if (!phoneRegex.test(phone)) {
            submitError.textContent = "Số điện thoại không hợp lệ (8–15 chữ số).";
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "Đang xác nhận đặt phòng...";

        setTimeout(() => {
            const bookingCode = "AUR-" + Math.floor(100000 + Math.random() * 900000);
            const selectedSummary = [...state.selectedCounts.entries()]
                .map(([roomName, count]) => `${count} × ${roomName}`)
                .join(", ");

            const bookingRecord = {
                code: bookingCode,
                checkin: state.checkin,
                checkout: state.checkout,
                nights: state.nights,
                adults: state.adults,
                children: state.children,
                rooms: Object.fromEntries(state.selectedCounts),
                total: getTotalPrice(),
                customer: { name, email, phone, arrival, note },
                createdAt: new Date().toISOString()
            };

            try {
                const existing = JSON.parse(localStorage.getItem("aurelia_bookings") || "[]");
                existing.unshift(bookingRecord);
                localStorage.setItem("aurelia_bookings", JSON.stringify(existing));
            } catch (_) {
                // Ignore storage quota errors
            }

            $("confirm-booking-code").textContent = bookingCode;
            $("confirm-guest-name").textContent = name;
            $("confirm-guest-contact").textContent = `${email} · ${phone}`;
            $("confirm-guest-arrival").textContent = arrival;
            $("confirm-stay-dates").textContent = `${formatDate(state.checkin)} – ${formatDate(state.checkout)} (${state.nights} đêm)`;
            $("confirm-stay-rooms").textContent = selectedSummary;
            $("confirm-stay-total").textContent = money(getTotalPrice());

            submitButton.disabled = false;
            submitButton.textContent = "Hoàn tất đặt phòng";

            goToStep(3);
            $("section_form").scrollIntoView({ behavior: "smooth", block: "start" });
        }, 650);
    });

    // Reset for New Booking
    newBookingButton?.addEventListener("click", () => {
        state.selectedCounts.clear();
        guestForm.reset();
        renderRoomCards();
        updateSummary();
        goToStep(1);
    });

    // Initialize Default Stay (Today -> Tomorrow)
    state.checkin = toDateInputValue(today);
    state.checkout = toDateInputValue(addDays(today, 1));
    state.nights = 1;

    syncDateInputs();
    syncOccupancyUI();
    renderRoomCards();
    updateSmartRecommendation();
    updateSummary();
    goToStep(1);
});