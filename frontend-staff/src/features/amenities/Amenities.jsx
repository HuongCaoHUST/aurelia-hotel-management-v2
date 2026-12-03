import { useEffect, useMemo, useState } from 'react';
import { amenityApi } from '../../app/api.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';

const emptyGroup = { name: '', description: '', active: true };
const emptyAmenity = { name: '', icon: '', description: '', status: 'ACTIVE', groupId: '' };

const statusLabels = {
  ACTIVE: 'Active',
  MAINTENANCE: 'Maintenance',
  INACTIVE: 'Inactive',
};

const AMENITY_ICON_PATHS = {
  sparkle: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  refresh: <><path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4" /></>,
  edit: <><path d="m4 16 9.5-9.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /><path d="m14 7 3 3" /></>,
  trash: <><path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l-1-14M9 7V4h6v3" /></>,
  pause: <><path d="M8 5v14M16 5v14" /></>,
  play: <path d="m8 5 11 7-11 7V5Z" />,
  close: <><path d="m6 6 12 12M18 6 6 18" /></>,
  check: <><path d="m5 12 4 4L19 6" /><circle cx="12" cy="12" r="9" /></>,
  wifi: <><path d="M5 12.5a10 10 0 0 1 14 0" /><path d="M8.5 16a5 5 0 0 1 7 0" /><circle cx="12" cy="19" r="1" /></>,
  ac: <><rect x="3" y="5" width="18" height="7" rx="2" /><path d="M7 16c0 1 1 2 2 2M12 16c0 1.5 1 2.5 2.5 2.5M17 16c0 1 .7 1.7 1.7 1.7" /></>,
  tv: <><rect x="3" y="5" width="18" height="12" rx="2" /><path d="M8 21h8M12 17v4" /></>,
  desk: <><path d="M4 9h16M6 9v11M18 9v11M4 14h16" /></>,
  safe: <><rect x="4" y="4" width="16" height="16" rx="2" /><circle cx="12" cy="12" r="3" /><path d="M12 9v1M12 14v1M9 12h1M14 12h1" /></>,
  dryer: <><path d="M4 7h12a4 4 0 0 1 0 8H4" /><path d="M4 7v8" /><path d="M8 15v5M12 15v3" /></>,
  bathrobe: <><path d="M8 4 5 20h14L16 4l-4 3-4-3Z" /><path d="M12 7v13" /></>,
  toiletries: <><path d="M8 3h8v4H8z" /><path d="M7 7h10v14H7z" /><path d="M10 10v2M14 10v2" /></>,
  bathtub: <><path d="M4 12h16v4a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-4Z" /><path d="M6 12V6a2 2 0 0 1 4 0" /><path d="M8 20v1M16 20v1" /></>,
  breakfast: <><path d="M4 11h16a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z" /><path d="M8 11V7h8v4" /><path d="M4 19h16" /></>,
  minibar: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M5 10h14M9 6h2M9 13h2" /></>,
  coffee: <><path d="M4 8h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Z" /><path d="M16 9h2a2 2 0 0 1 0 4h-2" /><path d="M7 3v2M11 3v2" /></>,
  service: <><path d="M4 18h16" /><path d="M6 18a6 6 0 0 1 12 0" /><circle cx="12" cy="8" r="2" /></>,
  shuttle: <><path d="M3 16V7h11v9" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></>,
  laundry: <><circle cx="12" cy="13" r="5" /><path d="M4 4h16v16H4z" /><path d="M8 7h.01M12 7h.01" /></>,
  parking: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M9 16V8h4a2 2 0 0 1 0 4H9" /></>,
  concierge: <><circle cx="12" cy="7" r="3" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /><path d="M12 14v3" /></>,
  pool: <><path d="M3 17c2 0 2-1 4-1s2 1 4 1 2-1 4-1 2 1 4 1M3 21c2 0 2-1 4-1s2 1 4 1 2-1 4-1 2 1 4 1" /><path d="M8 4v9M16 4v9M8 7h8" /></>,
  gym: <><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12" /></>,
  spa: <><path d="M12 3c2 3 2 5 0 7-2-2-2-4 0-7Z" /><path d="M5 11c3 0 5 1 7 4-3 0-5-1-7-4ZM19 11c-3 0-5 1-7 4 3 0 5-1 7-4Z" /><path d="M4 20c2-1 4-1 8-1s6 0 8 1" /></>,
  beach: <><circle cx="17" cy="6" r="2" /><path d="M3 19c2 0 3-1 5-1s3 1 5 1 3-1 5-1 3 1 3 1" /><path d="M8 15 5 9l7-3 3 6" /></>,
  pet: <><circle cx="7" cy="9" r="2" /><circle cx="12" cy="7" r="2" /><circle cx="17" cy="9" r="2" /><path d="M7 16c0-3 2-5 5-5s5 2 5 5c0 2-2 3-5 3s-5-1-5-3Z" /></>,
  balcony: <><path d="M4 11h16v9H4z" /><path d="M4 15h16" /><path d="M7 11V7h10v4" /><path d="M8 20v-5M12 20v-5M16 20v-5" /></>,
};

