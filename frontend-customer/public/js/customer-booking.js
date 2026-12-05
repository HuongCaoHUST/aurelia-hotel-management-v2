document.addEventListener("DOMContentLoaded", () => {
    const $ = (id) => document.getElementById(id);

    const searchForm = $("aurelia-search-form");
    if (!searchForm) return;

    const API_BASE = "/api/public/booking";
    const AVAILABILITY_ENDPOINT = "/api/public/rooms/search"; // Replace with your own availability endpoint

    // Search bar elements
    const checkinInput = $("booking-checkin");
    const checkoutInput = $("booking-checkout");
    const datesWrap = document.querySelector(".aurelia-dates-wrap");
    const datesTrigger = $("booking-dates-trigger");
    const calendarEl = $("booking-calendar");
    const checkinLabel = $("booking-checkin-label");
    const checkoutLabel = $("booking-checkout-label");
    const nightsLabelEl = $("booking-nights-label");
    const occupancyTrigger = $("booking-occupancy-trigger");
    const occupancyPopover = $("booking-occupancy-popover");
    const occupancyText = $("booking-occupancy-text");
    const occupancyDoneBtn = $("booking-occupancy-done");
    const searchError = $("booking-search-error");

    // Step 1 & recommendation elements
    const stayInfoEl = $("booking-stay-info");
    const recommendBox = $("aurelia-smart-recommend");
    const recommendText = $("aurelia-recommend-text");
    const applyRecommendBtn = $("aurelia-apply-recommend");

    // Room cards from the HTML
    const roomCards = Array.from(document.querySelectorAll(".aurelia-room-card"));
    const roomList = roomCards.map((card) => ({
        card,
        selectEl: card.querySelector(".aurelia-room-select"),
        detailBtn: card.querySelector(".aurelia-room-detail"),
        roomTypeId: card.dataset.roomTypeId ? Number(card.dataset.roomTypeId) : null,
        name: card.dataset.room || "",
        capacity: Number(card.dataset.capacity) || 2,
        price: Number(card.dataset.price) || 0,
        stock: Number(card.dataset.stock) || 0,
        image: card.dataset.image || "",
        bed: card.dataset.bed || "",
        area: card.dataset.area || "",
        description: card.dataset.description || ""
    }));

    // Room detail modal
    const roomModal = $("aurelia-room-modal");
    const modalImage = $("aurelia-modal-image");
    const modalTitle = $("aurelia-modal-title");
    const modalDesc = $("aurelia-modal-description");
    const modalCapacity = $("aurelia-modal-capacity");
    const modalBed = $("aurelia-modal-bed");
    const modalArea = $("aurelia-modal-area");
    const modalPrice = $("aurelia-modal-price");
    const modalSelectBtn = $("aurelia-modal-select");
    let activeModalRoom = null;

    // Formatting helpers
    const formatMoney = (amount) => `${Number(amount || 0).toLocaleString("en-US")} VND`;

    const pluralize = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;
    const nightsLabel = (n) => pluralize(n, "night", "nights");
    const adultsLabel = (n) => pluralize(n, "adult", "adults");
    const childrenLabel = (n) => pluralize(n, "child", "children");
    const roomsLabel = (n) => pluralize(n, "room", "rooms");
    const guestsLabel = (n) => pluralize(n, "guest", "guests");

    const toDateStr = (date) => {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, "0");
        const d = String(date.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    };

    const parseDateStr = (str) => {
        if (!str) return null;
        const [y, m, d] = str.split("-").map(Number);
        return new Date(y, m - 1, d);
    };

    const formatDisplayDate = (str) => {
        const d = parseDateStr(str);
        if (!d) return "—";
        return d.toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" });
    };

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfter = new Date(today);
    dayAfter.setDate(dayAfter.getDate() + 2);

    // Booking state
    const state = {
        step: 1,
        checkin: toDateStr(tomorrow),
        checkout: toDateStr(dayAfter),
        nights: 1,
        adults: 2,
        children: 0,
        desiredRooms: 1,
        selectedCounts: new Map(),
        recommendedPlan: []
    };

    // Calendar range picker state
    let calendarMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    let calendarStart = state.checkin;
    let calendarEnd = state.checkout;
    let calendarHover = null;
    let calendarOpen = false;

    const totalGuests = () => state.adults + state.children;

    const getSelectedRooms = () => {
        const list = [];
        state.selectedCounts.forEach((qty, roomName) => {
            if (qty > 0) {
                const room = roomList.find((r) => r.name === roomName);
                if (room) list.push({ ...room, qty });
            }
        });
        return list;
    };

    const getTotalSelectedRooms = () => getSelectedRooms().reduce((sum, r) => sum + r.qty, 0);
    const getTotalCapacity = () => getSelectedRooms().reduce((sum, r) => sum + r.qty * r.capacity, 0);
    const getTotalAmount = () => getSelectedRooms().reduce((sum, r) => sum + r.qty * r.price * state.nights, 0);

    // Sync check-in / check-out dates
    const syncDates = () => {
        const minIn = toDateStr(today);
        checkinInput.min = minIn;
        checkinInput.value = state.checkin;

        const nextDay = parseDateStr(state.checkin);
        nextDay.setDate(nextDay.getDate() + 1);
        const minOut = toDateStr(nextDay);
        checkoutInput.min = minOut;

        if (parseDateStr(state.checkout) <= parseDateStr(state.checkin)) {
            state.checkout = minOut;
        }
        checkoutInput.value = state.checkout;

        const diff = Math.round((parseDateStr(state.checkout) - parseDateStr(state.checkin)) / 86400000);
        state.nights = Math.max(1, diff);
    };

    const nightsBetweenDates = (start, end) => {
        const from = parseDateStr(start);
        const to = parseDateStr(end);
        if (!from || !to) return 0;
        return Math.max(0, Math.round((to - from) / 86400000));
    };

    const updateDateLabels = () => {
        const start = calendarOpen ? calendarStart : state.checkin;
        const end = calendarOpen ? calendarEnd : state.checkout;
        checkinLabel.textContent = start ? formatDisplayDate(start) : "Select date";
        checkoutLabel.textContent = end ? formatDisplayDate(end) : "Select date";
        const nights = nightsBetweenDates(start, end);
        nightsLabelEl.textContent = end
            ? pluralize(nights || 1, "night", "nights")
            : (start ? "Pick check-out" : "Pick check-in");
    };

    const renderCalendar = () => {
        const first = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
        const offset = (first.getDay() + 6) % 7;
        const start = new Date(first);
        start.setDate(first.getDate() - offset);
        const todayIso = toDateStr(today);
        const previewEnd = calendarEnd || (calendarStart && calendarHover && calendarHover > calendarStart ? calendarHover : null);
        const nights = nightsBetweenDates(calendarStart, calendarEnd);
        const monthLabel = first.toLocaleDateString("en-US", { month: "long", year: "numeric" });

        let html = `
            <div class="aurelia-calendar-summary">
                <span><small>Check-in</small><strong>${calendarStart ? formatDisplayDate(calendarStart) : "Select date"}</strong></span>
                <span class="aurelia-calendar-arrow">→</span>
                <span><small>Check-out</small><strong>${calendarEnd ? formatDisplayDate(calendarEnd) : "Select date"}</strong></span>
                <span class="aurelia-calendar-nights">${calendarEnd ? pluralize(nights || 1, "night", "nights") : (calendarStart ? "Pick check-out" : "Pick check-in")}</span>
            </div>
            <div class="aurelia-calendar-head">
                <button type="button" class="aurelia-calendar-nav" data-calendar-nav="-1" aria-label="Previous month">‹</button>
                <strong>${monthLabel}</strong>
                <button type="button" class="aurelia-calendar-nav" data-calendar-nav="1" aria-label="Next month">›</button>
            </div>
            <div class="aurelia-calendar-weekdays">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => `<span>${day}</span>`).join("")}</div>
            <div class="aurelia-calendar-grid">`;

        for (let index = 0; index < 42; index++) {
            const date = new Date(start);
            date.setDate(start.getDate() + index);
            const iso = toDateStr(date);
            const outside = date.getMonth() !== first.getMonth();
            const disabled = iso < todayIso;
            const classes = ["aurelia-calendar-day"];
            if (outside) classes.push("is-outside");
            if (iso === calendarStart) classes.push("is-start");
            if (iso === calendarEnd) classes.push("is-end");
            if (calendarStart && previewEnd && iso > calendarStart && iso < previewEnd) classes.push("is-in-range");
            if (iso === todayIso) classes.push("is-today");
            html += `<button type="button" class="${classes.join(" ")}" data-calendar-date="${iso}" ${disabled ? "disabled" : ""}>${date.getDate()}</button>`;
        }

        html += `</div>
            <div class="aurelia-calendar-hint">${
                !calendarStart ? "Choose a check-in date"
                    : !calendarEnd ? "Now choose a check-out date"
                        : `${pluralize(nights || 1, "night", "nights")} selected`
            }</div>`;
        calendarEl.innerHTML = html;
    };

    const applyDateRange = (start, end) => {
        state.checkin = start;
        state.checkout = end;
        checkinInput.value = start;
        checkoutInput.value = end;
        syncDates();
        calendarStart = state.checkin;
        calendarEnd = state.checkout;
        updateDateLabels();
        renderRoomCards();
        updateSmartRecommendation();
        updateSummary();
    };

    const openCalendar = () => {
        calendarStart = state.checkin;
        calendarEnd = state.checkout;
        calendarHover = null;
        const base = parseDateStr(calendarStart) || today;
        calendarMonth = new Date(base.getFullYear(), base.getMonth(), 1);
        calendarOpen = true;
        renderCalendar();
        updateDateLabels();
        calendarEl.hidden = false;
        datesTrigger.setAttribute("aria-expanded", "true");
    };

    const closeCalendar = () => {
        calendarOpen = false;
        calendarHover = null;
        calendarEl.hidden = true;
        datesTrigger.setAttribute("aria-expanded", "false");
        updateDateLabels();
    };

    const pickCalendarDate = (iso) => {
        if (!iso || iso < toDateStr(today)) return;
        const pickingNewRange = !calendarStart || (calendarStart && calendarEnd);
        if (pickingNewRange) {
            calendarStart = iso;
            calendarEnd = "";
        } else if (iso <= calendarStart) {
            calendarStart = iso;
            calendarEnd = "";
        } else {
            calendarEnd = iso;
            applyDateRange(calendarStart, calendarEnd);
            closeCalendar();
            return;
        }
        calendarHover = null;
        renderCalendar();
        updateDateLabels();
    };

    // Update the Guests & Rooms counter
    const updateOccupancyUI = () => {
        const adultVal = document.querySelector('[data-counter-value="adults"]');
        const childVal = document.querySelector('[data-counter-value="children"]');
        const roomVal = document.querySelector('[data-counter-value="rooms"]');

        if (adultVal) adultVal.textContent = state.adults;
        if (childVal) childVal.textContent = state.children;
        if (roomVal) roomVal.textContent = state.desiredRooms;

        const decAdult = document.querySelector('[data-counter-btn="adults"][data-step="-1"]');
        const decChild = document.querySelector('[data-counter-btn="children"][data-step="-1"]');
        const decRoom = document.querySelector('[data-counter-btn="rooms"][data-step="-1"]');

        if (decAdult) decAdult.disabled = state.adults <= 1;
        if (decChild) decChild.disabled = state.children <= 0;
        if (decRoom) decRoom.disabled = state.desiredRooms <= 1;

        occupancyText.textContent = `${adultsLabel(state.adults)} · ${childrenLabel(state.children)} · ${roomsLabel(state.desiredRooms)}`;
    };

    // Call the backend API to get real-time room availability

    const ROOM_KEYWORDS = [
        ["standard", "tiêu chuẩn"],
        ["deluxe", "cao cấp"],
        ["premier", "superior"],
        ["family", "gia đình"],
        ["luxury", "executive"],
        ["presidential", "tổng thống", "vip"]
    ];

    const normalizeText = (str) => (str || "").trim().toLowerCase();

    const syncCardDomWithRoom = (room) => {
        const titleEl = room.card.querySelector("h4");
        if (titleEl) titleEl.textContent = room.name;

        const metaFirstSpan = room.card.querySelector(".aurelia-room-meta span");
        if (metaFirstSpan) metaFirstSpan.textContent = `Up to ${room.capacity} guests/room`;

        const badge = room.card.querySelector(".aurelia-room-stock-badge");
        if (badge) {
            if (room.stock <= 0) badge.textContent = "Sold out";
            else if (room.stock === 1) badge.textContent = "Only 1 room left";
            else if (room.stock <= 3) badge.textContent = `Only ${room.stock} rooms left`;
            else badge.textContent = `${room.stock} rooms available`;
        }

        const nightRateEl = room.card.querySelector(".aurelia-room-night-rate");
        if (nightRateEl) {
            nightRateEl.textContent = `${formatMoney(room.price)} / night`;
        }
    };

    const fetchAvailability = async (checkIn, checkOut) => {
        const params = new URLSearchParams({ checkIn, checkOut });
        const response = await fetch(`${AVAILABILITY_ENDPOINT}?${params.toString()}`);
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.message || "Unable to check room availability from the server.");
        }

        const apiRooms = await response.json();
        const usedCardIndexes = new Set();
        const matchedApiIndexes = new Set();

        // 1. Match by ID or exact name first
        apiRooms.forEach((item, apiIdx) => {
            const apiName = normalizeText(item.roomTypeName);
            const cardIdx = roomList.findIndex(
                (r, idx) =>
                    !usedCardIndexes.has(idx) &&
                    ((r.roomTypeId && item.roomTypeId === r.roomTypeId) ||
                        normalizeText(r.name) === apiName)
            );
            if (cardIdx !== -1) {
                usedCardIndexes.add(cardIdx);
                matchedApiIndexes.add(apiIdx);
                const room = roomList[cardIdx];
                room.roomTypeId = item.roomTypeId;
                room.name = item.roomTypeName;
                room.price = Number(item.basePrice);
                room.capacity = Number(item.maxOccupancy);
                room.stock = Number(item.availableRooms);
                syncCardDomWithRoom(room);
            }
        });

        // 2. Match by keyword group (e.g. Superior <-> Premier, Executive <-> Luxury)
        apiRooms.forEach((item, apiIdx) => {
            if (matchedApiIndexes.has(apiIdx)) return;
            const apiName = normalizeText(item.roomTypeName);
            const group = ROOM_KEYWORDS.find((keys) => keys.some((k) => apiName.includes(k)));
            if (!group) return;

            const cardIdx = roomList.findIndex(
                (r, idx) =>
                    !usedCardIndexes.has(idx) &&
                    group.some((k) => normalizeText(r.name).includes(k))
            );
            if (cardIdx !== -1) {
                usedCardIndexes.add(cardIdx);
                matchedApiIndexes.add(apiIdx);
                const room = roomList[cardIdx];
                room.roomTypeId = item.roomTypeId;
                room.name = item.roomTypeName;
                room.price = Number(item.basePrice);
                room.capacity = Number(item.maxOccupancy);
                room.stock = Number(item.availableRooms);
                syncCardDomWithRoom(room);
            }
        });

        // 3. Map remaining room types in the DB to unused cards or create new cards
        const roomListContainer = document.querySelector(".aurelia-room-list");
        apiRooms.forEach((item, apiIdx) => {
            if (matchedApiIndexes.has(apiIdx)) return;
            const freeCardIdx = roomList.findIndex((_, idx) => !usedCardIndexes.has(idx));

            if (freeCardIdx !== -1) {
                usedCardIndexes.add(freeCardIdx);
                const room = roomList[freeCardIdx];
                room.roomTypeId = item.roomTypeId;
                room.name = item.roomTypeName;
                room.price = Number(item.basePrice);
                room.capacity = Number(item.maxOccupancy);
                room.stock = Number(item.availableRooms);
                syncCardDomWithRoom(room);
            } else if (roomList.length > 0 && roomListContainer) {
                const templateCard = roomList[0].card.cloneNode(true);
                roomListContainer.appendChild(templateCard);
                const newRoom = {
                    card: templateCard,
                    selectEl: templateCard.querySelector(".aurelia-room-select"),
                    detailBtn: templateCard.querySelector(".aurelia-room-detail"),
                    roomTypeId: item.roomTypeId,
                    name: item.roomTypeName,
                    capacity: Number(item.maxOccupancy),
                    price: Number(item.basePrice),
                    stock: Number(item.availableRooms),
                    image: roomList[0].image,
                    bed: "Standard bed",
                    area: "30 m²",
                    description: item.description || "Comfortable accommodation at Aurelia Hotel."
                };
                if (newRoom.selectEl) {
                    newRoom.selectEl.addEventListener("change", () => {
                        const qty = Number(newRoom.selectEl.value) || 0;
                        if (qty > 0) state.selectedCounts.set(newRoom.name, qty);
                        else state.selectedCounts.delete(newRoom.name);
                        renderRoomCards();
                        updateSummary();
                    });
                }
                roomList.push(newRoom);
                usedCardIndexes.add(roomList.length - 1);
                syncCardDomWithRoom(newRoom);
            }
        });

        // 4. Extra HTML cards not in the DB get zero stock
        roomList.forEach((room, idx) => {
            if (!usedCardIndexes.has(idx)) {
                room.stock = 0;
                syncCardDomWithRoom(room);
            }
            const currentQty = state.selectedCounts.get(room.name) || 0;
            if (currentQty > room.stock) {
                if (room.stock <= 0) state.selectedCounts.delete(room.name);
                else state.selectedCounts.set(room.name, room.stock);
            }
        });
    };

    // Calculate & display the best-fit recommendation
    const updateSmartRecommendation = () => {
        const guests = totalGuests();
        const available = roomList.filter((r) => r.stock > 0);
        state.recommendedPlan = [];

        if (!available.length) {
            recommendBox.hidden = false;
            recommendText.innerHTML = `No rooms are available from <strong>${formatDisplayDate(state.checkin)}</strong> to <strong>${formatDisplayDate(state.checkout)}</strong>.`;
            applyRecommendBtn.hidden = true;
            return;
        }

        // Find a combination that fits the guests and meets the desired room count
        const sortedByCap = [...available].sort((a, b) => a.price - b.price);
        let plan = [];

        // Prefer a single room type that fits the guests and desired room count
        const singleTypeFit = sortedByCap.find(
            (r) => r.stock >= state.desiredRooms && r.capacity * state.desiredRooms >= guests
        );

        if (singleTypeFit) {
            const minNeededForGuests = Math.ceil(guests / singleTypeFit.capacity);
            const qty = Math.min(singleTypeFit.stock, Math.max(state.desiredRooms, minNeededForGuests));
            plan.push({ room: singleTypeFit, qty });
        } else {
            // Combine from the largest-capacity rooms down
            const descCap = [...available].sort((a, b) => b.capacity - a.capacity || a.price - b.price);
            let remGuests = guests;
            let remRooms = state.desiredRooms;

            for (const r of descCap) {
                if (remGuests <= 0 && remRooms <= 0) break;
                const needByGuests = remGuests > 0 ? Math.ceil(remGuests / r.capacity) : 0;
                const qty = Math.min(r.stock, Math.max(needByGuests, remRooms));
                if (qty > 0) {
                    plan.push({ room: r, qty });
                    remGuests -= qty * r.capacity;
                    remRooms -= qty;
                }
            }

            if (remGuests > 0) {
                plan = [];
            }
        }

        if (plan.length > 0) {
            state.recommendedPlan = plan;
            const desc = plan.map((p) => `<strong>${p.qty} × ${p.room.name}</strong>`).join(" + ");
            const totalPlanPrice = plan.reduce((s, p) => s + p.qty * p.room.price * state.nights, 0);
            recommendBox.hidden = false;
            applyRecommendBtn.hidden = false;
            recommendText.innerHTML = `Suggested ${desc} (total ${formatMoney(totalPlanPrice)} for ${nightsLabel(state.nights)}) for ${guestsLabel(guests)}.`;
        } else {
            recommendBox.hidden = false;
            applyRecommendBtn.hidden = true;
            recommendText.innerHTML = `Current availability cannot accommodate <strong>${guestsLabel(guests)}</strong> on these dates.`;
        }
    };

    // Render the <select> dropdowns and per-night prices on each room card
    const renderRoomCards = () => {
        const guests = totalGuests();

        if (stayInfoEl) {
            stayInfoEl.textContent = `${formatDisplayDate(state.checkin)} – ${formatDisplayDate(state.checkout)} (${nightsLabel(state.nights)}) · ${adultsLabel(state.adults)}, ${childrenLabel(state.children)}`;
        }

        roomList.forEach((room) => {
            const selectedQty = state.selectedCounts.get(room.name) || 0;
            room.card.classList.toggle("is-selected", selectedQty > 0);

            const stayLabel = room.card.querySelector(".aurelia-room-stay-label");
            const stayPrice = room.card.querySelector(".aurelia-room-price");
            if (stayLabel) stayLabel.textContent = `Total for ${nightsLabel(state.nights)}`;
            if (stayPrice) stayPrice.textContent = formatMoney(room.price * state.nights);

            const hintEl = room.card.querySelector(".aurelia-capacity-hint");
            if (hintEl) {
                if (room.stock > 0 && room.capacity < guests) {
                    const needed = Math.ceil(guests / room.capacity);
                    hintEl.hidden = false;
                    hintEl.textContent = `Each room fits up to ${room.capacity} guests — your group of ${guestsLabel(guests)} needs at least ${roomsLabel(needed)} of this type (or a mix of room types).`;
                } else {
                    hintEl.hidden = true;
                }
            }

            if (room.selectEl) {
                if (room.stock <= 0) {
                    room.selectEl.innerHTML = `<option value="0">Sold out</option>`;
                    room.selectEl.disabled = true;
                } else {
                    room.selectEl.disabled = false;
                    const options = [`<option value="0" ${selectedQty === 0 ? "selected" : ""}>0 rooms</option>`];
                    for (let i = 1; i <= room.stock; i++) {
                        const subTotal = formatMoney(i * room.price * state.nights);
                        options.push(
                            `<option value="${i}" ${selectedQty === i ? "selected" : ""}>${roomsLabel(i)} (${subTotal})</option>`
                        );
                    }
                    room.selectEl.innerHTML = options.join("");
                }
            }
        });
    };

    // Update the sticky summary column on the right
    const updateSummary = () => {
        $("summary-checkin").textContent = formatDisplayDate(state.checkin);
        $("summary-checkout").textContent = formatDisplayDate(state.checkout);
        $("summary-nights").textContent = nightsLabel(state.nights);
        $("summary-guests").textContent =
            state.children > 0
                ? `${adultsLabel(state.adults)}, ${childrenLabel(state.children)}`
                : adultsLabel(state.adults);

        const selected = getSelectedRooms();
        const totalRoomsCount = getTotalSelectedRooms();
        $("summary-rooms-count").textContent = roomsLabel(totalRoomsCount);

        const listEl = $("summary-room-list");
        const warningEl = $("booking-capacity-warning");
        const roomErrEl = $("booking-room-error");
        const continueBtn = $("booking-continue");

        roomErrEl.textContent = "";

        if (!selected.length) {
            listEl.innerHTML = `<li class="is-empty">Please select at least 1 room from the list on the left.</li>`;
            warningEl.hidden = true;
            continueBtn.disabled = true;
        } else {
            listEl.innerHTML = selected
                .map(
                    (r) => `
                    <li>
                        <span>${r.qty} × ${r.name}</span>
                        <strong>${formatMoney(r.qty * r.price * state.nights)}</strong>
                    </li>`
                )
                .join("");

            const cap = getTotalCapacity();
            const guests = totalGuests();
            if (cap < guests) {
                warningEl.hidden = false;
                warningEl.textContent = `The selected rooms fit ${guestsLabel(cap)}, ${guestsLabel(guests - cap)} short of your group. Please add more rooms.`;
                continueBtn.disabled = true;
            } else {
                warningEl.hidden = true;
                continueBtn.disabled = state.step !== 1;
            }
        }

        $("summary-total").textContent = formatMoney(getTotalAmount());
    };

    // Navigate between the 3 steps
    const goToStep = (step) => {
        state.step = step;

        document.querySelectorAll("[data-step-indicator]").forEach((el) => {
            const s = Number(el.dataset.stepIndicator);
            el.classList.toggle("is-active", s === step);
            el.classList.toggle("is-completed", s < step);
        });

        const mainLayout = $("aurelia-booking-main");
        const stepRooms = $("aurelia-step-rooms");
        const stepGuest = $("aurelia-step-guest");
        const stepConfirm = $("aurelia-step-confirmation");
        const changeRoomsLink = $("booking-change-rooms");
        const continueBtn = $("booking-continue");

        if (step === 1) {
            mainLayout.hidden = false;
            stepRooms.hidden = false;
            stepGuest.hidden = true;
            stepConfirm.hidden = true;
            changeRoomsLink.hidden = true;
            continueBtn.hidden = false;
            updateSummary();
        } else if (step === 2) {
            mainLayout.hidden = false;
            stepRooms.hidden = true;
            stepGuest.hidden = false;
            stepConfirm.hidden = true;
            changeRoomsLink.hidden = false;
            continueBtn.hidden = true;
        } else if (step === 3) {
            mainLayout.hidden = true;
            stepConfirm.hidden = false;
        }
    };

    // Guests & Rooms popover events
    occupancyTrigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const isOpen = !occupancyPopover.hidden;
        occupancyPopover.hidden = isOpen;
        occupancyTrigger.setAttribute("aria-expanded", String(!isOpen));
    });

    occupancyDoneBtn.addEventListener("click", () => {
        occupancyPopover.hidden = true;
        occupancyTrigger.setAttribute("aria-expanded", "false");
    });

    document.addEventListener("click", (e) => {
        if (!occupancyPopover.contains(e.target) && !occupancyTrigger.contains(e.target)) {
            occupancyPopover.hidden = true;
            occupancyTrigger.setAttribute("aria-expanded", "false");
        }
        if (calendarOpen && datesWrap && !datesWrap.contains(e.target)) {
            closeCalendar();
        }
    });

    document.querySelectorAll("[data-counter-btn]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const type = btn.dataset.counterBtn;
            const delta = Number(btn.dataset.step);
            if (type === "adults") state.adults = Math.max(1, Math.min(20, state.adults + delta));
            if (type === "children") state.children = Math.max(0, Math.min(10, state.children + delta));
            if (type === "rooms") state.desiredRooms = Math.max(1, Math.min(10, state.desiredRooms + delta));

            updateOccupancyUI();
            renderRoomCards();
            updateSmartRecommendation();
            updateSummary();
        });
    });

    // Stay dates calendar
    datesTrigger.addEventListener("click", (event) => {
        event.stopPropagation();
        if (calendarOpen) closeCalendar();
        else openCalendar();
    });

    calendarEl.addEventListener("click", (event) => {
        event.stopPropagation();
        const nav = event.target.closest("[data-calendar-nav]");
        if (nav) {
            calendarMonth = new Date(
                calendarMonth.getFullYear(),
                calendarMonth.getMonth() + Number(nav.dataset.calendarNav),
                1
            );
            renderCalendar();
            return;
        }
        const day = event.target.closest("[data-calendar-date]");
        if (day && !day.disabled) pickCalendarDate(day.dataset.calendarDate);
    });

    calendarEl.addEventListener("mouseover", (event) => {
        const day = event.target.closest("[data-calendar-date]");
        if (!day || day.disabled) return;
        if (calendarHover === day.dataset.calendarDate) return;
        calendarHover = day.dataset.calendarDate;
        renderCalendar();
    });

    calendarEl.addEventListener("mouseleave", () => {
        if (!calendarHover) return;
        calendarHover = null;
        renderCalendar();
    });

    // Submit the search bar -> call the availability API
    searchForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        searchError.textContent = "";
        occupancyPopover.hidden = true;
        occupancyTrigger.setAttribute("aria-expanded", "false");

        const start = parseDateStr(checkinInput.value);
        const end = parseDateStr(checkoutInput.value);
        if (!start || !end || start < today || end <= start) {
            searchError.textContent = "Please choose a valid check-in and check-out date.";
            return;
        }

        const submitBtn = searchForm.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.textContent = "Searching...";

        try {
            await fetchAvailability(checkinInput.value, checkoutInput.value);
            state.checkin = checkinInput.value;
            state.checkout = checkoutInput.value;
            syncDates();
            renderRoomCards();
            updateSmartRecommendation();
            updateSummary();
            if (state.step !== 1) goToStep(1);
        } catch (err) {
            searchError.textContent = err.message || "Unable to reach the server.";
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "Check availability";
        }
    });

    // Apply the smart room recommendation
    applyRecommendBtn.addEventListener("click", () => {
        if (!state.recommendedPlan.length) return;
        state.selectedCounts.clear();
        state.recommendedPlan.forEach((p) => {
            state.selectedCounts.set(p.room.name, p.qty);
        });
        renderRoomCards();
        updateSummary();
    });

    // Change the <select> quantity on each room card
    roomList.forEach((room) => {
        if (room.selectEl) {
            room.selectEl.addEventListener("change", () => {
                const qty = Number(room.selectEl.value) || 0;
                if (qty > 0) state.selectedCounts.set(room.name, qty);
                else state.selectedCounts.delete(room.name);

                renderRoomCards();
                updateSummary();
            });
        }

        // Open the room detail modal
        if (room.detailBtn) {
            room.detailBtn.addEventListener("click", () => {
                activeModalRoom = room;
                modalImage.src = room.image;
                modalTitle.textContent = room.name;
                modalDesc.textContent = room.description;
                modalCapacity.textContent = `Max capacity: ${room.capacity} guests/room`;
                modalBed.textContent = `Bed type: ${room.bed}`;
                modalArea.textContent = `Size: ${room.area}`;
                modalPrice.textContent = formatMoney(room.price);

                const currentQty = state.selectedCounts.get(room.name) || 0;
                modalSelectBtn.disabled = room.stock <= 0 || currentQty >= room.stock;
                modalSelectBtn.textContent =
                    room.stock <= 0
                        ? "Sold out"
                        : currentQty >= room.stock
                            ? "Maximum available rooms selected"
                            : "+ Add 1 room to booking";

                roomModal.classList.add("is-open");
                roomModal.setAttribute("aria-hidden", "false");
            });
        }
    });

    // Close & interact with the room detail modal
    document.querySelectorAll("[data-modal-close]").forEach((el) => {
        el.addEventListener("click", () => {
            roomModal.classList.remove("is-open");
            roomModal.setAttribute("aria-hidden", "true");
        });
    });

    modalSelectBtn.addEventListener("click", () => {
        if (!activeModalRoom) return;
        const current = state.selectedCounts.get(activeModalRoom.name) || 0;
        if (current < activeModalRoom.stock) {
            state.selectedCounts.set(activeModalRoom.name, current + 1);
            renderRoomCards();
            updateSummary();
        }
        roomModal.classList.remove("is-open");
        roomModal.setAttribute("aria-hidden", "true");
    });

    // Move between step 1 and 2
    $("booking-continue").addEventListener("click", () => {
        if (getTotalSelectedRooms() === 0 || getTotalCapacity() < totalGuests()) return;
        goToStep(2);
        $("section_form").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    $("booking-back-to-rooms").addEventListener("click", () => goToStep(1));
    $("booking-change-rooms").addEventListener("click", () => goToStep(1));

    // Submit guest details in step 2 -> send the booking to the backend
    const guestForm = $("aurelia-guest-form");
    const submitError = $("booking-submit-error");
    const submitBtn = $("booking-submit-btn");

    guestForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        submitError.textContent = "";

        const fullName = $("guest-name").value.trim();
        const email = $("guest-email").value.trim();
        const phone = $("guest-phone").value.trim();
        const arrivalTime = $("guest-arrival").value;
        const specialRequests = $("guest-note").value.trim();

        if (!fullName) {
            submitError.textContent = "Please enter the guest's full name.";
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            submitError.textContent = "Invalid email address.";
            return;
        }
        if (!/^[0-9+\s().-]{8,15}$/.test(phone)) {
            submitError.textContent = "Invalid phone number (8–15 digits).";
            return;
        }

        const selectedRooms = getSelectedRooms();
        if (selectedRooms.some((r) => !r.roomTypeId)) {
            submitError.textContent = "Room type is not synced with the system. Please go back and click 'Check availability'.";
            return;
        }

        const payload = {
            fullName,
            email,
            phone,
            arrivalTime,
            specialRequests,
            checkInDate: state.checkin,
            checkOutDate: state.checkout,
            adultCount: state.adults,
            childCount: state.children,
            rooms: selectedRooms.map((r) => ({
                roomTypeId: r.roomTypeId,
                quantity: r.qty
            }))
        };

        submitBtn.disabled = true;
        submitBtn.textContent = "Confirming your booking...";

        try {
            const response = await fetch(`${API_BASE}/reservations`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(result.message || "Booking failed. Please try again.");
            }

            $("confirm-booking-code").textContent = result.reservationCode;
            $("confirm-guest-name").textContent = fullName;
            $("confirm-guest-contact").textContent = `${email} · ${phone}`;
            $("confirm-guest-arrival").textContent = arrivalTime;
            $("confirm-stay-dates").textContent = `${formatDisplayDate(state.checkin)} – ${formatDisplayDate(state.checkout)} (${nightsLabel(state.nights)})`;
            $("confirm-stay-rooms").textContent = selectedRooms.map((r) => `${r.qty} × ${r.name}`).join(", ");
            $("confirm-stay-total").textContent = formatMoney(result.totalAmount ?? getTotalAmount());

            goToStep(3);
            $("section_form").scrollIntoView({ behavior: "smooth", block: "start" });
        } catch (err) {
            submitError.textContent = err.message || "Unable to reach the server while submitting your booking.";
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "Complete booking";
        }
    });

    // Book another room after finishing
    $("booking-new-btn").addEventListener("click", async () => {
        state.selectedCounts.clear();
        guestForm.reset();
        submitError.textContent = "";
        try {
            await fetchAvailability(state.checkin, state.checkout);
        } catch (err) {
            console.error(err);
        }
        renderRoomCards();
        updateSmartRecommendation();
        updateSummary();
        goToStep(1);
    });

    // Initialize the page
    (async () => {
        syncDates();
        calendarStart = state.checkin;
        calendarEnd = state.checkout;
        updateDateLabels();
        updateOccupancyUI();
        try {
            await fetchAvailability(state.checkin, state.checkout);
        } catch (err) {
            console.warn("Unable to load initial availability:", err.message);
        }
        renderRoomCards();
        updateSmartRecommendation();
        updateSummary();
        goToStep(1);
    })();
});
