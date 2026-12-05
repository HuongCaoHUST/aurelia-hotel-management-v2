document.addEventListener("DOMContentLoaded", () => {
    const $ = (id) => document.getElementById(id);

    const searchForm = $("aurelia-search-form");
    if (!searchForm) return;

    const API_BASE = "/api/public/booking";
    const AVAILABILITY_ENDPOINT = "/api/public/rooms/search"; // Thay bằng endpoint tìm phòng trống mới của bạn

    // Các phần tử thanh tìm kiếm
    const checkinInput = $("booking-checkin");
    const checkoutInput = $("booking-checkout");
    const occupancyTrigger = $("booking-occupancy-trigger");
    const occupancyPopover = $("booking-occupancy-popover");
    const occupancyText = $("booking-occupancy-text");
    const occupancyDoneBtn = $("booking-occupancy-done");
    const searchError = $("booking-search-error");

    // Các phần tử Bước 1 & Gợi ý
    const stayInfoEl = $("booking-stay-info");
    const recommendBox = $("aurelia-smart-recommend");
    const recommendText = $("aurelia-recommend-text");
    const applyRecommendBtn = $("aurelia-apply-recommend");

    // Danh sách thẻ phòng từ HTML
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

    // Modal chi tiết phòng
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

    // Hàm tiện ích định dạng
    const formatMoney = (amount) => `${Number(amount || 0).toLocaleString("vi-VN")}đ`;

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
        return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
    };

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfter = new Date(today);
    dayAfter.setDate(dayAfter.getDate() + 2);

    // Trạng thái đặt phòng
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

    // Đồng bộ ngày nhận/trả phòng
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

    // Cập nhật bộ đếm Khách & Phòng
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

        occupancyText.textContent = `${state.adults} người lớn · ${state.children} trẻ em · ${state.desiredRooms} phòng`;
    };

    // Gọi API Backend lấy số lượng phòng trống thực tế
    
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
        if (metaFirstSpan) metaFirstSpan.textContent = `Tối đa ${room.capacity} khách/phòng`;

        const badge = room.card.querySelector(".aurelia-room-stock-badge");
        if (badge) {
            if (room.stock <= 0) badge.textContent = "Hết phòng";
            else if (room.stock === 1) badge.textContent = "Chỉ còn 1 phòng duy nhất";
            else if (room.stock <= 3) badge.textContent = `Chỉ còn ${room.stock} phòng`;
            else badge.textContent = `Còn ${room.stock} phòng trống`;
        }

        const nightRateEl = room.card.querySelector(".aurelia-room-night-rate");
        if (nightRateEl) {
            nightRateEl.textContent = `${formatMoney(room.price)} / đêm`;
        }
    };

    const fetchAvailability = async (checkIn, checkOut) => {
        const params = new URLSearchParams({ checkIn, checkOut });
        const response = await fetch(`${AVAILABILITY_ENDPOINT}?${params.toString()}`);
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.message || "Không thể kiểm tra phòng trống từ máy chủ.");
        }

        const apiRooms = await response.json();
        const usedCardIndexes = new Set();
        const matchedApiIndexes = new Set();

        // 1. Khớp theo ID hoặc tên chính xác trước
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

        // 2. Khớp theo nhóm từ khóa (VD: Superior <-> Premier, Executive <-> Luxury)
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

        // 3. Khớp nốt các hạng phòng còn lại trong DB vào các thẻ chưa dùng hoặc tạo thẻ mới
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
                    bed: "Giường tiêu chuẩn",
                    area: "30 m²",
                    description: item.description || "Không gian nghỉ dưỡng tiện nghi tại Aurelia Hotel."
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

        // 4. Các thẻ HTML thừa không có trong DB sẽ đặt tồn kho = 0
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

    // Tính toán & hiển thị gợi ý tối ưu
    const updateSmartRecommendation = () => {
        const guests = totalGuests();
        const available = roomList.filter((r) => r.stock > 0);
        state.recommendedPlan = [];

        if (!available.length) {
            recommendBox.hidden = false;
            recommendText.innerHTML = `Hiện không còn phòng trống từ <strong>${formatDisplayDate(state.checkin)}</strong> đến <strong>${formatDisplayDate(state.checkout)}</strong>.`;
            applyRecommendBtn.hidden = true;
            return;
        }

        // Tìm phương án kết hợp đủ sức chứa và đạt ít nhất số phòng mong muốn
        const sortedByCap = [...available].sort((a, b) => a.price - b.price);
        let plan = [];

        // Ưu tiên tìm 1 loại phòng đơn đáp ứng đủ khách & số phòng mong muốn
        const singleTypeFit = sortedByCap.find(
            (r) => r.stock >= state.desiredRooms && r.capacity * state.desiredRooms >= guests
        );

        if (singleTypeFit) {
            const minNeededForGuests = Math.ceil(guests / singleTypeFit.capacity);
            const qty = Math.min(singleTypeFit.stock, Math.max(state.desiredRooms, minNeededForGuests));
            plan.push({ room: singleTypeFit, qty });
        } else {
            // Kết hợp từ phòng sức chứa lớn nhất xuống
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
            recommendText.innerHTML = `Đề xuất ${desc} (tổng ${formatMoney(totalPlanPrice)} cho ${state.nights} đêm) phù hợp cho ${guests} khách.`;
        } else {
            recommendBox.hidden = false;
            applyRecommendBtn.hidden = true;
            recommendText.innerHTML = `Số lượng phòng trống hiện tại chưa đủ sức chứa cho đoàn <strong>${guests} khách</strong> trong ngày này.`;
        }
    };

    // Render dropdown <select> và giá theo số đêm trên từng thẻ phòng
    const renderRoomCards = () => {
        const guests = totalGuests();

        if (stayInfoEl) {
            stayInfoEl.textContent = `${formatDisplayDate(state.checkin)} – ${formatDisplayDate(state.checkout)} (${state.nights} đêm) · ${state.adults} người lớn, ${state.children} trẻ em`;
        }

        roomList.forEach((room) => {
            const selectedQty = state.selectedCounts.get(room.name) || 0;
            room.card.classList.toggle("is-selected", selectedQty > 0);

            const stayLabel = room.card.querySelector(".aurelia-room-stay-label");
            const stayPrice = room.card.querySelector(".aurelia-room-price");
            if (stayLabel) stayLabel.textContent = `Tổng cho ${state.nights} đêm`;
            if (stayPrice) stayPrice.textContent = formatMoney(room.price * state.nights);

            const hintEl = room.card.querySelector(".aurelia-capacity-hint");
            if (hintEl) {
                if (room.stock > 0 && room.capacity < guests) {
                    const needed = Math.ceil(guests / room.capacity);
                    hintEl.hidden = false;
                    hintEl.textContent = `Mỗi phòng tối đa ${room.capacity} khách — đoàn ${guests} khách cần ít nhất ${needed} phòng loại này (hoặc kết hợp phòng khác).`;
                } else {
                    hintEl.hidden = true;
                }
            }

            if (room.selectEl) {
                if (room.stock <= 0) {
                    room.selectEl.innerHTML = `<option value="0">Hết phòng</option>`;
                    room.selectEl.disabled = true;
                } else {
                    room.selectEl.disabled = false;
                    const options = [`<option value="0" ${selectedQty === 0 ? "selected" : ""}>0 phòng</option>`];
                    for (let i = 1; i <= room.stock; i++) {
                        const subTotal = formatMoney(i * room.price * state.nights);
                        options.push(
                            `<option value="${i}" ${selectedQty === i ? "selected" : ""}>${i} phòng (${subTotal})</option>`
                        );
                    }
                    room.selectEl.innerHTML = options.join("");
                }
            }
        });
    };

    // Cập nhật cột tóm tắt bên phải
    const updateSummary = () => {
        $("summary-checkin").textContent = formatDisplayDate(state.checkin);
        $("summary-checkout").textContent = formatDisplayDate(state.checkout);
        $("summary-nights").textContent = `${state.nights} đêm`;
        $("summary-guests").textContent =
            state.children > 0
                ? `${state.adults} người lớn, ${state.children} trẻ em`
                : `${state.adults} người lớn`;

        const selected = getSelectedRooms();
        const totalRoomsCount = getTotalSelectedRooms();
        $("summary-rooms-count").textContent = `${totalRoomsCount} phòng`;

        const listEl = $("summary-room-list");
        const warningEl = $("booking-capacity-warning");
        const roomErrEl = $("booking-room-error");
        const continueBtn = $("booking-continue");

        roomErrEl.textContent = "";

        if (!selected.length) {
            listEl.innerHTML = `<li class="is-empty">Vui lòng chọn ít nhất 1 phòng ở danh sách bên trái.</li>`;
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
                warningEl.textContent = `Sức chứa các phòng đã chọn là ${cap} khách, còn thiếu chỗ cho ${guests - cap} khách nữa. Vui lòng chọn thêm phòng.`;
                continueBtn.disabled = true;
            } else {
                warningEl.hidden = true;
                continueBtn.disabled = state.step !== 1;
            }
        }

        $("summary-total").textContent = formatMoney(getTotalAmount());
    };

    // Điều hướng giữa 3 bước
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

    // Sự kiện Popover Khách & Phòng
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

    // Tự động chỉnh ngày trả phòng tối thiểu khi đổi ngày nhận phòng
    checkinInput.addEventListener("change", () => {
        if (!checkinInput.value) return;
        const d = parseDateStr(checkinInput.value);
        d.setDate(d.getDate() + 1);
        const minOut = toDateStr(d);
        checkoutInput.min = minOut;
        if (!checkoutInput.value || parseDateStr(checkoutInput.value) <= parseDateStr(checkinInput.value)) {
            checkoutInput.value = minOut;
        }
    });

    // Submit thanh tìm kiếm -> gọi API kiểm tra phòng trống
    searchForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        searchError.textContent = "";
        occupancyPopover.hidden = true;
        occupancyTrigger.setAttribute("aria-expanded", "false");

        const start = parseDateStr(checkinInput.value);
        const end = parseDateStr(checkoutInput.value);
        if (!start || !end || start < today || end <= start) {
            searchError.textContent = "Vui lòng chọn ngày nhận phòng và ngày trả phòng hợp lệ.";
            return;
        }

        const submitBtn = searchForm.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.textContent = "Đang tìm...";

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
            searchError.textContent = err.message || "Không thể kết nối tới máy chủ.";
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "Tìm phòng trống";
        }
    });

    // Áp dụng đề xuất phòng thông minh
    applyRecommendBtn.addEventListener("click", () => {
        if (!state.recommendedPlan.length) return;
        state.selectedCounts.clear();
        state.recommendedPlan.forEach((p) => {
            state.selectedCounts.set(p.room.name, p.qty);
        });
        renderRoomCards();
        updateSummary();
    });

    // Thay đổi <select> số lượng phòng trên từng thẻ phòng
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

        // Mở modal xem chi tiết phòng
        if (room.detailBtn) {
            room.detailBtn.addEventListener("click", () => {
                activeModalRoom = room;
                modalImage.src = room.image;
                modalTitle.textContent = room.name;
                modalDesc.textContent = room.description;
                modalCapacity.textContent = `Sức chứa tối đa: ${room.capacity} khách/phòng`;
                modalBed.textContent = `Loại giường: ${room.bed}`;
                modalArea.textContent = `Diện tích: ${room.area}`;
                modalPrice.textContent = formatMoney(room.price);

                const currentQty = state.selectedCounts.get(room.name) || 0;
                modalSelectBtn.disabled = room.stock <= 0 || currentQty >= room.stock;
                modalSelectBtn.textContent =
                    room.stock <= 0
                        ? "Đã hết phòng"
                        : currentQty >= room.stock
                            ? "Đã chọn tối đa số phòng trống"
                            : "+ Thêm 1 phòng này vào đơn";

                roomModal.classList.add("is-open");
                roomModal.setAttribute("aria-hidden", "false");
            });
        }
    });

    // Đóng & thao tác trên Modal chi tiết phòng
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

    // Chuyển bước 1 <-> 2
    $("booking-continue").addEventListener("click", () => {
        if (getTotalSelectedRooms() === 0 || getTotalCapacity() < totalGuests()) return;
        goToStep(2);
        $("section_form").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    $("booking-back-to-rooms").addEventListener("click", () => goToStep(1));
    $("booking-change-rooms").addEventListener("click", () => goToStep(1));

    // Submit thông tin khách hàng ở Bước 2 -> Gửi đơn lên Backend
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
            submitError.textContent = "Vui lòng nhập họ và tên người đặt phòng.";
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            submitError.textContent = "Địa chỉ email không hợp lệ.";
            return;
        }
        if (!/^[0-9+\s().-]{8,15}$/.test(phone)) {
            submitError.textContent = "Số điện thoại không hợp lệ (8–15 chữ số).";
            return;
        }

        const selectedRooms = getSelectedRooms();
        if (selectedRooms.some((r) => !r.roomTypeId)) {
            submitError.textContent = "Hạng phòng chưa đồng bộ mã từ hệ thống. Vui lòng quay lại bấm 'Tìm phòng trống'.";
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
        submitBtn.textContent = "Đang xác nhận đặt phòng...";

        try {
            const response = await fetch(`${API_BASE}/reservations`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(result.message || "Đặt phòng thất bại. Vui lòng thử lại.");
            }

            $("confirm-booking-code").textContent = result.reservationCode;
            $("confirm-guest-name").textContent = fullName;
            $("confirm-guest-contact").textContent = `${email} · ${phone}`;
            $("confirm-guest-arrival").textContent = arrivalTime;
            $("confirm-stay-dates").textContent = `${formatDisplayDate(state.checkin)} – ${formatDisplayDate(state.checkout)} (${state.nights} đêm)`;
            $("confirm-stay-rooms").textContent = selectedRooms.map((r) => `${r.qty} × ${r.name}`).join(", ");
            $("confirm-stay-total").textContent = formatMoney(result.totalAmount ?? getTotalAmount());

            goToStep(3);
            $("section_form").scrollIntoView({ behavior: "smooth", block: "start" });
        } catch (err) {
            submitError.textContent = err.message || "Lỗi kết nối máy chủ khi gửi đơn đặt phòng.";
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "Hoàn tất đặt phòng";
        }
    });

    // Đặt thêm phòng mới sau khi hoàn tất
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

    // Khởi tạo trang
    (async () => {
        syncDates();
        updateOccupancyUI();
        try {
            await fetchAvailability(state.checkin, state.checkout);
        } catch (err) {
            console.warn("Không thể tải tồn kho ban đầu:", err.message);
        }
        renderRoomCards();
        updateSmartRecommendation();
        updateSummary();
        goToStep(1);
    })();
});