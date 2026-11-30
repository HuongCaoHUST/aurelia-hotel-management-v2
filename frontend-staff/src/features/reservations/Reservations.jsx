import { useEffect, useMemo, useState } from 'react';
import { guestApi, reservationApi, roomTypeApi } from '../../app/api.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { Icon } from '../stage/Icon.jsx';

const statusLabels = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked in',
  CHECKED_OUT: 'Checked out',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No show',
};

const lifecycleSteps = ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'];

const roomStatusLabels = {
  AVAILABLE: 'Available',
  OCCUPIED: 'Occupied',
  RESERVED: 'Reserved',
  CLEANING: 'Cleaning',
  MAINTENANCE: 'Maintenance',
  OUT_OF_SERVICE: 'Out of service',
};

function isTerminalStatus(status) {
  return status === 'CANCELLED' || status === 'NO_SHOW';
}

function statusStepIndex(status) {
  if (isTerminalStatus(status)) {
    return status === 'NO_SHOW' ? 1 : 0;
  }
  return lifecycleSteps.indexOf(status);
}

function statusClass(status) {
  return String(status || '').toLowerCase().replace(/_/g, '-');
}

function formatCurrency(value) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value || 0);
}

function toDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(value, days) {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toDateInput(date);
}

function nightsBetween(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(`${checkIn}T00:00:00`);
  const end = new Date(`${checkOut}T00:00:00`);
  return Math.max(0, Math.round((end - start) / 86400000));
}

