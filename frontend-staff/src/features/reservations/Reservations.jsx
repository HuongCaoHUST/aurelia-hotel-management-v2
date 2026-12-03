import { useEffect, useMemo, useState } from 'react';
import { guestApi, paymentApi, reservationApi, roomApi, roomTypeApi } from '../../app/api.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import brandLogo from '../../logo/main2.png';
import { PaymentModal } from '../payments/PaymentModal.jsx';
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

const paymentMethodLabels = {
  CASH: 'Cash',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank transfer',
  ONLINE: 'Online',
};

const paymentStatusLabels = {
  PENDING: 'Pending',
  PAID: 'Paid',
  REFUNDED: 'Refunded',
  FAILED: 'Failed',
};

const HOTEL_INFO = {
  name: 'Aurelia Hotel',
  address: 'Ha Long Bay, Quang Ninh, Vietnam',
  phone: '+84 203 000 0000',
  email: 'reservations@aureliahotel.com',
};

const INVOICE_PRINT_STYLES = `
  * { box-sizing: border-box; }
  body { margin: 0; color: #252321; background: #fff; font-family: Arial, 'DM Sans', sans-serif; }
  .invoice-sheet { padding: 0; background: #fff; }
  .invoice-header { display: flex; justify-content: space-between; gap: 24px; padding-bottom: 20px; border-bottom: 2px solid #252321; }
  .invoice-brand { display: flex; align-items: center; gap: 14px; }
  .invoice-brand img { width: 150px; max-height: 60px; object-fit: contain; }
  .invoice-brand strong { display: block; font-family: Georgia, serif; font-size: 22px; letter-spacing: .08em; }
  .invoice-brand span, .invoice-brand small { display: block; margin-top: 3px; color: #666; font-size: 11px; }
  .invoice-heading { text-align: right; }
  .invoice-heading p { margin: 0 0 4px; color: #CC9A84; font-size: 12px; font-weight: 600; letter-spacing: .18em; }
  .invoice-heading strong { display: block; font-family: Georgia, serif; font-size: 24px; font-weight: 400; }
  .invoice-heading span { display: block; margin-top: 4px; color: #777; font-size: 11px; }
  .invoice-meta { display: grid; grid-template-columns: 1.1fr 1.2fr .9fr; gap: 18px; padding: 20px 0; }
  .invoice-meta > div { display: grid; gap: 4px; }
  .invoice-meta span { color: #8a8178; font-size: 10px; letter-spacing: .06em; text-transform: uppercase; }
  .invoice-meta strong { color: #252321; font-size: 13px; }
  .invoice-meta small { color: #6f675f; font-size: 11px; }
  .invoice-table, .invoice-payments table { width: 100%; margin-bottom: 18px; border-collapse: collapse; }
  .invoice-table th, .invoice-table td, .invoice-payments th, .invoice-payments td { padding: 9px 10px; border-bottom: 1px solid #eee8e1; font-size: 12px; text-align: left; }
  .invoice-table th, .invoice-payments th { color: #8a8178; background: #faf8f4; font-size: 10px; letter-spacing: .06em; text-transform: uppercase; }
  .invoice-table th:last-child, .invoice-table td:last-child, .invoice-payments th:last-child, .invoice-payments td:last-child { text-align: right; }
  .invoice-payments h4 { margin: 0 0 8px; font-family: Georgia, serif; font-size: 17px; font-weight: 400; }
  .invoice-empty { margin: 0 0 18px; color: #777; font-size: 12px; }
  .invoice-totals { width: min(100%, 320px); margin-left: auto; border-top: 2px solid #252321; }
  .invoice-totals > div { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; border-bottom: 1px solid #eee8e1; font-size: 12px; }
  .invoice-totals span { color: #6f675f; }
  .invoice-totals strong { color: #252321; }
  .invoice-totals .is-due { padding-top: 10px; font-size: 14px; }
  .invoice-totals .is-due strong { color: #CC9A84; font-family: Georgia, serif; font-size: 20px; font-weight: 400; }
  .invoice-note { margin: 20px 0 26px; color: #6f675f; font-size: 12px; line-height: 1.6; }
  .invoice-signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 34px; }
  .invoice-signatures > div { display: grid; gap: 30px; }
  .invoice-signatures span { color: #6f675f; font-size: 11px; }
  .invoice-signatures i { display: block; height: 1px; border-bottom: 1px dashed #aaa; }
  .invoice-footer { margin-top: 30px; padding-top: 12px; border-top: 1px solid #eee8e1; color: #9a9188; font-size: 10px; text-align: center; }
  @page { margin: 12mm; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
`;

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

