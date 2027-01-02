import React, { useEffect, useMemo, useState } from "react";
import {
  addDaysIso,
  buildMonthGrid,
  formatDisplayDate,
  nightsBetween,
  parseDateStr,
  pickRange,
  toDateStr,
  todayIso
} from "./date-utils";
import { createReservation, fetchRoomTypes, resolveImageUrl, searchAvailability } from "./api";

// ---- formatting helpers -------------------------------------------------

const formatMoney = (amount) => `${Number(amount || 0).toLocaleString("en-US")} VND`;
const pluralize = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;
const nightsLabel = (n) => pluralize(n, "night", "nights");
const adultsLabel = (n) => pluralize(n, "adult", "adults");
const childrenLabel = (n) => pluralize(n, "child", "children");
const roomsLabel = (n) => pluralize(n, "room", "rooms");
const guestsLabel = (n) => pluralize(n, "guest", "guests");

const TAG_BY_NAME = { "Standard Room": "COMFORT", "Presidential Suite": "EXCLUSIVE" };
const tagFor = (name) =>
  TAG_BY_NAME[name] || String(name || "Room").split(" ")[0].toUpperCase();

const perksFor = (amenities) =>
  amenities && amenities.length
    ? amenities.slice(0, 3)
    : ["Free cancellation", "No prepayment needed"];

const ARRIVAL_OPTIONS = [
  "Not sure yet",
  "14:00 – 15:00 (Standard check-in)",
  "15:00 – 16:00",
  "16:00 – 18:00",
  "18:00 – 20:00",
  "After 20:00 (Late check-in)"
];

// Merge live availability with the room-type metadata (description, bed, size,
// amenities) so the cards are fully dynamic.
function mergeRooms(availability, roomTypesMeta) {
  const byId = new Map((roomTypesMeta || []).map((t) => [Number(t.id), t]));
  return (availability || [])
    .map((item) => {
      const meta = byId.get(Number(item.roomTypeId)) || {};
      return {
        id: String(item.roomTypeId),
        roomTypeId: item.roomTypeId,
        name: item.roomTypeName,
        price: Number(item.basePrice),
        capacity: Number(item.maxOccupancy),
        stock: Number(item.availableRooms),
        imageUrl: item.imageUrl || meta.imageUrl || null,
        description: meta.description || "",
        bed: meta.bedType || "",
        area: meta.sizeInSquareMeters ? `${meta.sizeInSquareMeters} m²` : "",
        amenities: meta.amenities || [],
        tag: tagFor(item.roomTypeName),
        perks: perksFor(meta.amenities)
      };
    })
    .sort((a, b) => a.price - b.price);
}

// Best-fit room combination for the group, mirroring the original logic.
function buildRecommendation(rooms, guests, desiredRooms) {
  const available = rooms.filter((r) => r.stock > 0);
  if (!available.length) return [];

  const sortedByCap = [...available].sort((a, b) => a.price - b.price);
  const singleTypeFit = sortedByCap.find(
    (r) => r.stock >= desiredRooms && r.capacity * desiredRooms >= guests
  );

  if (singleTypeFit) {
    const minNeeded = Math.ceil(guests / singleTypeFit.capacity);
    const qty = Math.min(singleTypeFit.stock, Math.max(desiredRooms, minNeeded));
    return [{ room: singleTypeFit, qty }];
  }

  const descCap = [...available].sort((a, b) => b.capacity - a.capacity || a.price - b.price);
  const plan = [];
  let remGuests = guests;
  let remRooms = desiredRooms;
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
  return remGuests > 0 ? [] : plan;
}

// ---- sub-components ------------------------------------------------------