function formatStayDate(value) {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

function formatStayDateFull(value) {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getPendingActionConfig(action) {
  const { reservation } = action;
  const details = <>
    <strong>{reservation.reservationCode}</strong>
    <small>{reservation.guestName}</small>
  </>;

  if (action.type === 'confirm') {
    return {
      title: 'Confirm reservation?',
      description: `Reservation ${reservation.reservationCode} for ${reservation.guestName} will move to Confirmed.`,
      details,
      confirmLabel: 'Confirm reservation',
      tone: 'primary',
      icon: 'check',
    };
  }

  if (action.type === 'checkout') {
    return {
      title: 'Check out guest?',
      description: `Rooms assigned to ${reservation.guestName} will be marked for cleaning after check-out.`,
      details,
      confirmLabel: 'Check out guest',
      tone: 'primary',
      icon: 'logout',
    };
  }

  return {
    title: 'Cancel reservation?',
    description: 'This will cancel the reservation and release any assigned rooms. This action cannot be undone.',
    details,
    confirmLabel: 'Cancel reservation',
    cancelLabel: 'Keep reservation',
    tone: 'danger',
    icon: 'alert',
  };
}

export function Reservations({ onNotice, canManage = false }) {
  const [reservations, setReservations] = useState([]);
  const [guests, setGuests] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [form, setForm] = useState(null);
  const [detail, setDetail] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [checkInTarget, setCheckInTarget] = useState(null);
  const [checkInSaving, setCheckInSaving] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [reservationData, guestData, roomTypeData] = await Promise.all([
        reservationApi.list(),
        guestApi.list(),
        roomTypeApi.list(),
      ]);
      setReservations(reservationData || []);
      setGuests(guestData || []);
      setRoomTypes((roomTypeData || []).filter((roomType) => roomType.status === 'ACTIVE'));
    } catch (error) {
      onNotice?.(error.message || 'Could not load reservations.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!form && !detail) return undefined;
    function handleKeyDown(event) {
      if (event.key !== 'Escape' || saving || actionId || checkInTarget || pendingAction) return;
      if (detail) setDetail(null);
      else setForm(null);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [form, detail, saving, actionId, checkInTarget, pendingAction]);

  const filteredReservations = useMemo(() => {
    const query = search.trim().toLowerCase();
    return reservations.filter((reservation) => {
      const matchesStatus = statusFilter === 'ALL' || reservation.status === statusFilter;
      if (!matchesStatus) return false;
      if (!query) return true;
      return [
        reservation.reservationCode,
        reservation.guestName,
        reservation.guestEmail,
        reservation.guestPhone,
      ].some((value) => value && String(value).toLowerCase().includes(query));
    });
  }, [reservations, search, statusFilter]);

  function replaceReservation(updated) {
    setReservations((current) => current.map((item) => item.id === updated.id ? updated : item));
    setDetail((current) => current?.id === updated.id ? updated : current);
  }

  async function runAction(reservation, action, successMessage) {
    setActionId(reservation.id);
    try {
      const updated = await action(reservation.id);
      replaceReservation(updated);
      onNotice?.(successMessage);
    } catch (error) {
      onNotice?.(error.message || 'Could not update reservation.', 'error');
    } finally {
      setActionId(null);
    }
  }

  function requestConfirm(reservation) {
    setPendingAction({ type: 'confirm', reservation });
  }

  function requestCancel(reservation) {
    setPendingAction({ type: 'cancel', reservation });
  }

  function requestCheckOut(reservation) {
    setPendingAction({ type: 'checkout', reservation });
  }

  function runPendingAction() {
    if (!pendingAction) return;
    const { type, reservation } = pendingAction;
    setPendingAction(null);
    if (type === 'confirm') runAction(reservation, reservationApi.confirm, 'Reservation confirmed.');
    else if (type === 'checkout') runAction(reservation, reservationApi.checkOut, 'Guest checked out.');
    else runAction(reservation, reservationApi.cancel, 'Reservation cancelled.');
  }

  async function submitCheckIn(payload) {
    setCheckInSaving(true);
    try {
      const updated = await reservationApi.checkIn(checkInTarget.id, payload);
      replaceReservation(updated);
      setCheckInTarget(null);
      onNotice?.('Guest checked in.');
    } catch (error) {
      onNotice?.(error.message || 'Could not check in guest.', 'error');
    } finally {
      setCheckInSaving(false);
    }
  }

  async function saveReservation(payload) {
    setSaving(true);
    try {
      const saved = form?.id
        ? await reservationApi.update(form.id, payload)
        : await reservationApi.create(payload);
      setReservations((current) => (form?.id
        ? current.map((item) => item.id === saved.id ? saved : item)
        : [saved, ...current]));
      setForm(null);
      onNotice?.(form?.id ? 'Reservation updated.' : 'Reservation created.');
    } catch (error) {
      onNotice?.(error.message || 'Could not save reservation.', 'error');
    } finally {
      setSaving(false);
    }
  }

  function editReservation(reservation) {
    setDetail(null);
    setForm(reservation);
  }

  const pendingConfig = pendingAction ? getPendingActionConfig(pendingAction) : null;

  return <>
    <div className="page-heading reservations-heading">
      <div>
        <p className="eyebrow">Front desk</p>
        <h1>Reservations</h1>
        <p>Manage bookings, room availability, check-in and check-out.</p>
      </div>
      {canManage && <button className="primary-button" type="button" onClick={() => setForm({})}>
        <Icon name="plus" size={16} /> New reservation
      </button>}
    </div>

    <section className="panel data-panel reservations-panel">
      <div className="accounts-toolbar">
        <label className="search-box">
          <Icon name="search" size={16} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by code, guest, email or phone" aria-label="Search reservations" />
        </label>
        <div className="toolbar-actions">
          <select className="filter-button" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
            <option value="ALL">All status</option>
            {Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </div>
      </div>

      {loading ? <p className="data-state">Loading reservations…</p> : filteredReservations.length ? <div className="account-table data-table">
        <div className="data-row data-head reservation-row"><span>Code</span><span>Guest</span><span>Stay</span><span>Status</span><span>Total</span><span>Actions</span></div>
        {filteredReservations.map((reservation) => <div
          className="data-row reservation-row clickable-row"
          key={reservation.id}
          role="button"
          tabIndex="0"
          aria-label={`View reservation ${reservation.reservationCode}`}
          onClick={() => setDetail(reservation)}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              setDetail(reservation);
            }
          }}
        >
          <span className="data-stack"><strong>{reservation.reservationCode}</strong><small>{reservation.rooms?.length || 0} room(s)</small></span>
          <span className="guest-cell"><span className="avatar avatar-gold">{initials(reservation.guestName)}</span><span><strong>{reservation.guestName}</strong><small>{reservation.guestEmail || reservation.guestPhone || 'No contact'}</small></span></span>
          <span className="stay-cell">
            <StayRange checkIn={reservation.checkInDate} checkOut={reservation.checkOutDate} />
            <span className="stay-meta">{nightsBetween(reservation.checkInDate, reservation.checkOutDate)} nights · {reservation.adultCount + reservation.childCount} guests</span>
          </span>
          <span className="status-cell">
            <span className={`pill ${statusClass(reservation.status)}`}>{statusLabels[reservation.status] || reservation.status}</span>
            <StatusProgress status={reservation.status} />
          </span>
          <span className="data-stack"><strong>{formatCurrency(reservation.totalAmount)}</strong><small>Total</small></span>
          <span className="row-actions reservation-actions" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
            <button className="row-action-button is-details" type="button" onClick={() => setDetail(reservation)}>
              <Icon name="eye" size={14} /> Details
            </button>
            {canManage && reservation.status === 'PENDING' && <button className="row-action-button is-confirm" type="button" disabled={actionId === reservation.id} onClick={() => requestConfirm(reservation)}>
              <Icon name="check" size={14} /> {actionId === reservation.id ? 'Saving…' : 'Confirm'}
            </button>}
            {canManage && reservation.status === 'CONFIRMED' && <button className="row-action-button is-checkin" type="button" onClick={() => setCheckInTarget(reservation)}>
              <Icon name="login" size={14} /> Check in
            </button>}
            {canManage && reservation.status === 'CHECKED_IN' && <button className="row-action-button is-checkout" type="button" disabled={actionId === reservation.id} onClick={() => requestCheckOut(reservation)}>
              <Icon name="logout" size={14} /> {actionId === reservation.id ? 'Saving…' : 'Check out'}
            </button>}
          </span>
        </div>)}
      </div> : <div className="empty-state"><span><Icon name="calendar" size={20} /></span><h3>No reservations found</h3><p>{search || statusFilter !== 'ALL' ? 'Try a different search or status filter.' : 'Create the first reservation to start the front desk workflow.'}</p></div>}
    </section>

    {form && <ReservationForm reservation={form.id ? form : null} guests={guests} roomTypes={roomTypes} saving={saving} onClose={() => !saving && setForm(null)} onSubmit={saveReservation} />}
    {detail && <ReservationDetail reservation={detail} busy={actionId === detail.id} canManage={canManage} onClose={() => !actionId && setDetail(null)} onEdit={() => editReservation(detail)} onConfirm={() => requestConfirm(detail)} onCheckIn={() => setCheckInTarget(detail)} onCheckOut={() => requestCheckOut(detail)} onCancel={() => requestCancel(detail)} />}
    {checkInTarget && <CheckInModal reservation={checkInTarget} saving={checkInSaving} onClose={() => !checkInSaving && setCheckInTarget(null)} onSubmit={submitCheckIn} />}
    {pendingConfig && <ConfirmDialog {...pendingConfig} onConfirm={runPendingAction} onClose={() => setPendingAction(null)} />}
  </>;
}

function initials(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'G';
}

function StayRange({ checkIn, checkOut }) {
  const nights = nightsBetween(checkIn, checkOut);
  return <span className="stay-range" title={`${formatStayDateFull(checkIn)} → ${formatStayDateFull(checkOut)}`}>
    <span className="stay-date"><small>In</small><strong>{formatStayDate(checkIn)}</strong></span>
    <span className="stay-track" aria-hidden="true"><i /><em>{nights} night{nights === 1 ? '' : 's'}</em><i /></span>
    <span className="stay-date"><small>Out</small><strong>{formatStayDate(checkOut)}</strong></span>
  </span>;
}

function StatusProgress({ status }) {
  const terminal = isTerminalStatus(status);
  const reachedIndex = statusStepIndex(status);
  return <span className={`status-progress ${terminal ? 'is-terminal' : ''}`} aria-hidden="true">
    {lifecycleSteps.map((step, index) => <i key={step} className={index <= reachedIndex ? 'is-reached' : ''} />)}
  </span>;
}

function StatusTimeline({ status }) {
  const terminal = isTerminalStatus(status);
  const currentIndex = statusStepIndex(status);
  return <>
    <div className={`status-timeline ${terminal ? 'is-terminal' : ''}`} aria-label={`Reservation status: ${statusLabels[status] || status}`}>
      {lifecycleSteps.map((step, index) => {
        const reached = index <= currentIndex;
        const current = !terminal && index === currentIndex;
        return <div className={`status-step ${reached ? 'is-reached' : ''} ${current ? 'is-current' : ''}`} key={step}>
          <span className="status-step-dot" aria-hidden="true">{reached ? '✓' : ''}</span>
          <span className="status-step-label">{statusLabels[step]}</span>
        </div>;
      })}
    </div>
    {terminal && <div className="status-terminal">
      <Icon name="alert" size={14} />
      <span><strong>{statusLabels[status]}</strong> · this reservation is no longer active</span>
    </div>}
  </>;
}

function CheckInModal({ reservation, saving, onClose, onSubmit }) {
  const [options, setOptions] = useState([]);
  const [selected, setSelected] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadOptions() {
    setLoading(true);
    setError('');
    try {
      const data = await reservationApi.checkInOptions(reservation.id);
      const nextSelected = {};
      const usedRoomIds = new Set();
      (data || []).forEach((group) => {
        const candidates = group.rooms.filter((room) => room.selectable && !usedRoomIds.has(room.id));
        const assigned = candidates.find((room) => room.id === group.assignedRoomId);
        const available = candidates.find((room) => room.status === 'AVAILABLE');
        const pick = assigned || available || candidates[0];
        if (pick) {
          nextSelected[group.reservationRoomId] = pick.id;
          usedRoomIds.add(pick.id);
        }
      });
      setOptions(data || []);
      setSelected(nextSelected);
    } catch (requestError) {
      setError(requestError.message || 'Could not load room options.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOptions();
  }, [reservation.id]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !saving) onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  const allSelected = options.length > 0 && options.every((group) => selected[group.reservationRoomId]);

  function submit(event) {
    event.preventDefault();
    onSubmit({
      rooms: options
        .map((group) => ({
          reservationRoomId: group.reservationRoomId,
          roomId: selected[group.reservationRoomId],
        }))
        .filter((assignment) => assignment.roomId),
    });
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !saving && onClose()}>
    <div className="account-modal wide-modal" role="dialog" aria-modal="true" aria-labelledby="checkin-modal-title">
      <div className="modal-heading">
        <div><p className="eyebrow">Front desk</p><h2 id="checkin-modal-title">Check in guest</h2><p>{reservation.reservationCode} · {reservation.guestName}</p></div>
        <button className="close-button" type="button" onClick={onClose} disabled={saving} aria-label="Close"><Icon name="close" /></button>
      </div>

      {loading ? <p className="data-state">Loading room options…</p> : error ? <div className="data-state">
        <p>{error}</p>
        <button className="secondary-button" type="button" onClick={loadOptions}>Try again</button>
      </div> : !options.length ? <div className="data-state"><p>This reservation has no rooms to check in.</p><button className="secondary-button" type="button" onClick={onClose}>Close</button></div> : <form className="account-form" onSubmit={submit}>
        <div className="checkin-room-list">
          {options.map((group, index) => {
            const selectedRoom = group.rooms.find((room) => room.id === selected[group.reservationRoomId]);
            const selectedElsewhere = new Set(Object.entries(selected)
              .filter(([reservationRoomId]) => Number(reservationRoomId) !== Number(group.reservationRoomId))
              .map(([, roomId]) => roomId));
            const anySelectable = group.rooms.some((room) => room.selectable && !selectedElsewhere.has(room.id));
            return <div className="checkin-room-group" key={group.reservationRoomId}>
              <div className="checkin-room-head">
                <div><strong>{group.roomTypeName}</strong><small>Room {index + 1} · {group.rooms.length} room(s) in inventory</small></div>
                <span className={`room-status room-status-${(selectedRoom?.status || 'unavailable').toLowerCase()}`}>{selectedRoom ? roomStatusLabels[selectedRoom.status] : 'No room'}</span>
              </div>
              <select
                value={selected[group.reservationRoomId] || ''}
                onChange={(event) => setSelected({ ...selected, [group.reservationRoomId]: Number(event.target.value) })}
                disabled={saving || !group.rooms.length}
              >
                <option value="" disabled>Select a room</option>
                {group.rooms.map((room) => <option value={room.id} key={room.id} disabled={!room.selectable || selectedElsewhere.has(room.id)}>
                  {room.roomNumber} · Floor {room.floor} · {roomStatusLabels[room.status]}{room.selectable ? '' : ' (unavailable)'}{selectedElsewhere.has(room.id) ? ' (selected above)' : ''}
                </option>)}
              </select>
              {!group.rooms.length && <p className="checkin-warning"><Icon name="alert" size={14} /> No rooms are configured for this room type.</p>}
              {group.rooms.length > 0 && !anySelectable && <p className="checkin-warning"><Icon name="alert" size={14} /> No room of this type is currently available for this reservation room. Update room status or add more rooms.</p>}
              {selectedRoom?.status === 'CLEANING' && <p className="checkin-warning"><Icon name="alert" size={14} /> This room is still CLEANING. Please confirm housekeeping has finished before checking in.</p>}
            </div>;
          })}
        </div>
        <div className="form-actions">
          <button className="secondary-button" type="button" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="primary-button is-checkin" type="submit" disabled={saving || !allSelected}>
            <Icon name="login" size={16} /> {saving ? 'Checking in…' : 'Check in guest'}
          </button>
        </div>
      </form>}
    </div>
  </div>;
}

function ReservationForm({ reservation, guests, roomTypes, saving, onClose, onSubmit }) {
  const today = toDateInput(new Date());
  const [guestId, setGuestId] = useState(reservation?.guestId || guests[0]?.id || '');
  const [checkInDate, setCheckInDate] = useState(reservation?.checkInDate || today);
  const [checkOutDate, setCheckOutDate] = useState(reservation?.checkOutDate || addDays(today, 1));
  const [adultCount, setAdultCount] = useState(reservation?.adultCount || 2);
  const [childCount, setChildCount] = useState(reservation?.childCount || 0);
  const [roomTypeId, setRoomTypeId] = useState(reservation?.rooms?.[0]?.roomTypeId || roomTypes[0]?.id || '');
  const [roomCount, setRoomCount] = useState(reservation?.rooms?.length || 1);
  const [specialRequests, setSpecialRequests] = useState(reservation?.specialRequests || '');
  const [availability, setAvailability] = useState([]);

  useEffect(() => {
    if (!checkInDate || !checkOutDate || nightsBetween(checkInDate, checkOutDate) < 1) {
      setAvailability([]);
      return undefined;
    }
    let active = true;
    reservationApi.availability({ checkIn: checkInDate, checkOut: checkOutDate })
      .then((data) => { if (active) setAvailability(data || []); })
      .catch(() => { if (active) setAvailability([]); });
    return () => { active = false; };
  }, [checkInDate, checkOutDate]);

  const selectedAvailability = availability.find((item) => Number(item.roomTypeId) === Number(roomTypeId));
  const nights = nightsBetween(checkInDate, checkOutDate);

  function submit(event) {
    event.preventDefault();
    if (!guestId || !roomTypeId) return;
    onSubmit({
      guestId: Number(guestId),
      checkInDate,
      checkOutDate,
      adultCount: Number(adultCount),
      childCount: Number(childCount),
      specialRequests,
      rooms: Array.from({ length: Math.max(1, Number(roomCount)) }, () => ({ roomTypeId: Number(roomTypeId) })),
    });
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="account-modal wide-modal" role="dialog" aria-modal="true" aria-labelledby="reservation-modal-title">
      <div className="modal-heading">
        <div><p className="eyebrow">Front desk</p><h2 id="reservation-modal-title">{reservation ? 'Edit reservation' : 'New reservation'}</h2><p>Choose the guest, stay dates and room type. Availability is checked before saving.</p></div>
        <button className="close-button" type="button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
      </div>

      {!guests.length || !roomTypes.length ? <div className="data-state">
        <p>{!guests.length ? 'Create a guest profile first.' : 'Create an active room type and rooms first.'}</p>
        <button className="secondary-button" type="button" onClick={onClose}>Close</button>
      </div> : <form className="account-form" onSubmit={submit}>
        <label>Guest<select value={guestId} onChange={(event) => setGuestId(event.target.value)} required>
          {guests.map((guest) => <option value={guest.id} key={guest.id}>{guest.fullName}{guest.email ? ` · ${guest.email}` : ''}</option>)}
        </select></label>
        <div className="form-row">
          <label>Check-in<input type="date" value={checkInDate} onChange={(event) => setCheckInDate(event.target.value)} required /></label>
          <label>Check-out<input type="date" value={checkOutDate} min={addDays(checkInDate || today, 1)} onChange={(event) => setCheckOutDate(event.target.value)} required /></label>
        </div>
        <div className="form-row">
          <label>Adults<input type="number" min="1" step="1" value={adultCount} onChange={(event) => setAdultCount(event.target.value)} required /></label>
          <label>Children<input type="number" min="0" step="1" value={childCount} onChange={(event) => setChildCount(event.target.value)} required /></label>
        </div>
        <div className="form-row">
          <label>Room type<select value={roomTypeId} onChange={(event) => setRoomTypeId(event.target.value)} required>
            {roomTypes.map((roomType) => <option value={roomType.id} key={roomType.id}>{roomType.name} · {formatCurrency(roomType.basePrice)}</option>)}
          </select></label>
          <label>Rooms<input type="number" min="1" step="1" value={roomCount} onChange={(event) => setRoomCount(event.target.value)} required /></label>
        </div>
        <div className="availability-hint">
          <span>{nights > 0 ? `${nights} night(s)` : 'Select valid dates'}</span>
          {selectedAvailability && <span className={selectedAvailability.availableRooms < Number(roomCount) ? 'is-warning' : ''}>
            {selectedAvailability.availableRooms} room(s) available
          </span>}
        </div>
        <label>Special requests<textarea value={specialRequests} onChange={(event) => setSpecialRequests(event.target.value)} maxLength="1000" placeholder="Late arrival, extra bed, room preferences" /></label>
        <div className="form-actions">
          <button className="secondary-button" type="button" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : reservation ? 'Save changes' : 'Create reservation'}</button>
        </div>
      </form>}
    </div>
  </div>;
}

function ReservationDetail({ reservation, busy, canManage, onClose, onEdit, onConfirm, onCheckIn, onCheckOut, onCancel }) {
  const nights = nightsBetween(reservation.checkInDate, reservation.checkOutDate);
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="account-modal wide-modal" role="dialog" aria-modal="true" aria-labelledby="reservation-detail-title">
      <div className="modal-heading">
        <div><p className="eyebrow">Reservation</p><h2 id="reservation-detail-title">{reservation.reservationCode}</h2><p>{reservation.guestName} · booked {new Date(reservation.bookedAt).toLocaleString()}</p></div>
        <button className="close-button" type="button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
      </div>

      <div className="reservation-detail-head">
        <span className={`pill ${statusClass(reservation.status)}`}>{statusLabels[reservation.status] || reservation.status}</span>
        <strong>{formatCurrency(reservation.totalAmount)}</strong>
      </div>

      <StatusTimeline status={reservation.status} />

      <div className="account-details-grid reservation-details-grid">
        <div className="account-detail"><span>Guest</span><strong>{reservation.guestName}</strong></div>
        <div className="account-detail"><span>Contact</span><strong>{reservation.guestEmail || reservation.guestPhone || '—'}</strong></div>
        <div className="account-detail"><span>Stay</span><strong>{formatStayDateFull(reservation.checkInDate)} → {formatStayDateFull(reservation.checkOutDate)}</strong></div>
        <div className="account-detail"><span>Guests & rooms</span><strong>{reservation.adultCount} adults · {reservation.childCount} children · {reservation.rooms?.length || 0} room(s)</strong></div>
      </div>

      <div className="reservation-room-list">
        <div className="reservation-room-head"><span>Room type</span><span>Room</span><span>Nights</span><span>Rate</span><span>Subtotal</span></div>
        {(reservation.rooms || []).map((room) => <div className="reservation-room-row" key={room.id}>
          <span><strong>{room.roomTypeName}</strong><small>{nights} night stay</small></span>
          <span>{room.roomNumber || 'Unassigned'}</span>
          <span>{room.numberOfNights}</span>
          <span>{formatCurrency(room.nightlyRate)}</span>
          <span>{formatCurrency(room.subtotal)}</span>
        </div>)}
      </div>

      {reservation.specialRequests && <div className="reservation-note"><span>Special requests</span><p>{reservation.specialRequests}</p></div>}

      <div className="reservation-detail-actions">
        <div className="reservation-detail-actions-left">
          {canManage && (reservation.status === 'PENDING' || reservation.status === 'CONFIRMED') && <button className="secondary-button" type="button" onClick={onEdit} disabled={busy}>
            <Icon name="edit" size={15} /> Edit
          </button>}
          {canManage && (reservation.status === 'PENDING' || reservation.status === 'CONFIRMED') && <button className="danger-button" type="button" onClick={onCancel} disabled={busy}>
            Cancel reservation
          </button>}
        </div>
        <div className="reservation-detail-actions-right">
          {canManage && reservation.status === 'PENDING' && <button className="primary-button is-confirm" type="button" onClick={onConfirm} disabled={busy}>
            <Icon name="check" size={16} /> {busy ? 'Confirming…' : 'Confirm reservation'}
          </button>}
          {canManage && reservation.status === 'CONFIRMED' && <button className="primary-button is-checkin" type="button" onClick={onCheckIn} disabled={busy}>
            <Icon name="login" size={16} /> {busy ? 'Checking in…' : 'Check in guest'}
          </button>}
          {canManage && reservation.status === 'CHECKED_IN' && <button className="primary-button is-checkout" type="button" onClick={onCheckOut} disabled={busy}>
            <Icon name="logout" size={16} /> {busy ? 'Checking out…' : 'Check out guest'}
          </button>}
          <button className="secondary-button" type="button" onClick={onClose} disabled={busy}>Close</button>
        </div>
      </div>
    </div>
  </div>;
}
