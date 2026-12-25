import { useEffect, useState } from 'react';
import { amenityApi, roomTypeApi } from '../../app/api.js';
import { Icon } from '../stage/Icon.jsx';
import { DeleteConfirmModal } from './DeleteConfirmModal.jsx';

const emptyRoomType = {
  name: '',
  description: '',
  basePrice: '',
  maxOccupancy: 2,
  sizeInSquareMeters: '',
  bedType: '',
  amenityIds: [],
};

export function RoomTypes({ onNotice }) {
  const [roomTypes, setRoomTypes] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [deleteConfirmRoomType, setDeleteConfirmRoomType] = useState(null);
  const [deletingRoomTypeId, setDeletingRoomTypeId] = useState(null);

  async function loadRoomTypes() {
    setLoading(true);
    try {
      const [roomTypeData, amenityData] = await Promise.all([roomTypeApi.list(), amenityApi.list()]);
      setRoomTypes(roomTypeData || []);
      setAmenities(amenityData || []);
    } catch (error) {
      onNotice(error.message || 'Could not load room types.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRoomTypes();
  }, []);

  useEffect(() => {
    if (!form && !deleteConfirmRoomType) return undefined;
    function handleKeyDown(event) {
      if (event.key !== 'Escape' || deletingRoomTypeId) return;
      if (deleteConfirmRoomType) setDeleteConfirmRoomType(null);
      else setForm(null);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [form, deleteConfirmRoomType, deletingRoomTypeId]);

  async function createRoomType(event) {
    event.preventDefault();
    try {
      const payload = {
        name: form.name,
        description: form.description,
        basePrice: Number(form.basePrice),
        maxOccupancy: Number(form.maxOccupancy),
        sizeInSquareMeters: form.sizeInSquareMeters ? Number(form.sizeInSquareMeters) : null,
        bedType: form.bedType,
        amenityIds: (form.amenityIds || []).map(Number),
      };
      const saved = form.id ? await roomTypeApi.update(form.id, payload) : await roomTypeApi.create(payload);
      setRoomTypes((current) => (form.id
        ? current.map((roomType) => roomType.id === saved.id ? saved : roomType)
        : [...current, saved]).sort((first, second) => first.name.localeCompare(second.name)));
      setForm(null);
      onNotice(form.id ? 'Room type updated.' : 'Room type added.');
    } catch (error) {
      onNotice(error.message || 'Could not add room type.', 'error');
    }
  }

  function editRoomType(roomType) {
    setForm({
      id: roomType.id,
      name: roomType.name,
      description: roomType.description || '',
      basePrice: roomType.basePrice,
      maxOccupancy: roomType.maxOccupancy,
      sizeInSquareMeters: roomType.sizeInSquareMeters || '',
      bedType: roomType.bedType || '',
      amenityIds: (roomType.amenities || []).map((amenity) => amenity.id),
    });
  }

  async function deleteRoomType(roomType) {
    setDeletingRoomTypeId(roomType.id);
    try {
      await roomTypeApi.delete(roomType.id);
      setRoomTypes((current) => current.filter((item) => item.id !== roomType.id));
      setDeleteConfirmRoomType(null);
      onNotice(`${roomType.name} deleted.`);
    } catch (error) {
      onNotice(error.message || 'Could not delete room type.', 'error');
    } finally {
      setDeletingRoomTypeId(null);
    }
  }

  function requestDeleteRoomType(roomType) {
    setDeleteConfirmRoomType(roomType);
  }

  return <>
    <div className="room-types-page">
    <div className="page-heading room-types-heading">
      <div>
        <h1>Room type management</h1>
      </div>
      <button className="primary-button" type="button" onClick={() => setForm({ ...emptyRoomType })}><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg> Add room type</button>
    </div>

    <section className="panel room-types-panel">
      <div className="panel-heading"><div><p className="eyebrow">Inventory</p><h2>Room types</h2></div><span className="room-type-count">{roomTypes.length} types</span></div>
      {loading ? <p className="room-type-empty">Loading room types…</p> : roomTypes.length ? <div className="room-type-table">
        <div className="room-type-row room-type-head"><span>Room type</span><span>Base price</span><span>Occupancy</span><span>Area</span><span>Rooms</span><span /></div>
        {roomTypes.map((roomType) => <div className="room-type-row" key={roomType.id}>
          <span>
            <strong>{roomType.name}</strong>
            <small>{roomType.bedType || 'Not updated'}{roomType.description ? ` · ${roomType.description}` : ''}</small>
            <span className="room-type-amenities">
              {(roomType.amenities || []).slice(0, 4).map((amenity) => <span className="amenity-chip" key={amenity.id}>{amenity.name}</span>)}
              {(roomType.amenities?.length || 0) > 4 && <span className="amenity-chip">+{(roomType.amenities?.length || 0) - 4}</span>}
              {!(roomType.amenities?.length) && <span className="amenity-chip is-muted">No amenities</span>}
            </span>
          </span>
          <span>{formatCurrency(roomType.basePrice)}</span>
          <span>{roomType.maxOccupancy} guests</span>
          <span>{roomType.sizeInSquareMeters ? `${roomType.sizeInSquareMeters} m²` : '—'}</span>
          <strong className="room-count-value">{roomType.roomCount}</strong>
          <RoomTypeActions onEdit={() => editRoomType(roomType)} onDelete={() => requestDeleteRoomType(roomType)} />
        </div>)}
      </div> : <div className="room-type-empty"><span>⌂</span><h3>No room types yet</h3><p>Add your first room type to start managing inventory.</p></div>}
    </section>
    </div>

    {form && <RoomTypeModal value={form} amenities={amenities} roomTypes={roomTypes} onChange={setForm} onClose={() => setForm(null)} onSubmit={createRoomType} />}
    {deleteConfirmRoomType && <DeleteConfirmModal entityLabel="Room type" itemName={deleteConfirmRoomType.name} itemDetails={`${deleteConfirmRoomType.roomCount} rooms · ${deleteConfirmRoomType.bedType || 'Bed type not updated'}`} description="This action permanently removes this room type and cannot be undone." warning="Deletion is blocked while rooms or reservation history still use this room type." dialogId="delete-room-type" isDeleting={deletingRoomTypeId === deleteConfirmRoomType.id} onClose={() => setDeleteConfirmRoomType(null)} onConfirm={() => deleteRoomType(deleteConfirmRoomType)} />}
  </>;
}

function formatCurrency(value) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value || 0);
}

function RoomTypeActions({ onEdit, onDelete }) {
  const [isOpen, setOpen] = useState(false);
  function closeOnBlur(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }

  return <div className="room-type-actions room-type-menu" onBlur={closeOnBlur} onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}>
    <button className="room-type-menu-button" type="button" aria-label="Room type actions" aria-haspopup="menu" aria-expanded={isOpen} onClick={() => setOpen((open) => !open)}><span className="room-type-menu-dots" aria-hidden="true"><span /><span /><span /></span></button>
    {isOpen && <div className="room-type-menu-dropdown" role="menu"><button type="button" role="menuitem" onClick={() => { setOpen(false); onEdit(); }}>Edit</button><button className="is-danger" type="button" role="menuitem" onClick={() => { setOpen(false); onDelete(); }}>Delete</button></div>}
  </div>;
}