const AMENITY_ICON_OPTIONS = [
  { key: 'wifi', label: 'WiFi' },
  { key: 'ac', label: 'Air conditioning' },
  { key: 'tv', label: 'TV' },
  { key: 'desk', label: 'Work desk' },
  { key: 'safe', label: 'Safe' },
  { key: 'dryer', label: 'Hair dryer' },
  { key: 'bathrobe', label: 'Bathrobe' },
  { key: 'toiletries', label: 'Toiletries' },
  { key: 'bathtub', label: 'Bathtub' },
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'minibar', label: 'Minibar' },
  { key: 'coffee', label: 'Coffee & tea' },
  { key: 'service', label: 'Room service' },
  { key: 'shuttle', label: 'Airport shuttle' },
  { key: 'laundry', label: 'Laundry' },
  { key: 'parking', label: 'Parking' },
  { key: 'concierge', label: 'Concierge' },
  { key: 'pool', label: 'Pool' },
  { key: 'gym', label: 'Fitness center' },
  { key: 'spa', label: 'Spa' },
  { key: 'beach', label: 'Beach access' },
  { key: 'pet', label: 'Pet friendly' },
  { key: 'balcony', label: 'Balcony' },
];

function suggestAmenityIcon(name) {
  const value = String(name || '').toLowerCase();
  const mappings = [
    ['wifi', ['wifi', 'wi-fi', 'internet']],
    ['ac', ['air conditioning', 'air conditioner', 'điều hòa', 'dieu hoa', 'ac']],
    ['tv', ['tv', 'tivi', 'television']],
    ['desk', ['desk', 'work desk', 'bàn làm việc', 'ban lam viec']],
    ['safe', ['safe', 'két', 'ket']],
    ['dryer', ['hair dryer', 'máy sấy', 'may say']],
    ['bathrobe', ['bathrobe', 'áo choàng', 'ao choang']],
    ['toiletries', ['toiletries', 'đồ vệ sinh', 'do ve sinh']],
    ['bathtub', ['bathtub', 'bồn tắm', 'bon tam']],
    ['breakfast', ['breakfast', 'ăn sáng', 'an sang']],
    ['minibar', ['minibar', 'tủ lạnh', 'tu lanh']],
    ['coffee', ['coffee', 'tea', 'cà phê', 'ca phe', 'trà']],
    ['service', ['room service', 'dịch vụ phòng', 'dich vu phong']],
    ['shuttle', ['shuttle', 'airport', 'sân bay', 'san bay']],
    ['laundry', ['laundry', 'giặt', 'giat']],
    ['parking', ['parking', 'đỗ xe', 'do xe', 'bãi xe', 'bai xe']],
    ['concierge', ['concierge', 'lễ tân', 'le tan']],
    ['pool', ['pool', 'hồ bơi', 'ho boi', 'bể bơi', 'be boi']],
    ['gym', ['gym', 'fitness', 'phòng tập', 'phong tap']],
    ['spa', ['spa', 'massage']],
    ['beach', ['beach', 'bãi biển', 'bai bien', 'biển']],
    ['pet', ['pet', 'thú cưng', 'thu cung']],
    ['balcony', ['balcony', 'ban công', 'ban cong']],
  ];
  const found = mappings.find(([, keywords]) => keywords.some((keyword) => value.includes(keyword)));
  return found ? found[0] : '';
}

