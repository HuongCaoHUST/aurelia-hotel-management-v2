import { useEffect, useMemo, useState } from 'react';
import { paymentApi, reservationApi } from '../../app/api.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { Icon } from '../stage/Icon.jsx';

const methodLabels = {
  CASH: 'Cash',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank transfer',
  ONLINE: 'Online',
};

const statusLabels = {
  PENDING: 'Pending',
  PAID: 'Paid',
  REFUNDED: 'Refunded',
  FAILED: 'Failed',
};

function formatCurrency(value) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value || 0);
}

function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

export function Payments({ onNotice, canManage = false }) {
  const [payments, setPayments] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [paymentData, reservationData] = await Promise.all([
        paymentApi.list(),
        reservationApi.list(),
      ]);
      setPayments(paymentData || []);
      setReservations(reservationData || []);
    } catch (error) {
      onNotice?.(error.message || 'Could not load payments.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!formOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key !== 'Escape' || saving) return;
      setFormOpen(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [formOpen, saving]);

  const filteredPayments = useMemo(() => {
    const query = search.trim().toLowerCase();
    return payments.filter((payment) => {
      if (statusFilter !== 'ALL' && payment.status !== statusFilter) return false;
      if (methodFilter !== 'ALL' && payment.method !== methodFilter) return false;
      if (!query) return true;
      return [
        payment.reservationCode,
        payment.guestName,
        payment.transactionReference,
      ].some((value) => value && String(value).toLowerCase().includes(query));
    });
  }, [payments, search, statusFilter, methodFilter]);

  const totals = useMemo(() => {
    const sum = (status) => payments
      .filter((payment) => payment.status === status)
      .reduce((total, payment) => total + Number(payment.amount || 0), 0);
    return {
      paid: sum('PAID'),
      pending: sum('PENDING'),
      refunded: sum('REFUNDED'),
    };
  }, [payments]);

  async function savePayment(payload) {
    setSaving(true);
    try {
      const saved = await paymentApi.create(payload);
      setPayments((current) => [saved, ...current]);
      setFormOpen(false);
      onNotice?.('Payment recorded.');
    } catch (error) {
      onNotice?.(error.message || 'Could not record payment.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function refund() {
    if (!refundTarget) return;
    const payment = refundTarget;
    setRefundTarget(null);
    setActionId(payment.id);
    try {
      const updated = await paymentApi.refund(payment.id);
      setPayments((current) => current.map((item) => item.id === updated.id ? updated : item));
      onNotice?.('Payment refunded.');
    } catch (error) {
      onNotice?.(error.message || 'Could not refund payment.', 'error');
    } finally {
      setActionId(null);
    }
  }

  async function markPaid(payment) {
    setActionId(payment.id);
    try {
      const updated = await paymentApi.markPaid(payment.id);
      setPayments((current) => current.map((item) => item.id === updated.id ? updated : item));
      onNotice?.('Payment marked as paid.');
    } catch (error) {
      onNotice?.(error.message || 'Could not mark payment as paid.', 'error');
    } finally {
      setActionId(null);
    }
  }

  return <>
    <div className="page-heading">
      <div>
        <p className="eyebrow">Billing</p>
        <h1>Payments</h1>
        <p>Record reservation payments, track balances and issue refunds.</p>
      </div>
      {canManage && <button className="primary-button" type="button" onClick={() => setFormOpen(true)} disabled={!reservations.length}>
        <Icon name="plus" size={16} /> Record payment
      </button>}
    </div>

    <section className="permissions-overview" aria-label="Payment overview">
      <article className="permissions-stat-card"><span className="permissions-stat-icon teal"><Icon name="receipt" /></span><p>Collected</p><strong>{formatCurrency(totals.paid)}</strong><small>{payments.filter((payment) => payment.status === 'PAID').length} paid payments</small></article>
      <article className="permissions-stat-card"><span className="permissions-stat-icon gold"><Icon name="calendar" /></span><p>Pending</p><strong>{formatCurrency(totals.pending)}</strong><small>{payments.filter((payment) => payment.status === 'PENDING').length} awaiting collection</small></article>
      <article className="permissions-stat-card"><span className="permissions-stat-icon blue"><Icon name="arrow" /></span><p>Refunded</p><strong>{formatCurrency(totals.refunded)}</strong><small>{payments.filter((payment) => payment.status === 'REFUNDED').length} refunds</small></article>
    </section>

    <section className="panel data-panel">
      <div className="accounts-toolbar">
        <label className="search-box">
          <Icon name="search" size={16} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by reservation, guest or reference" aria-label="Search payments" />
        </label>
        <div className="toolbar-actions">
          <select className="filter-button" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
            <option value="ALL">All status</option>
            {Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
          <select className="filter-button" value={methodFilter} onChange={(event) => setMethodFilter(event.target.value)} aria-label="Filter by method">
            <option value="ALL">All methods</option>
            {Object.entries(methodLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </div>
      </div>

      {loading ? <p className="data-state">Loading payments…</p> : filteredPayments.length ? <div className="account-table data-table">
        <div className="data-row data-head payment-row"><span>Reservation</span><span>Guest</span><span>Amount</span><span>Method</span><span>Status</span><span>Paid at</span><span /></div>
        {filteredPayments.map((payment) => <div className="data-row payment-row" key={payment.id}>
          <span className="data-stack"><strong>{payment.reservationCode}</strong><small>{payment.transactionReference || 'No reference'}</small></span>
          <span>{payment.guestName}</span>
          <span className="data-stack"><strong>{formatCurrency(payment.amount)}</strong><small>{payment.status === 'REFUNDED' ? 'Refunded' : 'Recorded'}</small></span>
          <span>{methodLabels[payment.method] || payment.method}</span>
          <span><span className={`pill ${payment.status.toLowerCase()}`}>{statusLabels[payment.status] || payment.status}</span></span>
          <span className="data-muted">{formatDateTime(payment.paidAt)}</span>
          <span className="row-actions">
            {canManage && payment.status === 'PENDING' && <button className="row-action" type="button" disabled={actionId === payment.id} onClick={() => markPaid(payment)}>{actionId === payment.id ? 'Saving…' : 'Mark paid'}</button>}
            {canManage && payment.status === 'PAID' && <button className="row-action row-action-muted" type="button" disabled={actionId === payment.id} onClick={() => setRefundTarget(payment)}>{actionId === payment.id ? 'Refunding…' : 'Refund'}</button>}
          </span>
        </div>)}
      </div> : <div className="empty-state"><span><Icon name="receipt" size={20} /></span><h3>No payments found</h3><p>{search || statusFilter !== 'ALL' || methodFilter !== 'ALL' ? 'Try a different search or filter.' : 'Record the first payment for a reservation.'}</p></div>}
    </section>

    {formOpen && <PaymentModal reservations={reservations} payments={payments} saving={saving} onClose={() => !saving && setFormOpen(false)} onSubmit={savePayment} />}
    {refundTarget && <ConfirmDialog
      title="Refund payment?"
      description={`Refund ${formatCurrency(refundTarget.amount)} for reservation ${refundTarget.reservationCode}?`}
      details={<><strong>{refundTarget.reservationCode}</strong><small>{refundTarget.guestName} · {formatCurrency(refundTarget.amount)}</small></>}
      confirmLabel="Refund payment"
      cancelLabel="Keep payment"
      tone="danger"
      icon="arrow"
      onConfirm={refund}
      onClose={() => setRefundTarget(null)}
    />}
  </>;
}

function PaymentModal({ reservations, payments, saving, onClose, onSubmit }) {
  const firstReservation = reservations[0];
  const [reservationId, setReservationId] = useState(firstReservation?.id || '');
  const [method, setMethod] = useState('CASH');
  const [status, setStatus] = useState('PAID');
  const [transactionReference, setTransactionReference] = useState('');

  const selectedReservation = reservations.find((reservation) => Number(reservation.id) === Number(reservationId));
  const paidAmount = payments
    .filter((payment) => Number(payment.reservationId) === Number(reservationId) && payment.status === 'PAID')
    .reduce((total, payment) => total + Number(payment.amount || 0), 0);
  const remaining = Math.max(0, Number(selectedReservation?.totalAmount || 0) - paidAmount);
  const [amount, setAmount] = useState(remaining > 0 ? remaining : '');

  useEffect(() => {
    setAmount(remaining > 0 ? remaining : '');
  }, [reservationId]);

  function submit(event) {
    event.preventDefault();
    onSubmit({
      reservationId: Number(reservationId),
      amount: Number(amount),
      method,
      status,
      transactionReference,
    });
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="payment-modal-title">
      <div className="modal-heading">
        <div><p className="eyebrow">Billing</p><h2 id="payment-modal-title">Record payment</h2><p>Payments cannot exceed the reservation balance.</p></div>
        <button className="close-button" type="button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
      </div>
      <form className="account-form" onSubmit={submit}>
        <label>Reservation<select value={reservationId} onChange={(event) => setReservationId(event.target.value)} required>
          {reservations.map((reservation) => <option value={reservation.id} key={reservation.id}>{reservation.reservationCode} · {reservation.guestName} · {formatCurrency(reservation.totalAmount)}</option>)}
        </select></label>
        <div className="payment-balance">
          <span>Reservation total <strong>{formatCurrency(selectedReservation?.totalAmount)}</strong></span>
          <span>Remaining <strong>{formatCurrency(remaining)}</strong></span>
        </div>
        <div className="form-row">
          <label>Amount<input type="number" min="0.01" step="1000" value={amount} onChange={(event) => setAmount(event.target.value)} required /></label>
          <label>Method<select value={method} onChange={(event) => setMethod(event.target.value)}>
            {Object.entries(methodLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select></label>
        </div>
        <div className="form-row">
          <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
          </select></label>
          <label>Transaction reference<input value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} maxLength="120" placeholder="Optional reference" /></label>
        </div>
        <div className="form-actions">
          <button className="secondary-button" type="button" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="primary-button" type="submit" disabled={saving || !reservationId}>{saving ? 'Saving…' : 'Record payment'}</button>
        </div>
      </form>
    </div>
  </div>;
}