function RoomTypeModal({ value, amenities = [], roomTypes = [], onChange, onClose, onSubmit }) {
  const [amenitySearch, setAmenitySearch] = useState('');
  const selectedIds = new Set(value.amenityIds || []);
  const selectedAmenities = amenities.filter((amenity) => selectedIds.has(amenity.id));
  const query = amenitySearch.trim().toLowerCase();
  const filteredAmenities = amenities.filter((amenity) => !query
    || amenity.name.toLowerCase().includes(query)
    || (amenity.groupName || '').toLowerCase().includes(query));
  const groupedAmenities = filteredAmenities.reduce((groups, amenity) => {
    const key = amenity.groupName || 'Other';
    if (!groups[key]) groups[key] = [];
    groups[key].push(amenity);
    return groups;
  }, {});
  const allVisibleSelected = filteredAmenities.length > 0
    && filteredAmenities.every((amenity) => selectedIds.has(amenity.id));
  const copySources = roomTypes.filter((roomType) => roomType.id !== value.id
    && (roomType.amenities?.length || 0) > 0);

  function setAmenityIds(nextIds) {
    onChange({ ...value, amenityIds: [...new Set(nextIds)] });
  }

  function toggleAmenity(id, checked) {
    setAmenityIds(checked
      ? [...(value.amenityIds || []), id]
      : (value.amenityIds || []).filter((item) => item !== id));
  }

  function toggleAllVisible(checked) {
    const visibleIds = filteredAmenities.map((amenity) => amenity.id);
    setAmenityIds(checked
      ? [...(value.amenityIds || []), ...visibleIds]
      : (value.amenityIds || []).filter((id) => !visibleIds.includes(id)));
  }

  function toggleGroup(groupAmenities, checked) {
    const groupIds = groupAmenities.map((amenity) => amenity.id);
    setAmenityIds(checked
      ? [...(value.amenityIds || []), ...groupIds]
      : (value.amenityIds || []).filter((id) => !groupIds.includes(id)));
  }

  function copyFrom(event) {
    const source = roomTypes.find((roomType) => roomType.id === Number(event.target.value));
    if (source) {
      setAmenityIds((source.amenities || []).map((amenity) => amenity.id));
    }
    event.target.value = '';
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="account-modal wide-modal room-type-modal" role="dialog" aria-modal="true" aria-labelledby="room-type-modal-title">
      <div className="modal-heading"><div><p className="eyebrow">Room inventory</p><h2 id="room-type-modal-title">{value.id ? 'Edit room type' : 'Add room type'}</h2><p>Enter the basic information and amenities for this room type.</p></div><button className="close-button" type="button" onClick={onClose} aria-label="Close"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m6 6 12 12M18 6 6 18" /></svg></button></div>
      <form className="account-form" onSubmit={onSubmit}>
        <label>Room type name<input value={value.name} onChange={(event) => onChange({ ...value, name: event.target.value })} placeholder="Deluxe room" maxLength="120" required /></label>
        <label>Description<textarea value={value.description} onChange={(event) => onChange({ ...value, description: event.target.value })} placeholder="Short room type description" maxLength="1500" /></label>
        <div className="form-row"><label>Base price<input type="number" value={value.basePrice} onChange={(event) => onChange({ ...value, basePrice: event.target.value })} min="0" step="1000" placeholder="1200000" required /></label><label>Max occupancy<input type="number" value={value.maxOccupancy} onChange={(event) => onChange({ ...value, maxOccupancy: event.target.value })} min="1" step="1" required /></label></div>
        <div className="form-row"><label>Area (m²)<input type="number" value={value.sizeInSquareMeters} onChange={(event) => onChange({ ...value, sizeInSquareMeters: event.target.value })} min="1" step="1" placeholder="32" /></label><label>Bed type<input value={value.bedType} onChange={(event) => onChange({ ...value, bedType: event.target.value })} maxLength="80" placeholder="King bed" /></label></div>

        <div className="amenity-picker">
          <div className="amenity-picker-toolbar">
            <label className="amenity-picker-search">
              <Icon name="search" size={15} />
              <input value={amenitySearch} onChange={(event) => setAmenitySearch(event.target.value)} placeholder="Search amenities or groups" />
            </label>
            <div className="amenity-picker-actions">
              <button type="button" className="link-button" onClick={() => toggleAllVisible(!allVisibleSelected)} disabled={!filteredAmenities.length}>{allVisibleSelected ? 'Clear visible' : 'Select visible'}</button>
              {selectedAmenities.length > 0 && <button type="button" className="link-button" onClick={() => setAmenityIds([])}>Clear all</button>}
            </div>
          </div>

          {copySources.length > 0 && <label className="amenity-copy">Copy from another room type
            <select defaultValue="" onChange={copyFrom}>
              <option value="">Choose a room type…</option>
              {copySources.map((roomType) => <option value={roomType.id} key={roomType.id}>{roomType.name} · {roomType.amenities.length} amenities</option>)}
            </select>
          </label>}

          {selectedAmenities.length ? <div className="amenity-selected">
            <span className="amenity-selected-label">{selectedAmenities.length} amenity(ies) selected</span>
            <div className="amenity-selected-chips">
              {selectedAmenities.map((amenity) => <button
                className="amenity-selected-chip"
                type="button"
                key={amenity.id}
                onClick={() => toggleAmenity(amenity.id, false)}
                title={`Remove ${amenity.name}`}
              >{amenity.name} <span>×</span></button>)}
            </div>
          </div> : <p className="field-hint">No amenities selected yet. Choose from the catalog below.</p>}

          <div className="amenity-picker-list">
            {Object.entries(groupedAmenities).map(([groupName, groupAmenities]) => {
              const groupSelected = groupAmenities.filter((amenity) => selectedIds.has(amenity.id)).length;
              const allGroupSelected = groupSelected === groupAmenities.length;
              return <div className="amenity-picker-group" key={groupName}>
                <div className="amenity-picker-group-head">
                  <div><strong>{groupName}</strong><small>{groupSelected}/{groupAmenities.length} selected</small></div>
                  <button className="amenity-group-toggle" type="button" onClick={() => toggleGroup(groupAmenities, !allGroupSelected)}>{allGroupSelected ? 'Clear group' : 'Select group'}</button>
                </div>
                <div className="amenity-picker-options">
                  {groupAmenities.map((amenity) => {
                    const checked = selectedIds.has(amenity.id);
                    const disabled = amenity.status !== 'ACTIVE' && !checked;
                    return <label className={`amenity-check ${checked ? 'is-checked' : ''} ${disabled ? 'is-disabled' : ''}`} key={amenity.id}>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={(event) => toggleAmenity(amenity.id, event.target.checked)}
                      />
                      <span>{amenity.name}{amenity.status !== 'ACTIVE' ? ` · ${amenity.status.toLowerCase()}` : ''}</span>
                    </label>;
                  })}
                </div>
              </div>;
            })}
            {!filteredAmenities.length && <p className="amenity-picker-empty">{amenities.length ? 'No amenities match your search.' : 'No amenities in the catalog yet. Add them in Amenities first.'}</p>}
          </div>
        </div>

        <div className="form-actions"><button className="secondary-button" type="button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit">{value.id ? 'Update room type' : 'Save room type'}</button></div>
      </form>
    </div>
  </div>;
}
