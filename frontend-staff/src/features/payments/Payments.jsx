import { useEffect, useState } from 'react';
import { paymentApi, reservationApi } from '../../app/api.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { Icon } from '../stage/Icon.jsx';
import { PaymentModal } from './PaymentModal.jsx';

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
  const [allPayments, setAllPayments] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [totals, setTotals] = useState({ paid: 0, pending: 0, refunded: 0 });
  const [page, setPage] = useState(0);
  const [pageInfo, setPageInfo] = useState({ page: 0, totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);

  async function loadPayments(nextPage = page, nextSearch = search, nextStatus = statusFilter, nextMethod = methodFilter) {
    setLoading(true);
    try {
      const data = await paymentApi.page({
        status: nextStatus === 'ALL' ? undefined : nextStatus,
        method: nextMethod === 'ALL' ? undefined : nextMethod,
        q: nextSearch.trim(),
        page: nextPage,
        size: 20,
      });
      setPayments(data?.items || []);
      setPageInfo(data || { page: nextPage, totalPages: 0, totalElements: 0 });
    } catch (error) {
      onNotice?.(error.message || 'Could not load payments.', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function loadContext() {
    try {
      const [reservationData, paymentData, summaryData] = await Promise.all([
        reservationApi.list(),
        paymentApi.list(),
        paymentApi.summary(),
      ]);
      setReservations(reservationData || []);
      setAllPayments(paymentData || []);
      setTotals({
        paid: Number(summaryData?.paid || 0),
        pending: Number(summaryData?.pending || 0),
        refunded: Number(summaryData?.refunded || 0),
      });
    } catch (error) {
      onNotice?.(error.message || 'Could not load payment context.', 'error');
    }
  }

  useEffect(() => {
    loadContext();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(
      () => loadPayments(page, search, statusFilter, methodFilter),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [page, search, statusFilter, methodFilter]);

  useEffect(() => {
    if (!formOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key !== 'Escape' || saving) return;
      setFormOpen(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [formOpen, saving]);

  async function savePayment(payload) {
    setSaving(true);
    try {
      await paymentApi.create(payload);
      setFormOpen(false);
      setPage(0);
      await Promise.all([loadPayments(0, search, statusFilter, methodFilter), loadContext()]);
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
      await paymentApi.refund(payment.id);
      await Promise.all([loadPayments(page, search, statusFilter, methodFilter), loadContext()]);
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
      await paymentApi.markPaid(payment.id);
      await Promise.all([loadPayments(page, search, statusFilter, methodFilter), loadContext()]);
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
      <article className="permissions-stat-card"><span className="permissions-stat-icon teal"><Icon name="receipt" /></span><p>Collected</p><strong>{formatCurrency(totals.paid)}</strong><small>{allPayments.filter((payment) => payment.status === 'PAID').length} paid payments</small></article>
      <article className="permissions-stat-card"><span className="permissions-stat-icon gold"><Icon name="calendar" /></span><p>Pending</p><strong>{formatCurrency(totals.pending)}</strong><small>{allPayments.filter((payment) => payment.status === 'PENDING').length} awaiting collection</small></article>
      <article className="permissions-stat-card"><span className="permissions-stat-icon blue"><Icon name="arrow" /></span><p>Refunded</p><strong>{formatCurrency(totals.refunded)}</strong><small>{allPayments.filter((payment) => payment.status === 'REFUNDED').length} refunds</small></article>
    </section>

    <section className="panel data-panel">
      <div className="accounts-toolbar">
        <label className="search-box">
          <Icon name="search" size={16} />
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} placeholder="Search by reservation, guest or reference" aria-label="Search payments" />
        </label>
        <div className="toolbar-actions">
          <select className="filter-button" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(0); }} aria-label="Filter by status">
            <option value="ALL">All status</option>
            {Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
          <select className="filter-button" value={methodFilter} onChange={(event) => { setMethodFilter(event.target.value); setPage(0); }} aria-label="Filter by method">
            <option value="ALL">All methods</option>
            {Object.entries(methodLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </div>
      </div>

      {loading ? <p className="data-state">Loading payments…</p> : payments.length ? <div className="account-table data-table">
        <div className="data-row data-head payment-row"><span>Reservation</span><span>Guest</span><span>Amount</span><span>Method</span><span>Status</span><span>Paid at</span><span /></div>
        {payments.map((payment) => <div className="data-row payment-row" key={payment.id}>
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
      <Pagination page={pageInfo.page || 0} totalPages={pageInfo.totalPages || 0} totalElements={pageInfo.totalElements || 0} onPageChange={setPage} itemLabel="payments" />
    </section>

    {formOpen && <PaymentModal reservations={reservations} payments={allPayments} saving={saving} onClose={() => !saving && setFormOpen(false)} onSubmit={savePayment} />}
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


