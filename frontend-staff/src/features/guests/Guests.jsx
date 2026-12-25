import { useEffect, useState } from 'react';
import { guestApi } from '../../app/api.js';
import { Pagination } from '../../components/Pagination.jsx';
import { Icon } from '../stage/Icon.jsx';
import { DeleteConfirmModal } from '../rooms/DeleteConfirmModal.jsx';

const emptyGuest = {
  id: null,
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  identityNumber: '',
  nationality: '',
  dateOfBirth: '',
  address: '',
  notes: '',
};

function initials(guest) {
  return `${guest.firstName?.[0] || ''}${guest.lastName?.[0] || ''}`.toUpperCase() || 'G';
}

export function Guests({ onNotice, canManage = false }) {
  const [guests, setGuests] = useState([]);
  const [page, setPage] = useState(0);
  const [pageInfo, setPageInfo] = useState({ page: 0, totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function loadGuests(nextPage = page, nextSearch = search) {
    setLoading(true);
    try {
      const data = await guestApi.page({ q: nextSearch.trim(), page: nextPage, size: 20 });
      setGuests(data?.items || []);
      setPageInfo(data || { page: nextPage, totalPages: 0, totalElements: 0 });
    } catch (error) {
      onNotice?.(error.message || 'Could not load guests.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => loadGuests(page, search), 250);
    return () => window.clearTimeout(timer);
  }, [page, search]);

  useEffect(() => {
    if (!form && !deleteTarget) return undefined;
    function handleKeyDown(event) {
      if (event.key !== 'Escape' || saving || deleting) return;
      if (deleteTarget) setDeleteTarget(null);
      else setForm(null);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [form, deleteTarget, saving, deleting]);

  async function saveGuest(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone,
        identityNumber: form.identityNumber,
        nationality: form.nationality,
        dateOfBirth: form.dateOfBirth || null,
        address: form.address,
        notes: form.notes,
      };
      await (form.id
        ? guestApi.update(form.id, payload)
        : guestApi.create(payload));
      setForm(null);
      if (form.id) {
        await loadGuests(page, search);
      } else {
        setPage(0);
        await loadGuests(0, search);
      }
      onNotice?.(form.id ? 'Guest updated.' : 'Guest created.');
    } catch (error) {
      onNotice?.(error.message || 'Could not save guest.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function deleteGuest() {
    setDeleting(true);
    try {
      await guestApi.delete(deleteTarget.id);
      const nextPage = guests.length === 1 && page > 0 ? page - 1 : page;
      setDeleteTarget(null);
      if (nextPage !== page) setPage(nextPage);
      await loadGuests(nextPage, search);
      onNotice?.(`${deleteTarget.fullName} deleted.`);
    } catch (error) {
      onNotice?.(error.message || 'Could not delete guest.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  function editGuest(guest) {
    setForm({
      id: guest.id,
      firstName: guest.firstName || '',
      lastName: guest.lastName || '',
      email: guest.email || '',
      phone: guest.phone || '',
      identityNumber: guest.identityNumber || '',
      nationality: guest.nationality || '',
      dateOfBirth: guest.dateOfBirth || '',
      address: guest.address || '',
      notes: guest.notes || '',
    });
  }

  return <>
    <div className="page-heading">
      <div>
        <p className="eyebrow">Guest directory</p>
        <h1>Guests</h1>
        <p>Guest profiles, contact details and stay history.</p>
      </div>
      {canManage && <button className="primary-button" type="button" onClick={() => setForm({ ...emptyGuest })}>
        <Icon name="plus" size={16} /> Add guest
      </button>}
    </div>

    <section className="panel data-panel">
      <div className="accounts-toolbar">
        <label className="search-box">
          <Icon name="search" size={16} />
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} placeholder="Search by name, email, phone or ID" aria-label="Search guests" />
        </label>
        <div className="toolbar-actions">
          <span className="data-count">{pageInfo.totalElements || 0} guests</span>
        </div>
      </div>

      {loading ? <p className="data-state">Loading guests…</p> : guests.length ? <div className="account-table data-table">
        <div className="data-row data-head guest-row"><span>Guest</span><span>Contact</span><span>Identity</span><span>Stays</span><span /></div>
        {guests.map((guest) => <div className="data-row guest-row" key={guest.id}>
          <span className="guest-cell">
            <span className="avatar avatar-gold">{initials(guest)}</span>
            <span><strong>{guest.fullName}</strong><small>{guest.email || 'No email'}</small></span>
          </span>
          <span className="data-stack"><strong>{guest.phone || '—'}</strong><small>{guest.nationality || 'Nationality not set'}</small></span>
          <span className="data-stack"><strong>{guest.identityNumber || '—'}</strong><small>{guest.dateOfBirth ? `Born ${guest.dateOfBirth}` : 'No date of birth'}</small></span>
          <span className="data-stack"><strong>{guest.reservationCount}</strong><small>reservations</small></span>
          <span className="row-actions">
            <button className="row-action" type="button" onClick={() => editGuest(guest)}>{canManage ? 'Edit' : 'View'}</button>
            {canManage && <button className="row-action row-action-muted" type="button" onClick={() => setDeleteTarget(guest)}>Delete</button>}
          </span>
        </div>)}
      </div> : <div className="empty-state"><span><Icon name="users" size={20} /></span><h3>No guests found</h3><p>{search ? 'Try a different search.' : 'Create the first guest profile to start taking reservations.'}</p></div>}
      <Pagination page={pageInfo.page || 0} totalPages={pageInfo.totalPages || 0} totalElements={pageInfo.totalElements || 0} onPageChange={setPage} itemLabel="guests" />
    </section>

    {form && <GuestModal form={form} saving={saving} onChange={setForm} onClose={() => !saving && setForm(null)} onSubmit={saveGuest} />}
    {deleteTarget && <DeleteConfirmModal entityLabel="Guest" itemName={deleteTarget.fullName} itemDetails={deleteTarget.email || deleteTarget.phone || 'Guest profile'} description="This action permanently removes this guest profile and cannot be undone." warning="Deletion is blocked when this guest is linked to a reservation." dialogId="delete-guest" isDeleting={deleting} onClose={() => !deleting && setDeleteTarget(null)} onConfirm={deleteGuest} />}
  </>;
}

function GuestModal({ form, saving, onChange, onClose, onSubmit }) {
  const update = (key) => (event) => onChange({ ...form, [key]: event.target.value });
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="account-modal wide-modal" role="dialog" aria-modal="true" aria-labelledby="guest-modal-title">
      <div className="modal-heading">
        <div><p className="eyebrow">Guest profile</p><h2 id="guest-modal-title">{form.id ? 'Edit guest' : 'Add guest'}</h2><p>Contact details help the front desk prepare arrivals.</p></div>
        <button className="close-button" type="button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
      </div>
      <form className="account-form" onSubmit={onSubmit}>
        <div className="form-row">
          <label>First name<input value={form.firstName} onChange={update('firstName')} maxLength="80" required /></label>
          <label>Last name<input value={form.lastName} onChange={update('lastName')} maxLength="80" required /></label>
        </div>
        <div className="form-row">
          <label>Email<input type="email" value={form.email} onChange={update('email')} maxLength="160" placeholder="guest@example.com" /></label>
          <label>Phone<input value={form.phone} onChange={update('phone')} maxLength="30" placeholder="+84 …" /></label>
        </div>
        <div className="form-row">
          <label>Identity number<input value={form.identityNumber} onChange={update('identityNumber')} maxLength="50" placeholder="CCCD / Passport" /></label>
          <label>Nationality<input value={form.nationality} onChange={update('nationality')} maxLength="80" placeholder="Vietnam" /></label>
        </div>
        <div className="form-row">
          <label>Date of birth<input type="date" value={form.dateOfBirth} onChange={update('dateOfBirth')} /></label>
          <label>Address<input value={form.address} onChange={update('address')} maxLength="300" placeholder="City, country" /></label>
        </div>
        <label>Notes<textarea value={form.notes} onChange={update('notes')} maxLength="1000" placeholder="Preferences, allergies, special requests" /></label>
        <div className="form-actions">
          <button className="secondary-button" type="button" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : form.id ? 'Save guest' : 'Create guest'}</button>
        </div>
      </form>
    </div>
  </div>;
}
