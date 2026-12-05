import { useEffect, useMemo, useRef, useState } from 'react';
import { roomApi, roomTypeApi } from '../../app/api.js';
import { DeleteConfirmModal } from './DeleteConfirmModal.jsx';

const statusLabels = {
  AVAILABLE: 'Available',
  OCCUPIED: 'Occupied',
  RESERVED: 'Reserved',
  CLEANING: 'Cleaning',
  MAINTENANCE: 'Maintenance',
  OUT_OF_SERVICE: 'Out of service',
};

const GROUP_BY_ROOM_TYPE = 'ROOM_TYPE';
const GROUP_BY_FLOOR = 'FLOOR';

function numericRoomNumber(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return Number.MAX_SAFE_INTEGER;
  const number = Number(digits);
  return Number.isSafeInteger(number) ? number : Number.MAX_SAFE_INTEGER;
}

function compareRooms(first, second) {
  return (first.floor ?? 0) - (second.floor ?? 0)
    || numericRoomNumber(first.roomNumber) - numericRoomNumber(second.roomNumber)
    || first.roomNumber.localeCompare(second.roomNumber);
}

function sortRooms(rooms) {
  return [...rooms].sort(compareRooms);
}

export function Rooms({ onNotice }) {
  const [rooms, setRooms] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isBulkOpen, setBulkOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [editingRoom, setEditingRoom] = useState(null);
  const [deleteConfirmRoom, setDeleteConfirmRoom] = useState(null);
  const [deletingRoomId, setDeletingRoomId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [floorFilter, setFloorFilter] = useState('ALL');
  const [groupBy, setGroupBy] = useState(GROUP_BY_ROOM_TYPE);

  async function loadRooms() {
    setLoading(true);
    try {
      const [roomData, roomTypeData] = await Promise.all([roomApi.list(), roomTypeApi.list()]);
      setRooms(sortRooms(roomData || []));
      setRoomTypes(roomTypeData || []);
    } catch (error) {
      onNotice?.(error.message || 'Could not load rooms.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRooms();
  }, []);

  useEffect(() => {
    if (!isFormOpen && !isBulkOpen && !selectedRoom && !editingRoom && !deleteConfirmRoom) return undefined;
    function handleKeyDown(event) {
      if (event.key !== 'Escape' || deletingRoomId || saving) return;
      if (deleteConfirmRoom) setDeleteConfirmRoom(null);
      else if (editingRoom) setEditingRoom(null);
      else if (selectedRoom) setSelectedRoom(null);
      else if (isBulkOpen) setBulkOpen(false);
      else setFormOpen(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFormOpen, isBulkOpen, selectedRoom, editingRoom, deleteConfirmRoom, deletingRoomId, saving]);

  const floors = useMemo(() => [...new Set(rooms.map((room) => room.floor))].sort((first, second) => first - second), [rooms]);

  const floorSummary = useMemo(() => floors.map((floor) => {
    const floorRooms = rooms.filter((room) => room.floor === floor);
    return {
      floor,
      total: floorRooms.length,
      available: floorRooms.filter((room) => room.status === 'AVAILABLE').length,
    };
  }), [floors, rooms]);

  const filteredRooms = useMemo(() => {
    const query = search.trim().toLowerCase();
    return sortRooms(rooms.filter((room) => {
      if (floorFilter !== 'ALL' && room.floor !== Number(floorFilter)) return false;
      if (!query) return true;
      return [room.roomNumber, room.roomTypeName, room.notes]
        .some((value) => value && String(value).toLowerCase().includes(query));
    }));
  }, [rooms, search, floorFilter]);

  const groups = useMemo(() => {
    if (groupBy === GROUP_BY_FLOOR) {
      const byFloor = new Map();
      filteredRooms.forEach((room) => {
        if (!byFloor.has(room.floor)) byFloor.set(room.floor, []);
        byFloor.get(room.floor).push(room);
      });
      return [...byFloor.entries()]
        .sort(([first], [second]) => first - second)
        .map(([floor, floorRooms]) => ({
          id: `floor-${floor}`,
          eyebrow: 'Floor',
          name: `Floor ${floor}`,
          rooms: floorRooms,
        }));
    }

    const grouped = roomTypes.map((roomType) => ({
      id: `type-${roomType.id}`,
      eyebrow: 'Room type',
      name: roomType.name,
      rooms: filteredRooms.filter((room) => room.roomTypeId === roomType.id),
    })).filter((group) => group.rooms.length);

    const unlinkedRooms = filteredRooms.filter((room) => !roomTypes.some((roomType) => roomType.id === room.roomTypeId));
    if (unlinkedRooms.length) {
      grouped.push({ id: 'unlinked', eyebrow: 'Other', name: 'Other rooms', rooms: unlinkedRooms });
    }
    return grouped;
  }, [groupBy, roomTypes, filteredRooms]);

  const availableTotal = rooms.filter((room) => room.status === 'AVAILABLE').length;

  async function createRoom(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const saved = await roomApi.create(new FormData(event.currentTarget));
      setRooms((current) => sortRooms([...current, saved]));
      setFormOpen(false);
      onNotice?.('Room added.');
    } catch (error) {
      onNotice?.(error.message || 'Could not add room.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function bulkCreateRooms(payload) {
    setSaving(true);
    try {
      const created = await roomApi.bulkCreate(payload);
      setRooms((current) => sortRooms([...current, ...(created || [])]));
      setBulkOpen(false);
      onNotice?.(`${created?.length || 0} rooms created.`);
    } catch (error) {
      onNotice?.(error.message || 'Could not create rooms.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function updateRoom(payload) {
    setSaving(true);
    try {
      const saved = await roomApi.update(editingRoom.id, payload);
      setRooms((current) => sortRooms(current.map((item) => item.id === saved.id ? saved : item)));
      setEditingRoom(null);
      setSelectedRoom(saved);
      onNotice?.('Room updated.');
    } catch (error) {
      onNotice?.(error.message || 'Could not update room.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function removeRoom(room) {
    setDeletingRoomId(room.id);
    try {
      await roomApi.delete(room.id);
      setRooms((current) => current.filter((item) => item.id !== room.id));
      setDeleteConfirmRoom(null);
      setSelectedRoom(null);
      onNotice?.(`Room ${room.roomNumber} deleted.`);
    } catch (error) {
      onNotice?.(error.message || 'Could not delete room.', 'error');
    } finally {
      setDeletingRoomId(null);
    }
  }

  async function changeRoomStatus(room, status) {
    const saved = await roomApi.updateStatus(room.id, status);
    setRooms((current) => current.map((item) => item.id === saved.id ? saved : item));
    setSelectedRoom(saved);
    onNotice?.(`Room ${saved.roomNumber} status updated.`);
    return saved;
  }

  function applyRoomUpdate(updated) {
    setRooms((current) => sortRooms(current.map((item) => item.id === updated.id ? updated : item)));
    setSelectedRoom(updated);
  }

  return <>
    <div className="page-heading rooms-heading">
      <div>
        <p className="eyebrow">Room inventory</p>
        <h1>Room management</h1>
        <p>Manage rooms by floor, room type and quantity.</p>
      </div>
      <div className="heading-actions">
        <button className="secondary-button" type="button" onClick={() => setBulkOpen(true)} disabled={!roomTypes.length}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h10" /></svg> Add multiple
        </button>
        <button className="primary-button" type="button" onClick={() => setFormOpen(true)} disabled={!roomTypes.length}>
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg> Add room
        </button>
      </div>
    </div>

    <div className="room-toolbar panel">
      <label className="search-box">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search room number, type or notes" aria-label="Search rooms" />
      </label>
      <div className="toolbar-actions">
        <select className="filter-button" value={groupBy} onChange={(event) => setGroupBy(event.target.value)} aria-label="Group rooms">
          <option value={GROUP_BY_ROOM_TYPE}>Group by room type</option>
          <option value={GROUP_BY_FLOOR}>Group by floor</option>
        </select>
        <select className="filter-button" value={floorFilter} onChange={(event) => setFloorFilter(event.target.value)} aria-label="Filter by floor">
          <option value="ALL">All floors</option>
          {floors.map((floor) => <option value={floor} key={floor}>Floor {floor}</option>)}
        </select>
      </div>
    </div>

    <div className="room-floor-bar" aria-label="Rooms by floor">
      <button className={`floor-chip ${floorFilter === 'ALL' ? 'is-active' : ''}`} type="button" onClick={() => setFloorFilter('ALL')}>
        <span>All floors</span>
        <strong>{rooms.length}</strong>
        <small>{availableTotal} available</small>
      </button>
      {floorSummary.map(({ floor, total, available }) => <button
        className={`floor-chip ${floorFilter === String(floor) ? 'is-active' : ''}`}
        type="button"
        key={floor}
        onClick={() => setFloorFilter(String(floor))}
      >
        <span>Floor {floor}</span>
        <strong>{total}</strong>
        <small>{available} available</small>
      </button>)}
    </div>

    {loading ? <p className="rooms-empty">Loading rooms…</p> : !rooms.length ? <section className="panel rooms-empty">
      <span>⌂</span>
      <h2>No rooms yet</h2>
      <p>{roomTypes.length ? 'Add a room or create multiple rooms for a floor.' : 'Create a room type first, then add rooms to your inventory.'}</p>
    </section> : !groups.length ? <section className="panel rooms-empty">
      <span>⌂</span>
      <h2>No rooms match</h2>
      <p>Try a different search or floor filter.</p>
    </section> : <div className="room-groups">
      {groups.map((group) => <section className="room-group" key={group.id}>
        <div className="room-group-heading">
          <div><p className="eyebrow">{group.eyebrow}</p><h2>{group.name}</h2></div>
          <span>{group.rooms.length} rooms</span>
        </div>
        <div className="room-card-grid">{group.rooms.map((room) => <RoomCard key={room.id} room={room} onOpen={() => setSelectedRoom(room)} />)}</div>
      </section>)}
    </div>}

    {isFormOpen && <RoomModal roomTypes={roomTypes} saving={saving} onClose={() => !saving && setFormOpen(false)} onSubmit={createRoom} />}
    {isBulkOpen && <BulkRoomModal roomTypes={roomTypes} saving={saving} onClose={() => !saving && setBulkOpen(false)} onSubmit={bulkCreateRooms} />}
    {selectedRoom && <RoomDetailsModal
      room={selectedRoom}
      onClose={() => setSelectedRoom(null)}
      onEdit={() => { setEditingRoom(selectedRoom); setSelectedRoom(null); }}
      onDelete={() => setDeleteConfirmRoom(selectedRoom)}
      onStatusChange={(status) => changeRoomStatus(selectedRoom, status)}
      onRoomUpdated={applyRoomUpdate}
    />}
    {editingRoom && <RoomEditModal room={editingRoom} roomTypes={roomTypes} saving={saving} onClose={() => !saving && setEditingRoom(null)} onSubmit={updateRoom} />}
    {deleteConfirmRoom && <DeleteConfirmModal entityLabel="Room" itemName={`room ${deleteConfirmRoom.roomNumber}`} itemDetails={`${deleteConfirmRoom.roomTypeName} · Floor ${deleteConfirmRoom.floor}`} description="This action permanently removes this room and cannot be undone." warning="Deletion is blocked when this room is linked to a reservation." dialogId="delete-room" isDeleting={deletingRoomId === deleteConfirmRoom.id} onClose={() => setDeleteConfirmRoom(null)} onConfirm={() => removeRoom(deleteConfirmRoom)} />}
  </>;
}

function RoomCard({ room, onOpen }) {
  const photoCount = room.photos?.length || 0;
  return <article className="room-card" role="button" tabIndex="0" aria-label={`View room ${room.roomNumber}`} onClick={onOpen} onKeyDown={(event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen();
    }
  }}>
    <div className={`room-card-gallery room-card-gallery-${Math.min(photoCount, 3)}`}>
      {photoCount ? room.photos.map((photo) => <RoomImage key={photo.id} room={room} photo={photo} />) : <div className="room-card-no-image"><span>⌂</span><small>No image</small></div>}
    </div>
    <div className="room-card-body">
      <div className="room-card-top"><div><p className="eyebrow">Room</p><h3>{room.roomNumber}</h3></div><span className={`room-status room-status-${room.status.toLowerCase()}`}>{statusLabels[room.status] || room.status}</span></div>
      <div className="room-card-meta"><span>Floor {room.floor}</span><span>{room.photos?.length || 0} photos</span></div>
      {room.notes && <p className="room-card-notes">{room.notes}</p>}
    </div>
  </article>;
}

function RoomImage({ room, photo, className = 'room-card-image', loadingClassName = 'room-card-image-loading' }) {
  const [source, setSource] = useState(null);

  useEffect(() => {
    let active = true;
    let objectUrl;
    roomApi.image(room.id, photo.id)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) setSource(objectUrl);
      })
      .catch(() => setSource(null));
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [room.id, photo.id]);

  return source ? <img className={className} src={source} alt={`${room.roomNumber} - ${photo.originalFilename || 'room image'}`} /> : <div className={loadingClassName} />;
}

function RoomDetailsModal({ room, onClose, onEdit, onDelete, onStatusChange, onRoomUpdated }) {
  const photoCount = room.photos?.length || 0;
  const [activeIndex, setActiveIndex] = useState(0);
  const [nextStatus, setNextStatus] = useState(room.status);
  const [isSavingStatus, setSavingStatus] = useState(false);
  const [isUploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);
  const activePhoto = room.photos?.[activeIndex];
  const thumbnailStart = Math.min(Math.max(activeIndex - 2, 0), Math.max(photoCount - 5, 0));
  const thumbnails = room.photos?.slice(thumbnailStart, thumbnailStart + 5) || [];

  useEffect(() => {
    setNextStatus(room.status);
  }, [room.id, room.status]);

  useEffect(() => {
    setActiveIndex((current) => Math.min(current, Math.max(photoCount - 1, 0)));
  }, [photoCount]);

  async function saveStatus() {
    setSavingStatus(true);
    try {
      await onStatusChange(nextStatus);
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleUpload(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    setUploading(true);
    setUploadError('');
    try {
      const formData = new FormData();
      files.forEach((file) => formData.append('images', file));
      const updated = await roomApi.addImages(room.id, formData);
      onRoomUpdated?.(updated);
    } catch (error) {
      setUploadError(error.message || 'Could not upload room images.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDeletePhoto() {
    if (!activePhoto) return;
    setUploading(true);
    setUploadError('');
    try {
      const updated = await roomApi.deleteImage(room.id, activePhoto.id);
      onRoomUpdated?.(updated);
    } catch (error) {
      setUploadError(error.message || 'Could not delete room image.');
    } finally {
      setUploading(false);
    }
  }

  function movePhoto(step) {
    setActiveIndex((current) => (current + step + photoCount) % photoCount);
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="room-details-modal" role="dialog" aria-modal="true" aria-labelledby="room-details-title">
      <div className="modal-heading"><div><p className="eyebrow">Room details</p><h2 id="room-details-title">Room {room.roomNumber}</h2><p>{room.roomTypeName}</p></div><button className="close-button" type="button" onClick={onClose} aria-label="Close"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m6 6 12 12M18 6 6 18" /></svg></button></div>
      <div className="room-details-content">
        <div className="room-details-album">
          <div className="room-details-main">
            {activePhoto ? <RoomImage key={activePhoto.id} room={room} photo={activePhoto} className="room-details-main-image" loadingClassName="room-details-main-loading" /> : <div className="room-details-no-image"><span>⌂</span><p>No room images</p></div>}
            {photoCount > 1 && <><button className="room-details-nav room-details-nav-prev" type="button" onClick={() => movePhoto(-1)} aria-label="Previous image">‹</button><button className="room-details-nav room-details-nav-next" type="button" onClick={() => movePhoto(1)} aria-label="Next image">›</button></>}
          </div>
          {photoCount > 1 && <div className="room-details-thumbnails" aria-label="Room image gallery">{thumbnails.map((photo, index) => {
            const actualIndex = thumbnailStart + index;
            return <button className={`room-details-thumbnail ${actualIndex === activeIndex ? 'is-active' : ''}`} type="button" key={photo.id} onClick={() => setActiveIndex(actualIndex)} aria-label={`View image ${actualIndex + 1}`}><RoomImage room={room} photo={photo} className="room-details-thumbnail-image" loadingClassName="room-details-thumbnail-loading" /></button>;
          })}</div>}
          {photoCount > 5 && <p className="room-details-photo-count">Showing image {activeIndex + 1} of {photoCount}</p>}
        </div>
        <div className="room-details-info">
          <div className="room-details-status"><span className={`room-status room-status-${room.status.toLowerCase()}`}>{statusLabels[room.status] || room.status}</span><span>{photoCount} photos</span></div>
          <dl className="room-details-list">
            <div><dt>Room ID</dt><dd>{room.id}</dd></div>
            <div><dt>Room number</dt><dd>{room.roomNumber}</dd></div>
            <div><dt>Room type</dt><dd>{room.roomTypeName}</dd></div>
            <div><dt>Floor</dt><dd>{room.floor}</dd></div>
            <div><dt>Status</dt><dd>{statusLabels[room.status] || room.status}</dd></div>
          </dl>
          {room.notes && <div className="room-details-notes"><span>Notes</span><p>{room.notes}</p></div>}
          <div className="room-status-editor">
            <label>Room status<select value={nextStatus} onChange={(event) => setNextStatus(event.target.value)} disabled={isSavingStatus}>
              {Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select></label>
            <button className="secondary-button" type="button" onClick={saveStatus} disabled={isSavingStatus || nextStatus === room.status}>{isSavingStatus ? 'Saving…' : 'Update status'}</button>
          </div>
          <div className="room-status-editor">
            <label>Room images<span className="field-hint">{photoCount}/10 images</span></label>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" multiple hidden onChange={handleUpload} />
            <button className="secondary-button" type="button" onClick={() => fileInputRef.current?.click()} disabled={isUploading || photoCount >= 10}>{isUploading ? 'Uploading…' : 'Add images'}</button>
            <button className="secondary-button" type="button" onClick={handleDeletePhoto} disabled={isUploading || !activePhoto}>Delete current</button>
          </div>
          {uploadError && <p className="field-hint" style={{ color: '#a7625d' }}>{uploadError}</p>}
          <div className="room-details-actions">
            <button className="secondary-button" type="button" onClick={onEdit}>Edit room</button>
            <button className="danger-button" type="button" onClick={() => onDelete(room)}>Delete room</button>
          </div>
        </div>
      </div>
    </div>
  </div>;
}

function RoomModal({ roomTypes, saving, onClose, onSubmit }) {
  const [previews, setPreviews] = useState([]);

  useEffect(() => () => {
    previews.forEach((preview) => URL.revokeObjectURL(preview.url));
  }, [previews]);

  function handleImageChange(event) {
    const files = Array.from(event.target.files || []);
    setPreviews(files.map((file) => ({
      name: file.name,
      url: URL.createObjectURL(file),
    })));
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="account-modal wide-modal room-form-modal" role="dialog" aria-modal="true" aria-labelledby="room-modal-title">
      <div className="modal-heading"><div><p className="eyebrow">Room inventory</p><h2 id="room-modal-title">Add room</h2><p>Add a room number, room type and room images.</p></div><button className="close-button" type="button" onClick={onClose} aria-label="Close"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m6 6 12 12M18 6 6 18" /></svg></button></div>
      {!roomTypes.length ? <div className="room-modal-empty"><p>Create a room type before adding a room.</p><button className="secondary-button" type="button" onClick={onClose}>Close</button></div> : <form className="account-form" onSubmit={onSubmit}>
        <div className="room-form-layout">
          <div className="room-form-fields">
            <div className="form-row"><label>Room number<input name="roomNumber" placeholder="101" maxLength="20" required /></label><label>Floor<input name="floor" type="number" min="0" step="1" placeholder="1" required /></label></div>
            <label>Room type<select name="roomTypeId" defaultValue="" required><option value="" disabled>Select room type</option>{roomTypes.map((roomType) => <option value={roomType.id} key={roomType.id}>{roomType.name}</option>)}</select></label>
            <label>Status<select name="status" defaultValue="AVAILABLE"><option value="AVAILABLE">Available</option><option value="CLEANING">Cleaning</option><option value="MAINTENANCE">Maintenance</option><option value="OUT_OF_SERVICE">Out of service</option></select></label>
            <label>Notes<textarea name="notes" placeholder="Optional room notes" maxLength="500" /></label>
          </div>
          <div className="room-form-media">
            <label className={`room-image-upload ${previews.length ? 'has-files' : ''}`.trim()}>
              <input name="images" type="file" accept="image/jpeg,image/png,image/gif,image/webp" multiple onChange={handleImageChange} />
              <span className="room-image-upload-icon" aria-hidden="true">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 15-5-5L5 20" /></svg>
              </span>
              <span className="room-image-upload-copy">
                <strong>{previews.length ? `${previews.length} image${previews.length === 1 ? '' : 's'} selected` : 'Choose room images'}</strong>
                <small>{previews.length ? 'Click to replace the current selection' : 'JPEG, PNG, GIF or WebP · max 100 MB per request'}</small>
              </span>
              <span className="room-image-upload-button">{previews.length ? 'Change' : 'Browse'}</span>
            </label>
            {previews.length ? <div className="room-image-previews" aria-label="Selected room images">
              {previews.map((preview) => <figure className="room-image-preview" key={preview.url}>
                <img src={preview.url} alt={preview.name} />
                <figcaption title={preview.name}>{preview.name}</figcaption>
              </figure>)}
            </div> : <div className="room-image-placeholder"><span>⌂</span><p>Preview selected images here</p></div>}
          </div>
        </div>
        <div className="form-actions"><button className="secondary-button" type="button" onClick={onClose} disabled={saving}>Cancel</button><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save room'}</button></div>
      </form>}
    </div>
  </div>;
}

function BulkRoomModal({ roomTypes, saving, onClose, onSubmit }) {
  const [roomTypeId, setRoomTypeId] = useState(roomTypes[0]?.id || '');
  const [floor, setFloor] = useState('1');
  const [quantity, setQuantity] = useState('5');
  const [startNumber, setStartNumber] = useState('');
  const [status, setStatus] = useState('AVAILABLE');
  const [notes, setNotes] = useState('');

  const previewStart = startNumber
    ? Number(startNumber)
    : Math.max(1, Number(floor || 0) * 100 + 1);
  const previewEnd = previewStart + Math.max(1, Number(quantity || 1)) - 1;

  function submit(event) {
    event.preventDefault();
    onSubmit({
      roomTypeId: Number(roomTypeId),
      floor: Number(floor),
      quantity: Number(quantity),
      startNumber: startNumber ? Number(startNumber) : null,
      status,
      notes,
    });
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="bulk-room-title">
      <div className="modal-heading"><div><p className="eyebrow">Room inventory</p><h2 id="bulk-room-title">Add multiple rooms</h2><p>Create a consecutive block of rooms for one floor and room type.</p></div><button className="close-button" type="button" onClick={onClose} aria-label="Close"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m6 6 12 12M18 6 6 18" /></svg></button></div>
      {!roomTypes.length ? <div className="room-modal-empty"><p>Create a room type before adding rooms.</p><button className="secondary-button" type="button" onClick={onClose}>Close</button></div> : <form className="account-form" onSubmit={submit}>
        <label>Room type<select value={roomTypeId} onChange={(event) => setRoomTypeId(event.target.value)} required>
          {roomTypes.map((roomType) => <option value={roomType.id} key={roomType.id}>{roomType.name}</option>)}
        </select></label>
        <div className="form-row">
          <label>Floor<input type="number" min="0" step="1" value={floor} onChange={(event) => setFloor(event.target.value)} required /></label>
          <label>Quantity<input type="number" min="1" max="200" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required /></label>
        </div>
        <label>Start number <span className="field-hint">Optional</span><input type="number" min="1" step="1" value={startNumber} onChange={(event) => setStartNumber(event.target.value)} placeholder={`Auto: ${Math.max(1, Number(floor || 0) * 100 + 1)}`} /></label>
        <p className="room-form-hint">Leave start number blank to begin from the floor prefix. Existing room numbers are skipped automatically.</p>
        <div className="room-number-preview"><span>Room numbers</span><strong>{previewStart} – {previewEnd}</strong></div>
        <div className="form-row">
          <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="AVAILABLE">Available</option>
            <option value="CLEANING">Cleaning</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="OUT_OF_SERVICE">Out of service</option>
          </select></label>
          <label>Notes<input value={notes} onChange={(event) => setNotes(event.target.value)} maxLength="500" placeholder="Optional note for all rooms" /></label>
        </div>
        <div className="form-actions"><button className="secondary-button" type="button" onClick={onClose} disabled={saving}>Cancel</button><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Creating…' : `Create ${quantity || 1} rooms`}</button></div>
      </form>}
    </div>
  </div>;
}

function RoomEditModal({ room, roomTypes, saving, onClose, onSubmit }) {
  const [form, setForm] = useState({
    roomNumber: room.roomNumber || '',
    floor: room.floor ?? 0,
    roomTypeId: room.roomTypeId || '',
    status: room.status || 'AVAILABLE',
    notes: room.notes || '',
  });
  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  function submit(event) {
    event.preventDefault();
    onSubmit({
      roomNumber: form.roomNumber,
      floor: Number(form.floor),
      roomTypeId: Number(form.roomTypeId),
      status: form.status,
      notes: form.notes,
    });
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="room-edit-title">
      <div className="modal-heading"><div><p className="eyebrow">Room inventory</p><h2 id="room-edit-title">Edit room</h2><p>Update the room number, floor, type and status.</p></div><button className="close-button" type="button" onClick={onClose} aria-label="Close"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m6 6 12 12M18 6 6 18" /></svg></button></div>
      <form className="account-form" onSubmit={submit}>
        <div className="form-row">
          <label>Room number<input value={form.roomNumber} onChange={update('roomNumber')} maxLength="20" required /></label>
          <label>Floor<input type="number" min="0" step="1" value={form.floor} onChange={update('floor')} required /></label>
        </div>
        <label>Room type<select value={form.roomTypeId} onChange={update('roomTypeId')} required>
          {roomTypes.map((roomType) => <option value={roomType.id} key={roomType.id}>{roomType.name}</option>)}
        </select></label>
        <label>Status<select value={form.status} onChange={update('status')}>
          {Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select></label>
        <label>Notes<textarea value={form.notes} onChange={update('notes')} maxLength="500" placeholder="Optional room notes" /></label>
        <div className="form-actions"><button className="secondary-button" type="button" onClick={onClose} disabled={saving}>Cancel</button><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>
      </form>
    </div>
  </div>;
}