function AmenityIcon({ name, size = 17 }) {
  if (name && !AMENITY_ICON_PATHS[name] && String(name).length <= 4) {
    return <span className="amenity-emoji" style={{ fontSize: size }} aria-hidden="true">{name}</span>;
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{AMENITY_ICON_PATHS[name] || AMENITY_ICON_PATHS.sparkle}</svg>;
}

export function Amenities({ onNotice, canManage = false }) {
  const [groups, setGroups] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [groupSearch, setGroupSearch] = useState('');
  const [amenitySearch, setAmenitySearch] = useState('');
  const [groupForm, setGroupForm] = useState(null);
  const [amenityForm, setAmenityForm] = useState(null);
  const [updatingAmenityId, setUpdatingAmenityId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [groupData, amenityData] = await Promise.all([amenityApi.groups(), amenityApi.list()]);
      setGroups(groupData || []);
      setAmenities(amenityData || []);
    } catch (requestError) {
      const message = requestError.message || 'Unable to load amenities.';
      setError(message);
      onNotice?.(message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    setSelectedGroupId((current) => groups.some((group) => group.id === current) ? current : groups[0]?.id || null);
  }, [groups]);

  useEffect(() => {
    if (!groupForm && !amenityForm) return undefined;
    function handleKeyDown(event) {
      if (event.key !== 'Escape') return;
      if (amenityForm) setAmenityForm(null);
      else setGroupForm(null);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [groupForm, amenityForm]);

  const selectedGroup = groups.find((group) => group.id === selectedGroupId) || null;
  const visibleGroups = useMemo(() => {
    const query = groupSearch.trim().toLowerCase();
    if (!query) return groups;
    return groups.filter((group) => [group.name, group.description || ''].some((value) => value.toLowerCase().includes(query)));
  }, [groups, groupSearch]);
  const selectedGroupAmenities = useMemo(() => amenities.filter((amenity) => amenity.groupId === selectedGroupId), [amenities, selectedGroupId]);
  const visibleAmenities = useMemo(() => {
    const query = amenitySearch.trim().toLowerCase();
    if (!query) return selectedGroupAmenities;
    return selectedGroupAmenities.filter((amenity) => [amenity.name, amenity.description || '', amenity.icon || ''].some((value) => value.toLowerCase().includes(query)));
  }, [selectedGroupAmenities, amenitySearch]);
  const activeGroupCount = groups.filter((group) => group.active !== false).length;
  const activeGroupIds = new Set(groups.filter((group) => group.active !== false).map((group) => group.id));
  const activeAmenityCount = amenities.filter((amenity) => amenity.status === 'ACTIVE' && activeGroupIds.has(amenity.groupId)).length;

  async function seedDefaults() {
    if (!canManage) return;
    setSeeding(true);
    try {
      const result = await amenityApi.seedDefaults();
      await load();
      onNotice?.(result?.created
        ? `Added ${result.created} default amenities.`
        : 'All default amenities are already present.');
    } catch (requestError) {
      onNotice?.(requestError.message || 'Unable to add default amenities.', 'error');
    } finally {
      setSeeding(false);
    }
  }

  async function saveGroup(event) {
    event.preventDefault();
    if (!canManage) return;
    const payload = { name: groupForm.name, description: groupForm.description, active: groupForm.active };
    try {
      const saved = groupForm.id ? await amenityApi.updateGroup(groupForm.id, payload) : await amenityApi.createGroup(payload);
      setGroups((current) => (groupForm.id
        ? current.map((item) => item.id === saved.id ? saved : item)
        : [...current, saved].sort((first, second) => first.name.localeCompare(second.name))));
      setSelectedGroupId(saved.id);
      setGroupForm(null);
      onNotice?.('Amenity group saved.');
    } catch (requestError) {
      onNotice?.(requestError.message || 'Unable to save amenity group.', 'error');
    }
  }

  async function saveAmenity(event) {
    event.preventDefault();
    if (!canManage) return;
    const payload = { name: amenityForm.name, icon: amenityForm.icon, description: amenityForm.description, status: amenityForm.status, groupId: Number(amenityForm.groupId) };
    try {
      const saved = amenityForm.id ? await amenityApi.update(amenityForm.id, payload) : await amenityApi.create(payload);
      setAmenities((current) => (amenityForm.id
        ? current.map((item) => item.id === saved.id ? saved : item)
        : [...current, saved].sort((first, second) => first.name.localeCompare(second.name))));
      setSelectedGroupId(saved.groupId);
      setAmenityForm(null);
      onNotice?.('Amenity saved.');
    } catch (requestError) {
      onNotice?.(requestError.message || 'Unable to save amenity.', 'error');
    }
  }

  async function toggleGroup(group) {
    if (!canManage) return;
    try {
      const saved = await amenityApi.updateGroup(group.id, { name: group.name, description: group.description || '', active: group.active === false });
      setGroups((current) => current.map((item) => item.id === saved.id ? saved : item));
      if (!saved.active) {
        setAmenities((current) => current.map((amenity) => (
          amenity.groupId === saved.id ? { ...amenity, status: 'INACTIVE' } : amenity
        )));
      }
      onNotice?.(`Group ${saved.active ? 'activated' : 'deactivated'}.${!saved.active ? ' Services in this group were disabled.' : ''}`);
    } catch (requestError) {
      onNotice?.(requestError.message || 'Unable to update group status.', 'error');
    }
  }

  async function toggleAmenity(amenity) {
    if (!canManage) return;
    setUpdatingAmenityId(amenity.id);
    try {
      const saved = await amenityApi.update(amenity.id, { name: amenity.name, icon: amenity.icon || '', description: amenity.description || '', status: amenity.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE', groupId: amenity.groupId });
      setAmenities((current) => current.map((item) => item.id === saved.id ? saved : item));
      onNotice?.(`${saved.name} ${saved.status === 'ACTIVE' ? 'activated' : 'deactivated'}.`);
    } catch (requestError) {
      onNotice?.(requestError.message || 'Unable to update amenity status.', 'error');
    } finally {
      setUpdatingAmenityId(null);
    }
  }

  function requestDeleteGroup(group) {
    setDeleteTarget({ type: 'group', item: group });
  }

  function requestDeleteAmenity(amenity) {
    setDeleteTarget({ type: 'amenity', item: amenity });
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const { type, item } = deleteTarget;
    setDeleting(true);
    try {
      if (type === 'group') {
        await amenityApi.deleteGroup(item.id);
        setGroups((current) => current.filter((group) => group.id !== item.id));
        onNotice?.('Amenity group deleted.');
      } else {
        await amenityApi.delete(item.id);
        setAmenities((current) => current.filter((amenity) => amenity.id !== item.id));
        onNotice?.('Amenity deleted.');
      }
      setDeleteTarget(null);
    } catch (requestError) {
      onNotice?.(requestError.message || 'Unable to delete.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  function editGroup(group) {
    setGroupForm({ id: group.id, name: group.name, description: group.description || '', active: group.active !== false });
  }

  function editAmenity(amenity) {
    setAmenityForm({ id: amenity.id, name: amenity.name, icon: amenity.icon || '', description: amenity.description || '', status: amenity.status || 'ACTIVE', groupId: amenity.groupId });
  }

  if (loading) {
    return <div className="permissions-state"><span className="permissions-state-icon"><AmenityIcon name="refresh" size={20} /></span><h2>Loading amenities</h2><p>Reading amenity groups and services from the hotel database.</p></div>;
  }

  if (error) {
    return <div className="permissions-state permissions-state-error"><span className="permissions-state-icon"><AmenityIcon name="refresh" size={20} /></span><h2>Could not load amenities</h2><p>{error}</p><button className="secondary-button" type="button" onClick={load}><AmenityIcon name="refresh" size={16} /> Try again</button></div>;
  }

  return <>
    <div className="amenities-page">
    <div className="page-heading permissions-heading">
      <div><h1>Amenities</h1></div>
      <div className="heading-actions">
        {canManage && <button className="secondary-button" type="button" onClick={seedDefaults} disabled={seeding}><AmenityIcon name="sparkle" size={16} /> {seeding ? 'Adding…' : 'Add defaults'}</button>}
        {canManage && <button className="primary-button" type="button" onClick={() => setAmenityForm({ ...emptyAmenity, groupId: selectedGroupId || groups[0]?.id || '' })} disabled={!groups.length}><AmenityIcon name="plus" size={16} /> Add amenity</button>}
      </div>
    </div>

    <section className="permissions-overview" aria-label="Amenity overview">
      <article className="permissions-stat-card"><span className="permissions-stat-icon gold"><AmenityIcon name="sparkle" /></span><p>Active groups</p><strong>{activeGroupCount}</strong><small>{groups.length} groups in the database</small></article>
      <article className="permissions-stat-card"><span className="permissions-stat-icon teal"><AmenityIcon name="sparkle" /></span><p>Amenity catalog</p><strong>{amenities.length}</strong><small>Loaded from the API</small></article>
      <article className="permissions-stat-card"><span className="permissions-stat-icon blue"><AmenityIcon name="check" /></span><p>Active services</p><strong>{activeAmenityCount}</strong><small>{amenities.length ? Math.round((activeAmenityCount / amenities.length) * 100) : 0}% currently available</small></article>
    </section>

    {!groups.length ? <div className="panel permissions-state permissions-state-empty"><span className="permissions-state-icon"><AmenityIcon name="sparkle" size={20} /></span><h2>No amenity groups found</h2><p>Create the first group to start organizing hotel services.</p>{canManage && <button className="primary-button" type="button" onClick={() => setGroupForm({ ...emptyGroup })}><AmenityIcon name="plus" size={16} /> Create group</button>}</div> : <div className="permissions-layout amenities-permissions-layout">
      <section className="panel role-list-panel">
        <div className="permissions-panel-heading"><div><p className="eyebrow">Service catalog</p><h2>Amenity groups <span>{groups.length}</span></h2></div>{canManage && <button className="role-create-icon-button" type="button" onClick={() => setGroupForm({ ...emptyGroup })} aria-label="Create amenity group" title="Create amenity group"><AmenityIcon name="plus" size={17} /></button>}</div>
        <label className="permissions-search"><AmenityIcon name="search" size={16} /><input value={groupSearch} onChange={(event) => setGroupSearch(event.target.value)} placeholder="Search groups" aria-label="Search amenity groups" /></label>
        <div className="role-list">
          {visibleGroups.map((group) => {
            const count = amenities.filter((amenity) => amenity.groupId === group.id).length;
            return <div className={`role-list-item ${selectedGroupId === group.id ? 'is-selected' : ''} ${group.active === false ? 'amenity-group-list-item-is-disabled' : ''}`} key={group.id}>
              <button className="role-list-select" type="button" onClick={() => setSelectedGroupId(group.id)}><span className="role-avatar gold"><AmenityIcon name="sparkle" size={17} /></span><span className="role-list-copy"><strong>{group.name}</strong><small>{group.description || 'No description provided.'}</small></span><span className="role-list-count">{count}<small> services</small></span></button>
              {canManage && <span className="role-list-actions"><button className="role-card-action" type="button" onClick={() => editGroup(group)} aria-label={`Edit ${group.name}`} title={`Edit ${group.name}`}><AmenityIcon name="edit" size={14} /></button><button className="role-card-action" type="button" onClick={() => toggleGroup(group)} aria-label={`${group.active === false ? 'Activate' : 'Deactivate'} ${group.name}`} title={`${group.active === false ? 'Activate' : 'Deactivate'} ${group.name}`}><AmenityIcon name={group.active === false ? 'play' : 'pause'} size={14} /></button><button className="role-card-action is-danger" type="button" onClick={() => requestDeleteGroup(group)} disabled={count > 0} aria-label={`Delete ${group.name}`} title={count > 0 ? 'Remove services before deleting this group' : `Delete ${group.name}`}><AmenityIcon name="trash" size={14} /></button></span>}
            </div>;
          })}
          {!visibleGroups.length && <p className="permissions-empty-copy">No groups match your search.</p>}
        </div>
      </section>

      {selectedGroup && <section className="panel permission-matrix-panel">
        <div className="permission-matrix-header"><div className="permission-role-heading"><span className="role-avatar gold"><AmenityIcon name="sparkle" size={19} /></span><div><p className="eyebrow">Managing amenity group</p><h2>{selectedGroup.name}</h2><p>{selectedGroup.description || 'Services available to hotel guests.'}</p></div></div><div className="permission-role-summary"><strong>{selectedGroupAmenities.length}</strong><small>amenities in group</small></div></div>
        <div className="permission-toolbar"><label className="permissions-search"><AmenityIcon name="search" size={16} /><input value={amenitySearch} onChange={(event) => setAmenitySearch(event.target.value)} placeholder="Search amenities" aria-label="Search amenities" /></label>{canManage && <button className="secondary-button" type="button" onClick={() => setAmenityForm({ ...emptyAmenity, groupId: selectedGroup.id })}><AmenityIcon name="plus" size={16} /> Add amenity</button>}</div>
        <div className="permission-groups"><section className="permission-group"><div className="permission-group-heading amenities-group-heading"><div><span className="permission-group-icon"><AmenityIcon name="sparkle" size={16} /></span><div><h3>{selectedGroup.name} services</h3><p>{selectedGroupAmenities.length} amenities · {selectedGroup.active === false ? 'Group inactive' : 'Group active'}</p></div></div><span className={`pill ${selectedGroup.active === false ? 'suspended' : 'active'}`}>{selectedGroup.active === false ? 'Inactive' : 'Active'}</span></div><div className="permission-rows">
          {visibleAmenities.map((amenity) => {
            const isActive = amenity.status === 'ACTIVE';
            const groupActive = selectedGroup?.active !== false;
            return <div className={`permission-row amenity-permission-row ${isActive ? 'is-enabled' : ''}`} key={amenity.id}>
              <div className="amenity-permission-copy">
                <span className="amenity-icon"><AmenityIcon name={amenity.icon} size={17} /></span>
                <div className="permission-row-copy">
                  <strong>{amenity.name}</strong>
                  <p>{amenity.description || 'No description provided.'}</p>
                  <div className="amenity-row-meta">
                    <code>{statusLabels[amenity.status] || amenity.status}</code>
                    <small className="amenity-usage">{amenity.roomTypeCount > 0 ? `Used by ${amenity.roomTypeCount} room type(s)` : 'Not assigned to a room type'}</small>
                  </div>
                </div>
              </div>
              <div className="amenity-permission-actions">
                <span className={`pill ${amenity.status.toLowerCase()}`}>{statusLabels[amenity.status] || amenity.status}</span>
                {canManage && <button className={`permission-switch ${isActive ? 'is-on' : ''}`} type="button" role="switch" aria-checked={isActive} aria-label={`${isActive ? 'Disable' : 'Enable'} ${amenity.name}`} title={!groupActive ? 'Group is inactive' : undefined} onClick={() => toggleAmenity(amenity)} disabled={updatingAmenityId === amenity.id || !groupActive}><span /></button>}
                {canManage && <button className="role-card-action" type="button" onClick={() => editAmenity(amenity)} aria-label={`Edit ${amenity.name}`} title={`Edit ${amenity.name}`}><AmenityIcon name="edit" size={14} /></button>}
                {canManage && <button className="role-card-action is-danger" type="button" onClick={() => requestDeleteAmenity(amenity)} disabled={amenity.roomTypeCount > 0} aria-label={`Delete ${amenity.name}`} title={amenity.roomTypeCount > 0 ? 'Amenity is in use by a room type' : `Delete ${amenity.name}`}><AmenityIcon name="trash" size={14} /></button>}
              </div>
            </div>;
          })}
          {!visibleAmenities.length && <div className="permission-empty-state"><span><AmenityIcon name="search" size={21} /></span><h3>No amenities found</h3><p>{selectedGroupAmenities.length ? 'Try searching for a different amenity.' : 'Add the first amenity to this group.'}</p></div>}
        </div></section></div>
      </section>}
    </div>}
    </div>

    {groupForm && <GroupModal value={groupForm} onChange={setGroupForm} onClose={() => setGroupForm(null)} onSubmit={saveGroup} />}
    {amenityForm && <AmenityModal value={amenityForm} groups={groups} onChange={setAmenityForm} onClose={() => setAmenityForm(null)} onSubmit={saveAmenity} />}
    {deleteTarget && <ConfirmDialog
      title={deleteTarget.type === 'group' ? 'Delete amenity group?' : 'Delete amenity?'}
      description={deleteTarget.type === 'group'
        ? 'This permanently removes the amenity group. A group that still contains services cannot be deleted.'
        : 'This permanently removes this amenity from the catalog.'}
      details={<><strong>{deleteTarget.item.name}</strong><small>{deleteTarget.type === 'group'
        ? (deleteTarget.item.description || 'Amenity group')
        : (groups.find((group) => group.id === deleteTarget.item.groupId)?.name || 'Amenity')}</small></>}
      confirmLabel="Delete"
      cancelLabel="Cancel"
      tone="danger"
      icon="trash"
      busy={deleting}
      onConfirm={confirmDelete}
      onClose={() => !deleting && setDeleteTarget(null)}
    />}
  </>;
}

function GroupModal({ value, onChange, onClose, onSubmit }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="amenity-group-modal-title"><div className="modal-heading"><div><p className="eyebrow">Amenities</p><h2 id="amenity-group-modal-title">{value.id ? 'Edit amenity group' : 'Create amenity group'}</h2><p>Organize guest services into a clear catalog group.</p></div><button className="close-button" type="button" onClick={onClose} aria-label="Close"><AmenityIcon name="close" /></button></div><form className="account-form" onSubmit={onSubmit}><label>Group name<input value={value.name} onChange={(event) => onChange({ ...value, name: event.target.value })} placeholder="Wellness" maxLength="120" required /></label><label>Description<textarea value={value.description || ''} onChange={(event) => onChange({ ...value, description: event.target.value })} placeholder="Services related to wellness and relaxation." maxLength="500" /></label><label className="checkbox-field"><input type="checkbox" checked={value.active} onChange={(event) => onChange({ ...value, active: event.target.checked })} /> Active group</label><div className="form-actions"><button className="secondary-button" type="button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit">{value.id ? 'Save group' : 'Create group'}</button></div></form></div></div>;
}

function AmenityModal({ value, groups, onChange, onClose, onSubmit }) {
  function changeName(event) {
    const name = event.target.value;
    const suggested = suggestAmenityIcon(name);
    onChange({ ...value, name, icon: value.icon || suggested });
  }

  const selectedIcon = AMENITY_ICON_OPTIONS.find((option) => option.key === value.icon);

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="account-modal wide-modal" role="dialog" aria-modal="true" aria-labelledby="amenity-modal-title">
      <div className="modal-heading">
        <div><p className="eyebrow">Amenities</p><h2 id="amenity-modal-title">{value.id ? 'Edit amenity' : 'Create amenity'}</h2><p>Add a service and place it in the right amenity group.</p></div>
        <button className="close-button" type="button" onClick={onClose} aria-label="Close"><AmenityIcon name="close" /></button>
      </div>
      <form className="account-form" onSubmit={onSubmit}>
        <label>Amenity name<input value={value.name} onChange={changeName} placeholder="Airport transfer" maxLength="120" required /></label>
        <div className="form-row">
          <label>Group<select value={value.groupId} onChange={(event) => onChange({ ...value, groupId: event.target.value })} required><option value="" disabled>Select group</option>{groups.map((group) => <option value={group.id} key={group.id}>{group.name}</option>)}</select></label>
          <label>Status<select value={value.status} onChange={(event) => onChange({ ...value, status: event.target.value })}><option value="ACTIVE">Active</option><option value="MAINTENANCE">Maintenance</option><option value="INACTIVE">Inactive</option></select></label>
        </div>

        <div className="amenity-icon-field">
          <div className="amenity-icon-preview">
            <span className="amenity-icon-preview-mark"><AmenityIcon name={value.icon} size={22} /></span>
            <span><strong>{selectedIcon?.label || 'Custom icon'}</strong><small>Choose a symbol for guest-facing displays.</small></span>
          </div>
          <div className="amenity-icon-picker">
            <button type="button" className={!value.icon ? 'is-selected' : ''} onClick={() => onChange({ ...value, icon: '' })} title="No icon">—</button>
            {AMENITY_ICON_OPTIONS.map((option) => <button
              type="button"
              key={option.key}
              className={value.icon === option.key ? 'is-selected' : ''}
              onClick={() => onChange({ ...value, icon: option.key })}
              title={option.label}
              aria-label={option.label}
            ><AmenityIcon name={option.key} size={18} /></button>)}
          </div>
          <label className="amenity-icon-custom">Custom icon key or emoji<input value={value.icon || ''} onChange={(event) => onChange({ ...value, icon: event.target.value })} placeholder="e.g. pet, balcony, ✦" maxLength="80" /></label>
        </div>

        <label>Description<textarea value={value.description || ''} onChange={(event) => onChange({ ...value, description: event.target.value })} placeholder="Short description for staff and guest operations." maxLength="500" /></label>
        <div className="form-actions"><button className="secondary-button" type="button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit">{value.id ? 'Save amenity' : 'Create amenity'}</button></div>
      </form>
    </div>
  </div>;
}
