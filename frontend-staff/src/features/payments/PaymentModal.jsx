import { useEffect, useState } from 'react';
import { Icon } from '../stage/Icon.jsx';

const methodLabels = {
  CASH: 'Cash',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank transfer',
  ONLINE: 'Online',
};

function formatCurrency(value) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value || 0);
}

export function PaymentModal({
  reservations = [],
  payments = [],
  lockedReservation = null,
  saving = false,
  onClose,
  onSubmit,
}) {
  const options = lockedReservation ? [lockedReservation] : reservations;
  const [reservationId, setReservationId] = useState(lockedReservation?.id || reservations[0]?.id || '');
  const [method, setMethod] = useState('CASH');
  const [status, setStatus] = useState('PAID');
  const [transactionReference, setTransactionReference] = useState('');

  const selectedReservation = lockedReservation
    || reservations.find((reservation) => Number(reservation.id) === Number(reservationId));
  const paidAmount = payments
    .filter((payment) => Number(payment.reservationId) === Number(reservationId) && payment.status === 'PAID')
    .reduce((total, payment) => total + Number(payment.amount || 0), 0);
  const remaining = Math.max(0, Number(selectedReservation?.totalAmount || 0) - paidAmount);
  const fullyPaid = remaining <= 0;
  const [amount, setAmount] = useState(remaining > 0 ? remaining : '');

  useEffect(() => {
    setAmount(remaining > 0 ? remaining : '');
  }, [reservationId]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !saving) onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  function submit(event) {
    event.preventDefault();
    if (fullyPaid) return;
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
        {lockedReservation ? <div className="payment-locked">
          <span>Reservation</span>
          <strong>{lockedReservation.reservationCode}</strong>
          <small>{lockedReservation.guestName} · {formatCurrency(lockedReservation.totalAmount)}</small>
        </div> : <label>Reservation<select value={reservationId} onChange={(event) => setReservationId(event.target.value)} required>
          {options.map((reservation) => <option value={reservation.id} key={reservation.id}>{reservation.reservationCode} · {reservation.guestName} · {formatCurrency(reservation.totalAmount)}</option>)}
        </select></label>}

        <div className="payment-balance">
          <span>Reservation total <strong>{formatCurrency(selectedReservation?.totalAmount)}</strong></span>
          <span>Paid <strong>{formatCurrency(paidAmount)}</strong></span>
          <span>Remaining <strong>{formatCurrency(remaining)}</strong></span>
        </div>

        {fullyPaid ? <p className="payment-fully-paid"><Icon name="check" size={15} /> This reservation is fully paid.</p> : <>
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
        </>}

        <div className="form-actions">
          <button className="secondary-button" type="button" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="primary-button" type="submit" disabled={saving || !reservationId || fullyPaid}>{saving ? 'Saving…' : 'Record payment'}</button>
        </div>
      </form>
    </div>
  </div>;
}