function Calendar({ month, start, end, hover, onNav, onPick, onHover, onLeave, today }) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const previewEnd = end || (start && hover && hover > start ? hover : null);
  const nights = nightsBetween(start, end);
  const monthLabel = first.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <div className="aurelia-calendar" onMouseLeave={onLeave}>
      <div className="aurelia-calendar-summary">
        <span>
          <small>Check-in</small>
          <strong>{start ? formatDisplayDate(start) : "Select date"}</strong>
        </span>
        <span className="aurelia-calendar-arrow">→</span>
        <span>
          <small>Check-out</small>
          <strong>{end ? formatDisplayDate(end) : "Select date"}</strong>
        </span>
        <span className="aurelia-calendar-nights">
          {end
            ? pluralize(nights || 1, "night", "nights")
            : start
              ? "Pick check-out"
              : "Pick check-in"}
        </span>
      </div>

      <div className="aurelia-calendar-head">
        <button type="button" className="aurelia-calendar-nav" onClick={() => onNav(-1)} aria-label="Previous month">‹</button>
        <strong>{monthLabel}</strong>
        <button type="button" className="aurelia-calendar-nav" onClick={() => onNav(1)} aria-label="Next month">›</button>
      </div>

      <div className="aurelia-calendar-weekdays">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>

      <div className="aurelia-calendar-grid">
        {buildMonthGrid(month).map((date, index) => {
          const iso = toDateStr(date);
          const outside = date.getMonth() !== first.getMonth();
          const disabled = iso < today;
          const classes = ["aurelia-calendar-day"];
          if (outside) classes.push("is-outside");
          if (iso === start) classes.push("is-start");
          if (iso === end) classes.push("is-end");
          if (start && previewEnd && iso > start && iso < previewEnd) classes.push("is-in-range");
          if (iso === today) classes.push("is-today");
          return (
            <button
              type="button"
              key={index}
              className={classes.join(" ")}
              disabled={disabled}
              onClick={() => onPick(iso)}
              onMouseEnter={() => onHover(iso)}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>

      <div className="aurelia-calendar-hint">
        {!start ? "Choose a check-in date" : !end ? "Now choose a check-out date" : `${pluralize(nights || 1, "night", "nights")} selected`}
      </div>
    </div>
  );
}

function RoomCard({ room, qty, nights, guests, onChange, onDetails }) {
  const selected = qty > 0;
  const showHint = room.stock > 0 && room.capacity < guests;
  const needed = Math.ceil(guests / room.capacity);

  return (
    <article className={`aurelia-room-card${selected ? " is-selected" : ""}`}>
      <div className="aurelia-room-media">
        <img src={resolveImageUrl(room.imageUrl) || "/images/form/1.jpg"} alt={room.name} loading="lazy" decoding="async" />
        <span className="aurelia-room-stock-badge">
          {room.stock <= 0
            ? "Sold out"
            : room.stock === 1
              ? "Only 1 room left"
              : room.stock <= 3
                ? `Only ${room.stock} rooms left`
                : `${room.stock} rooms available`}
        </span>
      </div>

      <div className="aurelia-room-content">
        <div>
          <span className="aurelia-room-tag">{room.tag}</span>
          <h4>{room.name}</h4>
          <p className="aurelia-room-desc">{room.description || "Comfortable accommodation at Aurelia Hotel."}</p>
          <div className="aurelia-room-meta">
            <span>Up to {room.capacity} guests/room</span>
            {room.bed && <span>· {room.bed}</span>}
            {room.area && <span>· {room.area}</span>}
          </div>
          <div className="aurelia-room-perks">
            {room.perks.map((perk) => (
              <span className="aurelia-perk-badge" key={perk}>{perk}</span>
            ))}
          </div>
          {showHint && (
            <div className="aurelia-capacity-hint">
              Each room fits up to {room.capacity} guests — your group of {guestsLabel(guests)} needs at
              least {roomsLabel(needed)} of this type (or a mix of room types).
            </div>
          )}
        </div>

        <div className="aurelia-room-footer">
          <button type="button" className="aurelia-room-detail" onClick={onDetails}>View room details</button>
          <div className="aurelia-room-booking-col">
            <div className="aurelia-room-price-block">
              <span className="aurelia-room-stay-label">Total for {nightsLabel(nights)}</span>
              <strong className="aurelia-room-price">{formatMoney(room.price * nights)}</strong>
              <span className="aurelia-room-night-rate">{formatMoney(room.price)} / night</span>
            </div>
            <div className="aurelia-room-select-wrap">
              <label>Select quantity</label>
              <select
                className="aurelia-room-select"
                aria-label={`Select quantity of ${room.name}`}
                value={qty}
                disabled={room.stock <= 0}
                onChange={(e) => onChange(Number(e.target.value) || 0)}
              >
                {room.stock <= 0 ? (
                  <option value="0">Sold out</option>
                ) : (
                  Array.from({ length: room.stock + 1 }, (_, i) => (
                    <option key={i} value={i}>
                      {i === 0 ? "0 rooms" : `${roomsLabel(i)} (${formatMoney(i * room.price * nights)})`}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function RoomModal({ room, qty, onClose, onAdd }) {
  const soldOut = room.stock <= 0;
  const maxed = qty >= room.stock;
  return (
    <div className="aurelia-room-modal is-open" aria-hidden="false">
      <div className="aurelia-room-modal-backdrop" onClick={onClose}></div>
      <div className="aurelia-room-modal-content" role="dialog" aria-modal="true" aria-labelledby="aurelia-modal-title">
        <button type="button" className="aurelia-modal-close" onClick={onClose} aria-label="Close">×</button>
        <img id="aurelia-modal-image" src={resolveImageUrl(room.imageUrl) || "/images/form/1.jpg"} alt="Room preview" className="aurelia-modal-image" />
        <div className="aurelia-modal-body">
          <span className="aurelia-booking-eyebrow">ROOM DETAILS</span>
          <h3 id="aurelia-modal-title">{room.name}</h3>
          <p id="aurelia-modal-description">{room.description}</p>
          <div className="aurelia-modal-meta">
            <span id="aurelia-modal-capacity">Max capacity: {room.capacity} guests/room</span>
            <span id="aurelia-modal-bed">Bed type: {room.bed || "—"}</span>
            <span id="aurelia-modal-area">Size: {room.area || "—"}</span>
            <span>Amenities: Free high-speed Wi-Fi, Air conditioning, Flat-screen TV, In-room safe, Complimentary tea &amp; coffee</span>
          </div>
          <div className="aurelia-modal-price">
            <span>Price per night (taxes &amp; fees included)</span>
            <strong id="aurelia-modal-price">{formatMoney(room.price)}</strong>
            <small>/ night</small>
          </div>
          <button type="button" className="aurelia-primary-button" disabled={soldOut || maxed} onClick={onAdd}>
            {soldOut ? "Sold out" : maxed ? "Maximum available rooms selected" : "+ Add 1 room to booking"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- main component ------------------------------------------------------

export default function BookingApp() {
  const today = todayIso();
  const [step, setStep] = useState(1);
  const [checkIn, setCheckIn] = useState(addDaysIso(today, 1));
  const [checkOut, setCheckOut] = useState(addDaysIso(today, 2));
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [desiredRooms, setDesiredRooms] = useState(1);

  const [availability, setAvailability] = useState([]);
  const [roomTypesMeta, setRoomTypesMeta] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  const [selectedCounts, setSelectedCounts] = useState({});
  const [modalRoom, setModalRoom] = useState(null);

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const base = parseDateStr(addDaysIso(today, 1)) || new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const [calStart, setCalStart] = useState(addDaysIso(today, 1));
  const [calEnd, setCalEnd] = useState(addDaysIso(today, 2));
  const [calHover, setCalHover] = useState(null);

  const [occupancyOpen, setOccupancyOpen] = useState(false);
  const [guest, setGuest] = useState({ name: "", email: "", phone: "", arrival: ARRIVAL_OPTIONS[1], note: "" });
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  // Initial data load.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const meta = await fetchRoomTypes();
        if (!cancelled) setRoomTypesMeta(meta || []);
      } catch {
        /* keep static fallback */
      }
      try {
        const avail = await searchAvailability({ checkIn: addDaysIso(today, 1), checkOut: addDaysIso(today, 2) });
        if (!cancelled) setAvailability(avail || []);
      } catch {
        /* leave empty; cards show fallback */
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rooms = useMemo(() => mergeRooms(availability, roomTypesMeta), [availability, roomTypesMeta]);
  const nights = Math.max(1, nightsBetween(checkIn, checkOut));
  const guests = adults + children;

  const selectedRooms = useMemo(
    () => rooms.filter((r) => (selectedCounts[r.id] || 0) > 0).map((r) => ({ ...r, qty: selectedCounts[r.id] })),
    [rooms, selectedCounts]
  );
  const totalRooms = selectedRooms.reduce((s, r) => s + r.qty, 0);
  const totalCapacity = selectedRooms.reduce((s, r) => s + r.qty * r.capacity, 0);
  const totalAmount = selectedRooms.reduce((s, r) => s + r.qty * r.price * nights, 0);

  const recommendation = useMemo(
    () => buildRecommendation(rooms, guests, desiredRooms),
    [rooms, guests, desiredRooms]
  );

  const continueDisabled = totalRooms === 0 || totalCapacity < guests;

  // ---- actions -----------------------------------------------------------

  const changeQty = (roomId, qty) => {
    setSelectedCounts((cur) => {
      const next = { ...cur };
      if (qty > 0) next[roomId] = qty;
      else delete next[roomId];
      return next;
    });
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    setSearchError("");
    setOccupancyOpen(false);
    const start = parseDateStr(checkIn);
    const end = parseDateStr(checkOut);
    if (!start || !end || start < parseDateStr(today) || end <= start) {
      setSearchError("Please choose a valid check-in and check-out date.");
      return;
    }
    setSearching(true);
    try {
      const avail = await searchAvailability({ checkIn, checkOut });
      setAvailability(avail || []);
      setStep(1);
    } catch (err) {
      setSearchError(err.message || "Unable to reach the server.");
    } finally {
      setSearching(false);
    }
  };

  const openCalendar = () => {
    const base = parseDateStr(checkIn) || new Date();
    setCalStart(checkIn);
    setCalEnd(checkOut);
    setCalHover(null);
    setCalMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    setCalendarOpen(true);
  };

  const closeCalendar = () => {
    setCalendarOpen(false);
    setCalHover(null);
  };

  const applyDateRange = (start, end) => {
    setCheckIn(start);
    setCheckOut(end);
  };

  const pickDate = (iso) => {
    if (!iso || iso < today) return;
    const next = pickRange(calStart, calEnd, iso);
    setCalStart(next.start);
    setCalEnd(next.end);
    if (next.start && next.end) {
      applyDateRange(next.start, next.end);
      setCalendarOpen(false);
      return;
    }
    setCalHover(null);
  };

  const navMonth = (delta) => {
    setCalMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));
  };

  const stepCounter = (type, delta, min, max) => {
    if (type === "adults") setAdults((v) => Math.max(min, Math.min(max, v + delta)));
    if (type === "children") setChildren((v) => Math.max(min, Math.min(max, v + delta)));
    if (type === "rooms") setDesiredRooms((v) => Math.max(min, Math.min(max, v + delta)));
  };

  const applyRecommendation = () => {
    const counts = {};
    recommendation.forEach((p) => {
      counts[p.room.id] = p.qty;
    });
    setSelectedCounts(counts);
  };

  const openModal = (room) => setModalRoom(room);
  const addFromModal = () => {
    if (!modalRoom) return;
    const cur = selectedCounts[modalRoom.id] || 0;
    if (cur < modalRoom.stock) changeQty(modalRoom.id, cur + 1);
    setModalRoom(null);
  };

  const goToStep = (next) => {
    setStep(next);
    if (next !== 1) document.getElementById("section_form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleGuestSubmit = async (e) => {
    e.preventDefault();
    setSubmitError("");
    const fullName = guest.name.trim();
    const email = guest.email.trim();
    const phone = guest.phone.trim();

    if (!fullName) return setSubmitError("Please enter the guest's full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setSubmitError("Invalid email address.");
    if (!/^[0-9+\s().-]{8,15}$/.test(phone)) return setSubmitError("Invalid phone number (8–15 digits).");

    if (selectedRooms.some((r) => !r.roomTypeId)) {
      return setSubmitError("Room type is not synced with the system. Please go back and click 'Check availability'.");
    }

    const payload = {
      fullName,
      email,
      phone,
      arrivalTime: guest.arrival,
      specialRequests: guest.note,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      adultCount: adults,
      childCount: children,
      rooms: selectedRooms.map((r) => ({ roomTypeId: r.roomTypeId, quantity: r.qty }))
    };

    setSubmitting(true);
    try {
      const result = await createReservation(payload);
      setConfirmation({
        code: result.reservationCode,
        total: result.totalAmount ?? totalAmount,
        fullName,
        email,
        phone,
        arrival: guest.arrival,
        rooms: selectedRooms
      });
      goToStep(3);
    } catch (err) {
      setSubmitError(err.message || "Unable to reach the server while submitting your booking.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetBooking = async () => {
    setSelectedCounts({});
    setGuest({ name: "", email: "", phone: "", arrival: ARRIVAL_OPTIONS[1], note: "" });
    setSubmitError("");
    setConfirmation(null);
    try {
      const avail = await searchAvailability({ checkIn, checkOut });
      setAvailability(avail || []);
    } catch {
      /* keep current */
    }
    goToStep(1);
  };

  // ---- render ------------------------------------------------------------

  return (
    <div className="container">
      <div className="aurelia-booking-heading">
        <span className="aurelia-booking-eyebrow">AURELIA RESERVATION</span>
        <h2>Book Your Stay</h2>
        <p>Check availability, choose the perfect room, and receive instant confirmation.</p>
      </div>

      <div className="aurelia-stepper" aria-label="Booking progress">
        <div className={`aurelia-step-item${step === 1 ? " is-active" : ""}${step > 1 ? " is-completed" : ""}`}>
          <span className="aurelia-step-num">1</span>
          <span>Choose room</span>
        </div>
        <span className="aurelia-step-divider"></span>
        <div className={`aurelia-step-item${step === 2 ? " is-active" : ""}${step > 2 ? " is-completed" : ""}`}>
          <span className="aurelia-step-num">2</span>
          <span>Your details</span>
        </div>
        <span className="aurelia-step-divider"></span>
        <div className={`aurelia-step-item${step === 3 ? " is-active" : ""}`}>
          <span className="aurelia-step-num">3</span>
          <span>Confirm booking</span>
        </div>
      </div>

      <div className="aurelia-search-panel">
        <form onSubmit={handleSearch}>
          <div className="aurelia-search-bar-grid">
            <div className="aurelia-field aurelia-dates-wrap">
              <label>Stay dates</label>
              <button type="button" className="aurelia-dates-trigger" aria-expanded={calendarOpen} onClick={() => (calendarOpen ? closeCalendar() : openCalendar())}>
                <span className="aurelia-dates-part">
                  <small>Check-in</small>
                  <strong>{formatDisplayDate(checkIn)}</strong>
                </span>
                <span className="aurelia-dates-arrow">→</span>
                <span className="aurelia-dates-part">
                  <small>Check-out</small>
                  <strong>{formatDisplayDate(checkOut)}</strong>
                </span>
                <span className="aurelia-dates-nights">{nightsLabel(nights)}</span>
              </button>
              {calendarOpen && (
                <Calendar
                  month={calMonth}
                  start={calStart}
                  end={calEnd}
                  hover={calHover}
                  today={today}
                  onNav={navMonth}
                  onPick={pickDate}
                  onHover={setCalHover}
                  onLeave={() => setCalHover(null)}
                />
              )}
            </div>

            <div className="aurelia-field aurelia-occupancy-wrap">
              <label>Guests &amp; Rooms</label>
              <button type="button" className="aurelia-occupancy-trigger" aria-expanded={occupancyOpen} onClick={() => setOccupancyOpen((v) => !v)}>
                <span>{adultsLabel(adults)} · {childrenLabel(children)} · {roomsLabel(desiredRooms)}</span>
                <span className="aurelia-occupancy-caret">▼</span>
              </button>

              {occupancyOpen && (
                <div className="aurelia-occupancy-popover">
                  <div className="aurelia-occupancy-row">
                    <div className="aurelia-occupancy-label"><strong>Adults</strong><small>Ages 18 and above</small></div>
                    <div className="aurelia-counter">
                      <button type="button" onClick={() => stepCounter("adults", -1, 1, 20)}>−</button>
                      <span>{adults}</span>
                      <button type="button" onClick={() => stepCounter("adults", 1, 1, 20)}>+</button>
                    </div>
                  </div>
                  <div className="aurelia-occupancy-row">
                    <div className="aurelia-occupancy-label"><strong>Children</strong><small>Ages 0 – 17</small></div>
                    <div className="aurelia-counter">
                      <button type="button" onClick={() => stepCounter("children", -1, 0, 10)}>−</button>
                      <span>{children}</span>
                      <button type="button" onClick={() => stepCounter("children", 1, 0, 10)}>+</button>
                    </div>
                  </div>
                  <div className="aurelia-occupancy-row">
                    <div className="aurelia-occupancy-label"><strong>Rooms</strong><small>Number of rooms</small></div>
                    <div className="aurelia-counter">
                      <button type="button" onClick={() => stepCounter("rooms", -1, 1, 10)}>−</button>
                      <span>{desiredRooms}</span>
                      <button type="button" onClick={() => stepCounter("rooms", 1, 1, 10)}>+</button>
                    </div>
                  </div>
                  <button type="button" className="aurelia-occupancy-done" onClick={() => setOccupancyOpen(false)}>Done</button>
                </div>
              )}
            </div>

            <div className="aurelia-search-submit">
              <button type="submit" className="aurelia-primary-button" disabled={searching}>
                {searching ? "Searching..." : "Check availability"}
              </button>
            </div>
          </div>
          {searchError && <div className="aurelia-error" role="alert">{searchError}</div>}
        </form>
      </div>

      <div className="aurelia-booking-layout" hidden={step === 3}>
        <div>
          <div hidden={step !== 1}>
            <div className="aurelia-results-heading">
              <div>
                <h3>Choose the room that suits you</h3>
                <p>{formatDisplayDate(checkIn)} – {formatDisplayDate(checkOut)} ({nightsLabel(nights)}) · {adultsLabel(adults)}, {childrenLabel(children)}</p>
              </div>
            </div>

            <div className="aurelia-recommend-box" hidden={loading}>
              <div className="aurelia-recommend-info">
                <span>Best suggestion for your group</span>
                {recommendation.length > 0 ? (
                  <p>
                    Suggested {recommendation.map((p) => `${p.qty} × ${p.room.name}`).join(" + ")}{" "}
                    (total {formatMoney(recommendation.reduce((s, p) => s + p.qty * p.room.price * nights, 0))} for {nightsLabel(nights)}) for {guestsLabel(guests)}.
                  </p>
                ) : (
                  <p>Current availability cannot accommodate <strong>{guestsLabel(guests)}</strong> on these dates.</p>
                )}
              </div>
              {recommendation.length > 0 && (
                <button type="button" className="aurelia-outline-button" onClick={applyRecommendation}>
                  Choose this suggestion
                </button>
              )}
            </div>

            <div className="aurelia-room-list">
              {loading ? (
                <p className="aurelia-room-desc">Loading rooms…</p>
              ) : rooms.length === 0 ? (
                <p className="aurelia-room-desc">No rooms are available for these dates.</p>
              ) : (
                rooms.map((room) => (
                  <RoomCard
                    key={room.id}
                    room={room}
                    qty={selectedCounts[room.id] || 0}
                    nights={nights}
                    guests={guests}
                    onChange={(qty) => changeQty(room.id, qty)}
                    onDetails={() => openModal(room)}
                  />
                ))
              )}
            </div>
          </div>

          <div hidden={step !== 2}>
            <div className="aurelia-guest-card">
              <div className="aurelia-guest-header">
                <div>
                  <span className="aurelia-booking-eyebrow">STEP 2 / 3</span>
                  <h3>Enter your details</h3>
                  <p>Please enter accurate contact information to receive your booking confirmation code.</p>
                </div>
                <button type="button" className="aurelia-back-button" onClick={() => goToStep(1)}>
                  ← Change room selection
                </button>
              </div>

              <form onSubmit={handleGuestSubmit} noValidate>
                <div className="aurelia-guest-grid">
                  <div className="aurelia-field">
                    <label htmlFor="guest-name">Full name *</label>
                    <input type="text" id="guest-name" required placeholder="e.g. John Smith" value={guest.name} onChange={(e) => setGuest((g) => ({ ...g, name: e.target.value }))} />
                  </div>
                  <div className="aurelia-field">
                    <label htmlFor="guest-email">Email address *</label>
                    <input type="email" id="guest-email" required placeholder="example@email.com" value={guest.email} onChange={(e) => setGuest((g) => ({ ...g, email: e.target.value }))} />
                  </div>
                  <div className="aurelia-field">
                    <label htmlFor="guest-phone">Phone number *</label>
                    <input type="tel" id="guest-phone" required placeholder="e.g. +84 912 345 678" value={guest.phone} onChange={(e) => setGuest((g) => ({ ...g, phone: e.target.value }))} />
                  </div>
                  <div className="aurelia-field">
                    <label htmlFor="guest-arrival">Estimated arrival time</label>
                    <select id="guest-arrival" value={guest.arrival} onChange={(e) => setGuest((g) => ({ ...g, arrival: e.target.value }))}>
                      {ARRIVAL_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  </div>
                  <div className="aurelia-field aurelia-field-full">
                    <label htmlFor="guest-note">Special requests (optional)</label>
                    <textarea id="guest-note" rows="3" placeholder="e.g. high floor, non-smoking, baby crib..." value={guest.note} onChange={(e) => setGuest((g) => ({ ...g, note: e.target.value }))} />
                  </div>
                </div>

                {submitError && <div className="aurelia-error" role="alert">{submitError}</div>}

                <div className="aurelia-guest-actions">
                  <span className="aurelia-guest-policy">
                    No payment needed now. You can cancel free of charge up to 24 hours before check-in.
                  </span>
                  <button type="submit" className="aurelia-primary-button" disabled={submitting}>
                    {submitting ? "Confirming your booking..." : "Complete booking"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <aside className="aurelia-booking-summary">
          <h4>Your booking details</h4>

          <div className="aurelia-summary-dates">
            <div className="aurelia-summary-date-box">
              <span>Check-in</span>
              <strong>{formatDisplayDate(checkIn)}</strong>
              <small style={{ color: "var(--aurelia-muted)", fontSize: "11px" }}>From 14:00</small>
            </div>
            <div className="aurelia-summary-date-box">
              <span>Check-out</span>
              <strong>{formatDisplayDate(checkOut)}</strong>
              <small style={{ color: "var(--aurelia-muted)", fontSize: "11px" }}>Before 12:00</small>
            </div>
          </div>

          <div className="aurelia-summary-row">
            <span>Total stay</span>
            <strong>{nightsLabel(nights)}</strong>
          </div>
          <div className="aurelia-summary-row">
            <span>Guests</span>
            <strong>{children > 0 ? `${adultsLabel(adults)}, ${childrenLabel(children)}` : adultsLabel(adults)}</strong>
          </div>
          <div className="aurelia-summary-row">
            <span>Rooms selected</span>
            <strong>{roomsLabel(totalRooms)}</strong>
          </div>

          <hr className="aurelia-summary-divider" />

          <div className="aurelia-summary-selected">
            <div className="aurelia-summary-selected-header">
              <span>Selected rooms</span>
              <button type="button" className="aurelia-text-link" hidden={step !== 2} onClick={() => goToStep(1)}>Change</button>
            </div>
            <ul className="aurelia-summary-room-items">
              {selectedRooms.length === 0 ? (
                <li className="is-empty">Please select at least 1 room from the list on the left.</li>
              ) : (
                selectedRooms.map((r) => (
                  <li key={r.id}>
                    <span>{r.qty} × {r.name}</span>
                    <strong>{formatMoney(r.qty * r.price * nights)}</strong>
                  </li>
                ))
              )}
            </ul>
          </div>

          <div className="aurelia-summary-total">
            <span>Total</span>
            <strong>{formatMoney(totalAmount)}</strong>
          </div>

          <p className="aurelia-summary-note">
            Includes VAT and service charges. Pay directly at the hotel upon check-in.
          </p>

          {totalRooms > 0 && totalCapacity < guests && (
            <div className="aurelia-capacity-warning">
              The selected rooms fit {guestsLabel(totalCapacity)}, {guestsLabel(guests - totalCapacity)} short of your group. Please add more rooms.
            </div>
          )}

          <button type="button" className="aurelia-primary-button" disabled={continueDisabled} hidden={step === 2} onClick={() => goToStep(2)}>
            Continue
          </button>
        </aside>
      </div>

      <div hidden={step !== 3}>
        <div className="aurelia-confirm-card">
          <span className="aurelia-confirm-badge">✓ BOOKING SUCCESSFUL</span>
          <h3>Thank you for choosing Aurelia Hotel!</h3>
          <p className="aurelia-confirm-subtitle">
            Your booking request has been recorded. Detailed confirmation has been sent to your email.
          </p>

          <div className="aurelia-confirm-code-box">
            <span>Your booking confirmation code</span>
            <strong>{confirmation?.code || "AUR-000000"}</strong>
          </div>

          <div className="aurelia-confirm-grid">
            <div className="aurelia-confirm-block">
              <h5>Guest information</h5>
              <p><span>Full name:</span> <strong>{confirmation?.fullName || "—"}</strong></p>
              <p><span>Contact:</span> <strong>{confirmation ? `${confirmation.email} · ${confirmation.phone}` : "—"}</strong></p>
              <p><span>Estimated arrival:</span> <strong>{confirmation?.arrival || "—"}</strong></p>
            </div>
            <div className="aurelia-confirm-block">
              <h5>Stay information</h5>
              <p><span>Dates:</span> <strong>{formatDisplayDate(checkIn)} – {formatDisplayDate(checkOut)} ({nightsLabel(nights)})</strong></p>
              <p><span>Room type:</span> <strong>{confirmation ? confirmation.rooms.map((r) => `${r.qty} × ${r.name}`).join(", ") : "—"}</strong></p>
              <p><span>Total payment:</span> <strong>{formatMoney(confirmation?.total ?? totalAmount)}</strong></p>
            </div>
          </div>

          <div className="aurelia-confirm-footer">
            <span style={{ fontSize: "13px", color: "var(--aurelia-muted)" }}>
              Need to change your plans? Contact our 24/7 front desk: <strong>0203448556</strong>
            </span>
            <button type="button" className="aurelia-outline-button" onClick={resetBooking}>Book another room</button>
          </div>
        </div>
      </div>

      {modalRoom && (
        <RoomModal
          room={modalRoom}
          qty={selectedCounts[modalRoom.id] || 0}
          onClose={() => setModalRoom(null)}
          onAdd={addFromModal}
        />
      )}
    </div>
  );
}