function PaymentBadge({ status, balance }) {
  if (!status) return <small>Total</small>;
  const labels = { PAID: 'Paid', PARTIAL: 'Partial', UNPAID: 'Unpaid' };
  return <span className={`payment-badge is-${status.toLowerCase()}`}>
    {labels[status] || status}
    {status === 'PARTIAL' && Number(balance) > 0 ? ` · ${formatCurrency(balance)} left` : ''}
  </span>;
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

function formatPaymentDate(value) {
  if (!value) return '—';
  return formatStayDateFull(String(value).slice(0, 10));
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

export function Reservations({ onNotice, canManage = false, canViewPayments = false, canManagePayments = false }) {
  const [reservations, setReservations] = useState([]);
  const [guests, setGuests] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('list');
  const [form, setForm] = useState(null);
  const [detail, setDetail] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [checkInTarget, setCheckInTarget] = useState(null);
  const [checkInSaving, setCheckInSaving] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [detailPayments, setDetailPayments] = useState([]);
  const [detailPaymentsLoading, setDetailPaymentsLoading] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState(null);
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [paymentConfirm, setPaymentConfirm] = useState(null);
  const [invoiceTarget, setInvoiceTarget] = useState(null);
  const [invoiceGuest, setInvoiceGuest] = useState(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [reservationData, guestData, roomTypeData, roomData] = await Promise.all([
        reservationApi.list(),
        guestApi.list(),
        roomTypeApi.list(),
        roomApi.list(),
      ]);
      setReservations(reservationData || []);
      setGuests(guestData || []);
      setRoomTypes((roomTypeData || []).filter((roomType) => roomType.status === 'ACTIVE'));
      setRooms(roomData || []);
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
      if (event.key !== 'Escape' || saving || actionId || checkInTarget || pendingAction
        || paymentTarget || paymentConfirm || invoiceTarget) return;
      if (detail) setDetail(null);
      else setForm(null);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [form, detail, saving, actionId, checkInTarget, pendingAction, paymentTarget, paymentConfirm, invoiceTarget]);

  useEffect(() => {
    if (!detail || !canViewPayments) {
      setDetailPayments([]);
      return undefined;
    }
    let active = true;
    setDetailPaymentsLoading(true);
    paymentApi.byReservation(detail.id)
      .then((data) => {
        if (active) setDetailPayments(data || []);
      })
      .catch((error) => {
        if (active) onNotice?.(error.message || 'Could not load payments.', 'error');
      })
      .finally(() => {
        if (active) setDetailPaymentsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [detail?.id, canViewPayments]);

  useEffect(() => {
    if (!invoiceTarget) {
      setInvoiceGuest(null);
      return undefined;
    }
    let active = true;
    guestApi.get(invoiceTarget.guestId)
      .then((guest) => {
        if (active) setInvoiceGuest(guest);
      })
      .catch(() => {
        if (active) setInvoiceGuest(null);
      });
    return () => {
      active = false;
    };
  }, [invoiceTarget?.id]);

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

  async function refreshReservationPayments(reservationId) {
    const [updatedReservation, payments] = await Promise.all([
      reservationApi.get(reservationId),
      paymentApi.byReservation(reservationId),
    ]);
    replaceReservation(updatedReservation);
    setDetailPayments(payments || []);
  }

  async function savePayment(payload) {
    if (!paymentTarget) return;
    setPaymentSaving(true);
    try {
      await paymentApi.create(payload);
      await refreshReservationPayments(paymentTarget.id);
      setPaymentTarget(null);
      onNotice?.('Payment recorded.');
    } catch (error) {
      onNotice?.(error.message || 'Could not record payment.', 'error');
    } finally {
      setPaymentSaving(false);
    }
  }

  async function runPaymentAction() {
    if (!paymentConfirm || !detail) return;
    const { type, payment } = paymentConfirm;
    setPaymentConfirm(null);
    try {
      if (type === 'refund') {
        await paymentApi.refund(payment.id);
      } else {
        await paymentApi.markPaid(payment.id);
      }
      await refreshReservationPayments(detail.id);
      onNotice?.(type === 'refund' ? 'Payment refunded.' : 'Payment marked as paid.');
    } catch (error) {
      onNotice?.(error.message || 'Could not update payment.', 'error');
    }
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
          <div className="view-switch" role="group" aria-label="Reservation view">
            <button className={viewMode === 'list' ? 'is-active' : ''} type="button" onClick={() => setViewMode('list')}><Icon name="list" size={15} /> List</button>
            <button className={viewMode === 'timeline' ? 'is-active' : ''} type="button" onClick={() => setViewMode('timeline')}><Icon name="calendar" size={15} /> By room</button>
          </div>
          <select className="filter-button" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
            <option value="ALL">All status</option>
            {Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </div>
      </div>

      {loading ? <p className="data-state">Loading reservations…</p> : viewMode === 'timeline' ? <ReservationTimeline reservations={filteredReservations} rooms={rooms} onOpen={setDetail} /> : filteredReservations.length ? <div className="account-table data-table">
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
            <span className={`pill reservation-status-pill ${statusClass(reservation.status)}`}>{statusLabels[reservation.status] || reservation.status}</span>
            <StatusProgress status={reservation.status} />
          </span>
          <span className="data-stack"><strong>{formatCurrency(reservation.totalAmount)}</strong><PaymentBadge status={reservation.paymentStatus} balance={reservation.balance} /></span>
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
    {detail && <ReservationDetail
      reservation={detail}
      busy={actionId === detail.id}
      canManage={canManage}
      canViewPayments={canViewPayments}
      canManagePayments={canManagePayments}
      payments={detailPayments}
      paymentsLoading={detailPaymentsLoading}
      onClose={() => !actionId && setDetail(null)}
      onEdit={() => editReservation(detail)}
      onConfirm={() => requestConfirm(detail)}
      onCheckIn={() => setCheckInTarget(detail)}
      onCheckOut={() => requestCheckOut(detail)}
      onCancel={() => requestCancel(detail)}
      onRecordPayment={() => setPaymentTarget(detail)}
      onViewInvoice={() => setInvoiceTarget(detail)}
      onMarkPaid={(payment) => setPaymentConfirm({ type: 'markPaid', payment })}
      onRefund={(payment) => setPaymentConfirm({ type: 'refund', payment })}
    />}
    {checkInTarget && <CheckInModal reservation={checkInTarget} saving={checkInSaving} onClose={() => !checkInSaving && setCheckInTarget(null)} onSubmit={submitCheckIn} />}
    {paymentTarget && <PaymentModal lockedReservation={paymentTarget} payments={detailPayments} saving={paymentSaving} onClose={() => !paymentSaving && setPaymentTarget(null)} onSubmit={savePayment} />}
    {paymentConfirm && <ConfirmDialog
      title={paymentConfirm.type === 'refund' ? 'Refund payment?' : 'Mark payment as paid?'}
      description={paymentConfirm.type === 'refund'
        ? 'This will mark the selected payment as refunded. The reservation balance will be recalculated.'
        : 'This will mark the pending payment as paid and update the reservation balance.'}
      details={<><strong>{paymentConfirm.payment.reservationCode}</strong><small>{formatCurrency(paymentConfirm.payment.amount)} · {paymentMethodLabels[paymentConfirm.payment.method] || paymentConfirm.payment.method}</small></>}
      confirmLabel={paymentConfirm.type === 'refund' ? 'Refund payment' : 'Mark as paid'}
      cancelLabel="Cancel"
      tone={paymentConfirm.type === 'refund' ? 'danger' : 'primary'}
      icon={paymentConfirm.type === 'refund' ? 'arrow' : 'check'}
      onConfirm={runPaymentAction}
      onClose={() => setPaymentConfirm(null)}
    />}
    {invoiceTarget && <InvoiceModal reservation={invoiceTarget} payments={detailPayments} guest={invoiceGuest} onClose={() => setInvoiceTarget(null)} />}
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
  return <span className={`status-progress ${terminal ? 'is-terminal' : ''} is-${statusClass(status)}`} aria-hidden="true">
    {lifecycleSteps.map((step, index) => <i key={step} className={index <= reachedIndex ? 'is-reached' : ''} />)}
  </span>;
}

function StatusTimeline({ status }) {
  const terminal = isTerminalStatus(status);
  const currentIndex = statusStepIndex(status);
  return <>
    <div className={`status-timeline is-${statusClass(status)} ${terminal ? 'is-terminal' : ''}`} aria-label={`Reservation status: ${statusLabels[status] || status}`}>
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

function stackLanes(entries) {
  const lanes = [];
  [...entries]
    .sort((first, second) => first.checkIn.localeCompare(second.checkIn))
    .forEach((entry) => {
      let lane = lanes.find((laneEntries) => laneEntries.every((existing) => (
        existing.checkOut <= entry.checkIn || entry.checkOut <= existing.checkIn
      )));
      if (!lane) {
        lane = [];
        lanes.push(lane);
      }
      lane.push(entry);
    });
  return lanes;
}

function GanttBar({ entry, rangeStart, rangeEnd, rangeDays, onOpen }) {
  const visibleStart = entry.checkIn < rangeStart ? rangeStart : entry.checkIn;
  const visibleEnd = entry.checkOut > rangeEnd ? rangeEnd : entry.checkOut;
  const left = Math.max(0, (nightsBetween(rangeStart, visibleStart) / rangeDays) * 100);
  const width = Math.max(1.5, (nightsBetween(visibleStart, visibleEnd) / rangeDays) * 100);
  const status = entry.reservation.status;

  return <button
    className={`gantt-bar is-${statusClass(status)}`}
    type="button"
    style={{ left: `${left}%`, width: `${width}%` }}
    title={`${entry.reservation.reservationCode} · ${entry.reservation.guestName}\n${entry.checkIn} → ${entry.checkOut}`}
    onClick={(event) => {
      event.stopPropagation();
      onOpen(entry.reservation);
    }}
  >
    <strong>{entry.reservation.guestName}</strong>
    <small>{entry.reservation.reservationCode}</small>
  </button>;
}

function GanttRow({ label, sublabel, entries, empty = false, rangeStart, rangeEnd, rangeDays, onOpen }) {
  return <div className={`gantt-row ${empty ? 'is-empty' : ''}`}>
    <div className="gantt-label"><strong>{label}</strong><small>{sublabel}</small></div>
    <div className="gantt-track" style={{ '--days': rangeDays }}>
      {entries.map((entry, index) => <GanttBar
        key={`${entry.reservation.id}-${entry.roomId || entry.roomTypeId}-${index}`}
        entry={entry}
        rangeStart={rangeStart}
        rangeEnd={rangeEnd}
        rangeDays={rangeDays}
        onOpen={onOpen}
      />)}
    </div>
  </div>;
}

function ReservationTimeline({ reservations, rooms, onOpen }) {
  const today = toDateInput(new Date());
  const [rangeStart, setRangeStart] = useState(today);
  const [rangeDays, setRangeDays] = useState(14);
  const [showEmptyRooms, setShowEmptyRooms] = useState(false);

  const rangeEnd = addDays(rangeStart, rangeDays);
  const days = Array.from({ length: rangeDays }, (_, index) => addDays(rangeStart, index));

  const visibleReservations = useMemo(() => reservations.filter((reservation) => {
    if (reservation.status === 'CANCELLED' || reservation.status === 'NO_SHOW') return false;
    return reservation.checkInDate < rangeEnd && reservation.checkOutDate > rangeStart;
  }), [reservations, rangeStart, rangeEnd]);

  const assignedEntries = useMemo(() => visibleReservations.flatMap((reservation) => (
    (reservation.rooms || []).filter((room) => room.roomId).map((room) => ({
      reservation,
      roomId: room.roomId,
      roomTypeId: room.roomTypeId,
      roomTypeName: room.roomTypeName,
      checkIn: reservation.checkInDate,
      checkOut: reservation.checkOutDate,
    }))
  )), [visibleReservations]);

  const unassignedEntries = useMemo(() => visibleReservations.flatMap((reservation) => (
    (reservation.rooms || []).filter((room) => !room.roomId).map((room) => ({
      reservation,
      roomTypeId: room.roomTypeId,
      roomTypeName: room.roomTypeName,
      checkIn: reservation.checkInDate,
      checkOut: reservation.checkOutDate,
    }))
  )), [visibleReservations]);

  const entriesByRoom = useMemo(() => {
    const map = new Map();
    assignedEntries.forEach((entry) => {
      if (!map.has(entry.roomId)) map.set(entry.roomId, []);
      map.get(entry.roomId).push(entry);
    });
    return map;
  }, [assignedEntries]);

  const roomOrder = (first, second) => (first.floor - second.floor)
    || first.roomNumber.localeCompare(second.roomNumber, undefined, { numeric: true });

  const bookedRooms = useMemo(() => rooms
    .filter((room) => entriesByRoom.has(room.id))
    .sort(roomOrder), [rooms, entriesByRoom]);

  const emptyRooms = useMemo(() => rooms
    .filter((room) => !entriesByRoom.has(room.id))
    .sort(roomOrder), [rooms, entriesByRoom]);

  const unassignedGroups = useMemo(() => {
    const byType = new Map();
    unassignedEntries.forEach((entry) => {
      if (!byType.has(entry.roomTypeId)) {
        byType.set(entry.roomTypeId, {
          roomTypeId: entry.roomTypeId,
          roomTypeName: entry.roomTypeName,
          entries: [],
        });
      }
      byType.get(entry.roomTypeId).entries.push(entry);
    });
    return [...byType.values()]
      .map((group) => ({ ...group, lanes: stackLanes(group.entries) }))
      .sort((first, second) => first.roomTypeName.localeCompare(second.roomTypeName));
  }, [unassignedEntries]);

  const totalBookings = assignedEntries.length + unassignedEntries.length;
  const unassignedCount = unassignedEntries.length;

  return <section className="panel gantt-panel">
    <div className="gantt-toolbar">
      <div className="gantt-range">
        <button className="gantt-nav" type="button" onClick={() => setRangeStart(addDays(rangeStart, -rangeDays))} aria-label="Previous period">‹</button>
        <div>
          <strong>{formatStayDateFull(rangeStart)} – {formatStayDateFull(addDays(rangeEnd, -1))}</strong>
          <small>{totalBookings} booking room(s) in view</small>
        </div>
        <button className="gantt-nav" type="button" onClick={() => setRangeStart(addDays(rangeStart, rangeDays))} aria-label="Next period">›</button>
        <button className="secondary-button gantt-today" type="button" onClick={() => setRangeStart(today)}>Today</button>
      </div>
      <div className="gantt-controls">
        <select className="filter-button" value={rangeDays} onChange={(event) => setRangeDays(Number(event.target.value))} aria-label="Timeline range">
          <option value={7}>7 days</option>
          <option value={14}>14 days</option>
          <option value={30}>30 days</option>
        </select>
        {emptyRooms.length > 0 && <button className="secondary-button" type="button" onClick={() => setShowEmptyRooms((current) => !current)}>
          {showEmptyRooms ? 'Hide empty rooms' : `Show empty rooms (${emptyRooms.length})`}
        </button>}
      </div>
    </div>

    <div className="gantt-legend">
      {['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'].map((status) => <span className={`gantt-legend-item is-${statusClass(status)}`} key={status}><i /> {statusLabels[status]}</span>)}
    </div>

    <div className="gantt-scroll">
      <div className="gantt-body" style={{ minWidth: `${160 + rangeDays * 38}px` }}>
        <div className="gantt-head">
          <div className="gantt-label gantt-corner"><strong>Room</strong><small>{rangeDays} days</small></div>
          <div className="gantt-dates" style={{ '--days': rangeDays }}>
            {days.map((day) => {
              const date = new Date(`${day}T00:00:00`);
              return <div className={`gantt-date ${day === today ? 'is-today' : ''}`} key={day}>
                <strong>{date.getDate()}</strong>
                <small>{date.toLocaleDateString('en-GB', { weekday: 'short' })}</small>
              </div>;
            })}
          </div>
        </div>

        {bookedRooms.length > 0 && <>
          <div className="gantt-section-title">Rooms with bookings <span>{bookedRooms.length}</span></div>
          {bookedRooms.flatMap((room) => {
            const lanes = stackLanes(entriesByRoom.get(room.id) || []);
            return lanes.map((lane, index) => <GanttRow
              key={`${room.id}-${index}`}
              label={room.roomNumber}
              sublabel={`${room.roomTypeName} · Floor ${room.floor}${lanes.length > 1 ? ` · lane ${index + 1}` : ''}`}
              entries={lane}
              rangeStart={rangeStart}
              rangeEnd={rangeEnd}
              rangeDays={rangeDays}
              onOpen={onOpen}
            />);
          })}
        </>}

        {unassignedGroups.length > 0 && <>
          <div className="gantt-section-title">Unassigned bookings <span>{unassignedCount}</span></div>
          {unassignedGroups.flatMap((group) => group.lanes.map((lane, index) => <GanttRow
            key={`${group.roomTypeId}-${index}`}
            label={group.roomTypeName}
            sublabel={group.lanes.length > 1 ? `Unassigned · lane ${index + 1}` : 'Unassigned'}
            entries={lane}
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
            rangeDays={rangeDays}
            onOpen={onOpen}
          />))}
        </>}

        {showEmptyRooms && emptyRooms.length > 0 && <>
          <div className="gantt-section-title">Rooms without bookings <span>{emptyRooms.length}</span></div>
          {emptyRooms.map((room) => <GanttRow
            key={room.id}
            label={room.roomNumber}
            sublabel={`${room.roomTypeName} · Floor ${room.floor}`}
            entries={[]}
            empty
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
            rangeDays={rangeDays}
            onOpen={onOpen}
          />)}
        </>}

        {!totalBookings && !(showEmptyRooms && emptyRooms.length) && <div className="gantt-empty">
          <span><Icon name="calendar" size={22} /></span>
          <h3>No bookings in this range</h3>
          <p>Move to another period or show empty rooms to view the rest of the inventory.</p>
          {emptyRooms.length > 0 && <button className="secondary-button" type="button" onClick={() => setShowEmptyRooms(true)}>Show empty rooms ({emptyRooms.length})</button>}
        </div>}
      </div>
    </div>
  </section>;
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

const CALENDAR_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function DateRangePicker({ checkInDate, checkOutDate, onChange }) {
  const [viewMonth, setViewMonth] = useState(() => {
    const base = checkInDate ? new Date(`${checkInDate}T00:00:00`) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const [hoverDate, setHoverDate] = useState(null);

  useEffect(() => {
    if (!checkInDate) return;
    const date = new Date(`${checkInDate}T00:00:00`);
    setViewMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  }, [checkInDate]);

  const days = useMemo(() => {
    const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - offset);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [viewMonth]);

  const todayIso = toDateInput(new Date());
  const previewEnd = checkOutDate || (checkInDate && hoverDate && hoverDate > checkInDate ? hoverDate : null);

  function shiftMonth(offset) {
    setViewMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }

  function pickDate(date) {
    const iso = toDateInput(date);
    if (date.getMonth() !== viewMonth.getMonth()) {
      setViewMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    }
    if (!checkInDate || (checkInDate && checkOutDate)) {
      onChange(iso, '');
      return;
    }
    if (iso <= checkInDate) {
      onChange(iso, '');
      return;
    }
    onChange(checkInDate, iso);
  }

  return <div className="date-range-picker">
    <div className="range-summary">
      <span><small>Check-in</small><strong>{checkInDate ? formatStayDateFull(checkInDate) : 'Select date'}</strong></span>
      <span className="range-arrow">→</span>
      <span><small>Check-out</small><strong>{checkOutDate ? formatStayDateFull(checkOutDate) : 'Select date'}</strong></span>
      <span className="range-nights">{checkOutDate ? `${nightsBetween(checkInDate, checkOutDate)} night(s)` : checkInDate ? 'Pick check-out' : 'Pick check-in'}</span>
    </div>
    <div className="calendar-head">
      <button className="calendar-nav" type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month">‹</button>
      <strong>{viewMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</strong>
      <button className="calendar-nav" type="button" onClick={() => shiftMonth(1)} aria-label="Next month">›</button>
    </div>
    <div className="calendar-weekdays">
      {CALENDAR_WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
    </div>
    <div className="calendar-grid">
      {days.map((date) => {
        const iso = toDateInput(date);
        const isOutside = date.getMonth() !== viewMonth.getMonth();
        const isStart = iso === checkInDate;
        const isEnd = iso === checkOutDate;
        const inRange = checkInDate && previewEnd && iso > checkInDate && iso < previewEnd;
        const classes = ['calendar-day'];
        if (isOutside) classes.push('is-outside');
        if (isStart) classes.push('is-start');
        if (isEnd) classes.push('is-end');
        if (inRange) classes.push('is-in-range');
        if (iso === todayIso) classes.push('is-today');
        return <button
          className={classes.join(' ')}
          type="button"
          key={iso}
          onMouseEnter={() => setHoverDate(iso)}
          onMouseLeave={() => setHoverDate(null)}
          onClick={() => pickDate(date)}
          title={formatStayDateFull(iso)}
        >{date.getDate()}</button>;
      })}
    </div>
    <div className="calendar-hint">
      {!checkInDate ? 'Choose a check-in date' : !checkOutDate ? 'Now choose a check-out date' : `${nightsBetween(checkInDate, checkOutDate)} night(s) selected`}
    </div>
  </div>;
}

function InvoiceModal({ reservation, payments = [], guest, onClose }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const total = Number(reservation.totalAmount || 0);
  const paid = payments
    .filter((payment) => payment.status === 'PAID')
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const refunded = payments
    .filter((payment) => payment.status === 'REFUNDED')
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const balance = Math.max(0, total - paid);
  const nights = nightsBetween(reservation.checkInDate, reservation.checkOutDate);
  const issued = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  function printInvoice() {
    const sheet = document.getElementById('invoice-sheet');
    if (!sheet) return;

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${reservation.reservationCode} · Invoice</title><style>${INVOICE_PRINT_STYLES}</style></head><body>${sheet.outerHTML}</body></html>`;
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.left = '-10000px';
    iframe.style.top = '0';
    iframe.style.width = '900px';
    iframe.style.height = '700px';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const cleanup = () => {
      window.setTimeout(() => iframe.remove(), 500);
    };

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();

    const printWhenReady = () => {
      try {
        iframe.contentWindow.addEventListener('afterprint', cleanup, { once: true });
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        window.setTimeout(cleanup, 60000);
      } catch (error) {
        iframe.remove();
        window.print();
      }
    };

    const images = Array.from(doc.images);
    Promise.all(images.map((image) => (image.complete
      ? Promise.resolve()
      : new Promise((resolve) => {
          image.onload = resolve;
          image.onerror = resolve;
        })))).then(() => window.setTimeout(printWhenReady, 120));
  }

  return <div className="modal-backdrop invoice-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="invoice-modal invoice-print" role="dialog" aria-modal="true" aria-labelledby="invoice-title">
      <div className="invoice-actions no-print">
        <button className="secondary-button" type="button" onClick={onClose}>Close</button>
        <button className="primary-button" type="button" onClick={printInvoice}><Icon name="receipt" size={15} /> Print / Save PDF</button>
      </div>

      <div className="invoice-sheet" id="invoice-sheet">
        <header className="invoice-header">
          <div className="invoice-brand">
            <img src={brandLogo} alt="Aurelia Hotel" />
            <div>
              <strong>AURELIA HOTEL</strong>
              <span>{HOTEL_INFO.address}</span>
              <small>{HOTEL_INFO.phone} · {HOTEL_INFO.email}</small>
            </div>
          </div>
          <div className="invoice-heading">
            <p>INVOICE</p>
            <strong id="invoice-title">{reservation.reservationCode}</strong>
            <span>Issued {issued}</span>
          </div>
        </header>

        <div className="invoice-meta">
          <div>
            <span>Billed to</span>
            <strong>{reservation.guestName}</strong>
            <small>{guest?.email || reservation.guestEmail || '—'}</small>
            <small>{guest?.phone || reservation.guestPhone || '—'}</small>
            {guest?.address && <small>{guest.address}</small>}
          </div>
          <div>
            <span>Stay</span>
            <strong>{formatStayDateFull(reservation.checkInDate)} → {formatStayDateFull(reservation.checkOutDate)}</strong>
            <small>{nights} night(s) · {reservation.adultCount} adult(s) · {reservation.childCount} child(ren)</small>
            <small>{reservation.rooms?.length || 0} room(s)</small>
          </div>
          <div>
            <span>Reservation status</span>
            <strong>{statusLabels[reservation.status] || reservation.status}</strong>
            <small>Booked {formatPaymentDate(reservation.bookedAt)}</small>
          </div>
        </div>

        <table className="invoice-table">
          <thead>
            <tr><th>Description</th><th>Room</th><th>Nights</th><th>Rate</th><th>Amount</th></tr>
          </thead>
          <tbody>
            {(reservation.rooms || []).map((room) => <tr key={room.id}>
              <td>{room.roomTypeName}</td>
              <td>{room.roomNumber || 'Unassigned'}</td>
              <td>{room.numberOfNights}</td>
              <td>{formatCurrency(room.nightlyRate)}</td>
              <td>{formatCurrency(room.subtotal)}</td>
            </tr>)}
          </tbody>
        </table>

        <div className="invoice-payments">
          <h4>Payments</h4>
          {payments.length ? <table>
            <thead>
              <tr><th>Date</th><th>Method</th><th>Reference</th><th>Status</th><th>Amount</th></tr>
            </thead>
            <tbody>
              {payments.map((payment) => <tr key={payment.id}>
                <td>{formatPaymentDate(payment.paidAt || payment.createdAt)}</td>
                <td>{paymentMethodLabels[payment.method] || payment.method}</td>
                <td>{payment.transactionReference || '—'}</td>
                <td>{paymentStatusLabels[payment.status] || payment.status}</td>
                <td>{formatCurrency(payment.amount)}</td>
              </tr>)}
            </tbody>
          </table> : <p className="invoice-empty">No payments recorded.</p>}
        </div>

        <div className="invoice-totals">
          <div><span>Total charges</span><strong>{formatCurrency(total)}</strong></div>
          <div><span>Paid</span><strong>{formatCurrency(paid)}</strong></div>
          <div><span>Refunded</span><strong>{formatCurrency(refunded)}</strong></div>
          <div className="is-due"><span>Balance due</span><strong>{formatCurrency(balance)}</strong></div>
        </div>

        <p className="invoice-note">Thank you for staying with Aurelia Hotel. Please keep this invoice for your records.</p>

        <div className="invoice-signatures">
          <div><span>Guest signature</span><i /></div>
          <div><span>Authorized staff</span><i /></div>
        </div>

        <footer className="invoice-footer">{HOTEL_INFO.name} · {HOTEL_INFO.address} · Invoice generated by Aurelia Hotel Management System</footer>
      </div>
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
  const hasValidDates = Boolean(checkInDate && checkOutDate && checkOutDate > checkInDate);

  function submit(event) {
    event.preventDefault();
    if (!guestId || !roomTypeId || !hasValidDates) return;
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
    <div className="account-modal wide-modal reservation-form-modal" role="dialog" aria-modal="true" aria-labelledby="reservation-modal-title">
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
        <div className="reservation-date-range">
          <span className="field-label">Stay dates</span>
          <DateRangePicker
            checkInDate={checkInDate}
            checkOutDate={checkOutDate}
            onChange={(start, end) => { setCheckInDate(start); setCheckOutDate(end); }}
          />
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
          <button className="primary-button" type="submit" disabled={saving || !hasValidDates}>{saving ? 'Saving…' : reservation ? 'Save changes' : 'Create reservation'}</button>
        </div>
      </form>}
    </div>
  </div>;
}

function ReservationDetail({
  reservation,
  busy,
  canManage,
  canViewPayments = false,
  canManagePayments = false,
  payments = [],
  paymentsLoading = false,
  onClose,
  onEdit,
  onConfirm,
  onCheckIn,
  onCheckOut,
  onCancel,
  onRecordPayment,
  onViewInvoice,
  onMarkPaid,
  onRefund,
}) {
  const nights = nightsBetween(reservation.checkInDate, reservation.checkOutDate);
  const total = Number(reservation.totalAmount || 0);
  const paid = Number(reservation.paidAmount || 0);
  const balance = Number(reservation.balance ?? Math.max(0, total - paid));
  const paidPercent = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="account-modal wide-modal reservation-detail-modal" role="dialog" aria-modal="true" aria-labelledby="reservation-detail-title">
      <div className="modal-heading">
        <div><p className="eyebrow">Reservation</p><h2 id="reservation-detail-title">{reservation.reservationCode}</h2><p>{reservation.guestName} · booked {new Date(reservation.bookedAt).toLocaleString()}</p></div>
        <button className="close-button" type="button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
      </div>

      <div className="reservation-detail-head">
        <span className={`pill reservation-status-pill ${statusClass(reservation.status)}`}>{statusLabels[reservation.status] || reservation.status}</span>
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

      {canViewPayments && <section className="reservation-payment-section">
        <div className="reservation-payment-heading">
          <div><p className="eyebrow">Billing</p><h3>Payment</h3></div>
          <div className="reservation-payment-actions">
            {canManagePayments && <button className="secondary-button" type="button" onClick={onRecordPayment} disabled={balance <= 0 || paymentsLoading}>
              <Icon name="plus" size={15} /> Record payment
            </button>}
            <button className="secondary-button" type="button" onClick={onViewInvoice} disabled={paymentsLoading}>
              <Icon name="receipt" size={15} /> View invoice
            </button>
          </div>
        </div>

        <div className="payment-summary-grid">
          <div><span>Total</span><strong>{formatCurrency(total)}</strong></div>
          <div><span>Paid</span><strong>{formatCurrency(paid)}</strong></div>
          <div><span>Remaining</span><strong>{formatCurrency(balance)}</strong></div>
        </div>
        <div className="payment-progress" aria-hidden="true"><span style={{ width: `${paidPercent}%` }} /></div>

        <div className="payment-lines">
          <div className="payment-line payment-line-head"><span>Date</span><span>Method</span><span>Amount</span><span>Status</span><span>Reference</span><span /></div>
          {paymentsLoading ? <p className="payment-empty">Loading payments…</p> : payments.length ? payments.map((payment) => <div className="payment-line" key={payment.id}>
            <span>{formatPaymentDate(payment.paidAt || payment.createdAt)}</span>
            <span>{paymentMethodLabels[payment.method] || payment.method}</span>
            <strong>{formatCurrency(payment.amount)}</strong>
            <span><span className={`pill ${payment.status.toLowerCase()}`}>{paymentStatusLabels[payment.status] || payment.status}</span></span>
            <span className="payment-reference">{payment.transactionReference || '—'}</span>
            <span className="payment-line-actions">
              {canManagePayments && payment.status === 'PENDING' && <button className="row-action" type="button" onClick={() => onMarkPaid(payment)}>Mark paid</button>}
              {canManagePayments && payment.status === 'PAID' && <button className="row-action row-action-muted" type="button" onClick={() => onRefund(payment)}>Refund</button>}
            </span>
          </div>) : <p className="payment-empty">No payments recorded.</p>}
        </div>
      </section>}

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
