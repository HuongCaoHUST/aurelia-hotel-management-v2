import { useEffect, useState } from 'react';
import { hasAnyPermission, hasPermission, hasRole, amenityPermissions, chatPermissions, guestPermissions, housekeepingPermissions, paymentPermissions, reservationPermissions, settingsPermissions, staffPermissions } from '../../app/access.js';
import { accessApi, dashboardApi, staffApi } from '../../app/api.js';
import { Pagination } from '../../components/Pagination.jsx';
import brandLogo from '../../logo/main2.png';
import { Amenities } from '../amenities/Amenities.jsx';
import { AuditLog } from '../audit/AuditLog.jsx';
import { Guests } from '../guests/Guests.jsx';
import { Housekeeping } from '../housekeeping/Housekeeping.jsx';
import { Messages } from '../messages/Messages.jsx';
import { NotificationBell } from '../notifications/NotificationBell.jsx';
import { Payments } from '../payments/Payments.jsx';
import { Permissions } from '../permissions/Permissions.jsx';
import { Reservations } from '../reservations/Reservations.jsx';
import { Rooms } from '../rooms/Rooms.jsx';
import { RoomTypes } from '../rooms/RoomTypes.jsx';
import { Settings } from '../settings/Settings.jsx';
import { Icon } from './Icon.jsx';
import { navItems, StaffSidebar } from './StaffSidebar.jsx';

const arrivalStatusLabels = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked in',
  CHECKED_OUT: 'Checked out',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No show',
};

function getStaffNavigationKey(user) {
  const identity = user?.id || user?.email || 'default';
  return `aurelia.staff.navigation.${encodeURIComponent(String(identity))}`;
}

function readStaffNavigation(key) {
  try {
    const saved = window.localStorage.getItem(key);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

function toStaffMember(user) {
  const name = user.fullName || user.email;
  const role = user.roles?.[0]?.name || 'STAFF';
  const statusLabels = {
    ACTIVE: 'Active',
    PENDING: 'Pending',
    SUSPENDED: 'Suspended',
    INACTIVE: 'Inactive',
  };
  const status = user.status || (user.enabled ? 'ACTIVE' : 'SUSPENDED');
  return {
    id: user.id,
    name,
    email: user.email,
    roleName: role,
    role: formatRoleName(role),
    department: user.department || '—',
    status: statusLabels[status] || status,
    initials: name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
    lastActive: user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Never',
    createdAt: user.createdAt ? new Date(user.createdAt).getTime() : 0,
    color: 'gold',
    avatarUrl: user.avatarUrl || null,
  };
}

function formatRoleName(roleName) {
  return String(roleName || '')
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
}

function normalizeRoleName(roleName) {
  return String(roleName || '').trim().replace(/[-\s]+/g, '_').toUpperCase();
}

export function StaffStage({ user, onLogout }) {
  const isAdmin = hasRole(user, 'ADMIN');
  const canViewDashboard = hasPermission(user, staffPermissions.viewDashboard);
  const canManageStaffAccounts = hasPermission(user, staffPermissions.manageStaffAccounts);
  const canDeleteStaffAccounts = isAdmin && hasPermission(user, staffPermissions.deleteStaffAccounts);
  const canManageAmenities = hasPermission(user, staffPermissions.manageAmenities);
  const canViewAmenities = hasAnyPermission(user, amenityPermissions);
  const canViewHousekeeping = hasAnyPermission(user, housekeepingPermissions);
  const canManageHousekeeping = hasPermission(user, staffPermissions.manageHousekeeping);
  const canManageRooms = hasPermission(user, staffPermissions.manageRooms);
  const canViewReservations = hasAnyPermission(user, reservationPermissions);
  const canManageReservations = hasPermission(user, staffPermissions.manageReservations);
  const canViewGuests = hasAnyPermission(user, guestPermissions);
  const canManageGuests = hasPermission(user, staffPermissions.manageGuests);
  const canViewPayments = hasAnyPermission(user, paymentPermissions);
  const canManagePayments = hasPermission(user, staffPermissions.managePayments);
  const canViewSettings = hasAnyPermission(user, settingsPermissions);
  const canManageSettings = hasPermission(user, staffPermissions.manageSettings);
  const canViewChat = hasAnyPermission(user, chatPermissions);
  const canManageChat = hasPermission(user, staffPermissions.manageChat);
  const canViewAuditLog = hasPermission(user, staffPermissions.viewAuditLog);
  const accessibleNavItems = navItems
    .filter((item) => (item.permissions
      ? hasAnyPermission(user, item.permissions)
      : hasPermission(user, item.permission)))
    .map((item) => (item.id === 'accounts' && item.children
      ? {
          ...item,
          children: item.children.filter((child) => (
            child.id === 'audit' ? canViewAuditLog : canManageStaffAccounts
          )),
        }
      : item));
  const navigationKey = getStaffNavigationKey(user);
  const savedNavigation = readStaffNavigation(navigationKey);
  const canRestoreTab = (tab) => {
    switch (tab) {
      case 'dashboard': return canViewDashboard;
      case 'accounts': return canManageStaffAccounts || canViewAuditLog;
      case 'amenities': return canViewAmenities;
      case 'housekeeping': return canViewHousekeeping;
      case 'rooms':
      case 'room-list': return canManageRooms;
      case 'reservations': return canViewReservations;
      case 'guests': return canViewGuests;
      case 'payments': return canViewPayments;
      case 'messages': return canViewChat;
      case 'settings': return canViewSettings;
      default: return false;
    }
  };
  const [activeTab, setActiveTab] = useState(() => canRestoreTab(savedNavigation?.activeTab)
    ? savedNavigation.activeTab
    : canViewDashboard ? 'dashboard' : accessibleNavItems[0]?.id || 'accounts');
  const [accountSection, setAccountSection] = useState(() => {
    const savedSection = savedNavigation?.activeTab === 'accounts' ? savedNavigation.accountSection : null;
    const allowed = savedSection === 'audit'
      ? canViewAuditLog
      : (savedSection === 'list' || savedSection === 'permissions') && canManageStaffAccounts;
    if (allowed) return savedSection;
    if (canManageStaffAccounts) return 'list';
    return canViewAuditLog ? 'audit' : 'list';
  });
  const [staff, setStaff] = useState([]);
  const [staffPage, setStaffPage] = useState(0);
  const [staffPageInfo, setStaffPageInfo] = useState({ page: 0, totalPages: 0, totalElements: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All status');
  const [sortOrder, setSortOrder] = useState('newest');
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [modal, setModal] = useState(null);
  const [statusConfirmMember, setStatusConfirmMember] = useState(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);
  const [notice, setNotice] = useState('');
  const fullName = user?.fullName || [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'Staff member';
  const role = user?.roles?.[0]?.name || user?.roles?.[0] || 'Staff administrator';
  const firstName = fullName.split(' ')[0];

  useEffect(() => {
    try {
      window.localStorage.setItem(navigationKey, JSON.stringify({ activeTab, accountSection }));
    } catch {
      // Navigation persistence is optional when storage is unavailable.
    }
  }, [activeTab, accountSection, navigationKey]);

  useEffect(() => {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [activeTab, accountSection]);

  useEffect(() => {
    if (!canManageStaffAccounts) return undefined;
    const timer = window.setTimeout(() => loadStaff(staffPage), 250);
    return () => window.clearTimeout(timer);
  }, [canManageStaffAccounts, staffPage, search, statusFilter, sortOrder]);

  useEffect(() => {
    if (!modal && !statusConfirmMember) return undefined;
    function handleKeyDown(event) {
      if (event.key !== 'Escape') return;
      if (modal) setModal(null);
      else setStatusConfirmMember(null);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modal, statusConfirmMember]);

  async function loadStaff(nextPage = staffPage) {
    try {
      const data = await staffApi.page({
        q: search,
        status: statusFilter === 'All status' ? undefined : statusFilter.toUpperCase(),
        sort: sortOrder,
        page: nextPage,
        size: 20,
      });
      setStaff((data?.items || []).map(toStaffMember));
      setStaffPageInfo(data || { page: nextPage, totalPages: 0, totalElements: 0 });
    } catch (error) {
      showNotice(error.message || 'Unable to load staff accounts.', 'error');
    }
  }

  function showNotice(message, type = 'success') {
    setNotice({ message, type });
    window.setTimeout(() => setNotice(''), 3500);
  }

  function goToOverview() {
    setActiveTab(canViewDashboard ? 'dashboard' : accessibleNavItems[0]?.id || 'dashboard');
    setAccountSection('list');
    setSidebarOpen(false);
  }

  async function handleCreateAccount(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = `${form.get('firstName')} ${form.get('lastName')}`.trim();
    const payload = new FormData();
    payload.set('fullName', name);
    payload.set('email', form.get('email'));
    payload.set('department', form.get('department'));
    payload.set('roleName', form.get('role'));
    payload.set('password', form.get('password'));
    const avatar = form.get('avatar');
    if (avatar?.size) payload.set('avatar', avatar);
    try {
      await staffApi.create(payload);
      setModal(null);
      setStaffPage(0);
      await loadStaff(0);
      showNotice('Staff account created.');
    } catch (error) {
      showNotice(error.message || 'Unable to create staff account.', 'error');
    }
  }

  async function updateMember(formElement) {
    const form = new FormData(formElement);
    const member = modal.member;
    const name = String(form.get('fullName') || `${form.get('firstName') || ''} ${form.get('lastName') || ''}`).trim();
    const status = String(form.get('status') || member.status).toUpperCase();
    try {
      const updatedUser = await staffApi.update(member.id, {
        fullName: name,
        email: form.get('email'),
        department: form.get('department'),
        roleName: form.get('role'),
        enabled: status === 'ACTIVE',
        status,
      });
      const updatedMember = toStaffMember(updatedUser);
      setStaff((current) => current.map((item) => item.id === member.id ? updatedMember : item));
      setModal((current) => current?.member?.id === member.id ? { ...current, type: 'view', member: updatedMember } : current);
      await loadStaff(staffPage);
      showNotice('Staff account updated.');
      return true;
    } catch (error) {
      showNotice(error.message || 'Unable to update staff account.', 'error');
      return false;
    }
  }

  function handleAvatarUpdated(memberId, avatarUrl) {
    setStaff((current) => current.map((item) => item.id === memberId ? { ...item, avatarUrl } : item));
    setModal((current) => current?.member?.id === memberId
      ? { ...current, member: { ...current.member, avatarUrl } }
      : current);
  }

  async function deleteMember(member) {
    try {
      await staffApi.delete(member.id);
      const nextPage = staff.length === 1 && staffPage > 0 ? staffPage - 1 : staffPage;
      setModal((current) => current?.member?.id === member.id ? null : current);
      if (nextPage !== staffPage) setStaffPage(nextPage);
      await loadStaff(nextPage);
      showNotice(`${member.name} has been deleted.`);
      return true;
    } catch (error) {
      showNotice(error.message || 'Unable to delete staff account.', 'error');
      return false;
    }
  }

  async function toggleStatus(member) {
    const nextStatus = member.status === 'Active' ? 'Suspended' : 'Active';
    setStatusUpdatingId(member.id);
    try {
      const updatedUser = await staffApi.update(member.id, {
        fullName: member.name,
        email: member.email,
        department: member.department === '—' ? '' : member.department,
        roleName: member.roleName || normalizeRoleName(member.role),
        enabled: nextStatus === 'Active',
        status: nextStatus.toUpperCase(),
      });
      setStaff((current) => current.map((item) => item.id === member.id ? toStaffMember(updatedUser) : item));
      setStatusConfirmMember(null);
      await loadStaff(staffPage);
      showNotice(`${member.name} is now ${nextStatus.toLowerCase()}.`);
    } catch (error) {
      showNotice(error.message || 'Unable to update staff status.', 'error');
    } finally {
      setStatusUpdatingId(null);
    }
  }

  function requestStatusChange(member) {
    if (!statusUpdatingId) setStatusConfirmMember(member);
  }

  if (!accessibleNavItems.length) {
    return <AccessDenied fullName={fullName} onLogout={onLogout} />;
  }

  return (
    <div className="admin-shell">
      <StaffSidebar
        items={accessibleNavItems}
        activeTab={activeTab}
        accountSection={accountSection}
        isOpen={isSidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNavigate={(itemId) => { setActiveTab(itemId); setAccountSection('list'); setSidebarOpen(false); }}
        onSelectSection={(section) => { setActiveTab('accounts'); setAccountSection(section); setSidebarOpen(false); }}
        onHome={goToOverview}
      />

      <main className="admin-main">
        <header className="admin-topbar"><button className="mobile-menu" type="button" aria-label="Open navigation" onClick={() => setSidebarOpen((open) => !open)}><Icon name="menu" /></button><button className="mobile-brand" type="button" onClick={goToOverview} aria-label="Aurelia Hotel – Overview"><img className="mobile-brand-logo" src={brandLogo} alt="Aurelia Hotel" /></button><div className="breadcrumb"><span>Staff portal</span><b>/</b><strong>{activeTab === 'dashboard' ? 'Overview' : activeTab === 'reservations' ? 'Reservations' : activeTab === 'guests' ? 'Guests' : activeTab === 'payments' ? 'Payments' : activeTab === 'messages' ? 'Messages' : activeTab === 'settings' ? 'Settings' : activeTab === 'housekeeping' ? 'Housekeeping' : activeTab === 'amenities' ? 'Amenities' : activeTab === 'room-list' ? 'Rooms' : activeTab === 'rooms' ? 'Room type' : accountSection === 'permissions' ? 'Permissions' : accountSection === 'audit' ? 'Access log' : 'Staff accounts'}</strong></div><div className="topbar-actions"><NotificationBell onNavigate={(tab) => { if (!canRestoreTab(tab)) return; setActiveTab(tab); setAccountSection('list'); setSidebarOpen(false); }} /><div className="topbar-profile"><span className="avatar avatar-gold">{fullName.slice(0, 2).toUpperCase()}</span><span><strong>{fullName}</strong><small>{role}</small></span><button className="chevron profile-menu-toggle" type="button" aria-label="Open account menu" aria-haspopup="menu">⌄</button><div className="profile-menu" role="menu"><button type="button" onClick={onLogout}>Sign out</button></div></div></div></header>
      <div className="admin-content admin-content-wide">{activeTab === 'dashboard' && canViewDashboard ? <Dashboard firstName={firstName} setActiveTab={setActiveTab} canViewReservations={canViewReservations} /> : activeTab === 'reservations' && canViewReservations ? <Reservations onNotice={showNotice} canManage={canManageReservations} canViewPayments={canViewPayments} canManagePayments={canManagePayments} /> : activeTab === 'guests' && canViewGuests ? <Guests onNotice={showNotice} canManage={canManageGuests} /> : activeTab === 'payments' && canViewPayments ? <Payments onNotice={showNotice} canManage={canManagePayments} /> : activeTab === 'messages' && canViewChat ? <Messages onNotice={showNotice} canManage={canManageChat} /> : activeTab === 'settings' && canViewSettings ? <Settings onNotice={showNotice} canManage={canManageSettings} /> : activeTab === 'room-list' && canManageRooms ? <Rooms onNotice={showNotice} /> : activeTab === 'rooms' && canManageRooms ? <RoomTypes onNotice={showNotice} /> : activeTab === 'housekeeping' && canViewHousekeeping ? <Housekeeping onNotice={showNotice} canManage={canManageHousekeeping} /> : activeTab === 'amenities' && canViewAmenities ? <Amenities onNotice={showNotice} canManage={canManageAmenities} /> : activeTab === 'accounts' && accountSection === 'audit' && canViewAuditLog ? <AuditLog /> : activeTab === 'accounts' && accountSection === 'permissions' && canManageStaffAccounts ? <Permissions onNotice={(message, type) => showNotice(message, type)} /> : canManageStaffAccounts && <Accounts staff={staff} total={staffPageInfo.totalElements || 0} pageInfo={staffPageInfo} onPageChange={setStaffPage} search={search} setSearch={setSearch} statusFilter={statusFilter} setStatusFilter={setStatusFilter} sortOrder={sortOrder} setSortOrder={setSortOrder} onCreate={() => setModal({ type: 'create' })} onView={(member) => setModal({ type: 'view', member })} onToggle={requestStatusChange} statusUpdatingId={statusUpdatingId} />}</div>
      <footer className="admin-footer">
        <div className="admin-footer-inner">
          <p className="admin-footer-brand"><strong>Aurelia Hotel</strong><span>© {new Date().getFullYear()} All rights reserved</span></p>
          <p className="admin-footer-note">This website is created for the course <strong>Web and Mobile Applications Programming (ET4711)</strong>.<br /><em>Not for commercial purposes.</em></p>
        </div>
      </footer>
      </main>
      {modal && <AccountModal mode={modal.type} member={modal.member} onClose={() => setModal(null)} onSubmit={modal.type === 'create' ? handleCreateAccount : updateMember} onDelete={deleteMember} canDelete={canDeleteStaffAccounts} onAvatarUpdated={handleAvatarUpdated} onNotice={showNotice} />}
      {statusConfirmMember && <StatusConfirmModal member={statusConfirmMember} isSubmitting={statusUpdatingId === statusConfirmMember.id} onClose={() => statusUpdatingId || setStatusConfirmMember(null)} onConfirm={() => toggleStatus(statusConfirmMember)} />}
      {notice && <div className={`toast-notice ${notice.type === 'error' ? 'is-error' : 'is-success'}`} role={notice.type === 'error' ? 'alert' : 'status'}><Icon name={notice.type === 'error' ? 'alert' : 'check'} size={16} /><span>{notice.message}</span></div>}
    </div>
  );
}

function formatDashboardCurrency(value) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function formatActivityTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const activityIcons = { teal: 'check', blue: 'user', rose: 'alert', gold: 'bell' };

function Dashboard({ firstName, setActiveTab, canViewReservations }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    dashboardApi.summary()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load the live overview.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const data = summary || {
    arrivalsToday: 0,
    stillToCheckIn: 0,
    occupancyRate: 0,
    occupiedRooms: 0,
    availableRooms: 0,
    totalRooms: 0,
    openTasks: 0,
    revenueToday: 0,
    revenueMonth: 0,
    occupancyWeek: [],
    recentActivity: [],
    arrivalsTodayList: [],
  };

  const stats = [
    { label: "Today's arrivals", value: String(data.arrivalsToday), detail: `${data.stillToCheckIn} still to check in`, icon: 'calendar', tone: 'wine' },
    { label: 'Occupancy rate', value: `${data.occupancyRate}%`, detail: `${data.occupiedRooms} of ${data.totalRooms} rooms occupied`, icon: 'chart', tone: 'emerald' },
    { label: 'Rooms available', value: String(data.availableRooms), detail: `of ${data.totalRooms} rooms`, icon: 'bed', tone: 'navy' },
    { label: 'Open tasks', value: String(data.openTasks).padStart(2, '0'), detail: 'Housekeeping & maintenance', icon: 'check', tone: 'copper' },
  ];

  return <>
    <div className="page-heading dashboard-heading"><div><h1>Good morning, {firstName}</h1></div></div>
    {loading ? <p className="data-state dashboard-live-state">Loading live overview…</p> : error ? <p className="data-state dashboard-live-state">{error}</p> : null}
    <section className="stat-grid">{stats.map((stat) => <article className={`stat-card stat-card-${stat.tone}`} key={stat.label}><div className={`stat-icon ${stat.tone}`}><Icon name={stat.icon} size={19} /></div><p>{stat.label}</p><strong>{stat.value}</strong><small className={['rose', 'copper', 'wine'].includes(stat.tone) ? 'stat-change attention' : 'stat-change'}>{stat.detail}</small></article>)}</section>
    <div className="dashboard-grid">
      <section className="panel occupancy-panel">
        <PanelHeading eyebrow="Performance" title="Occupancy overview">
          <div className="dashboard-revenue">
            <span>Today <strong>{formatDashboardCurrency(data.revenueToday)}</strong></span>
            <small>This month {formatDashboardCurrency(data.revenueMonth)}</small>
          </div>
        </PanelHeading>
        <div className="chart-wrap">
          <div className="chart-y-axis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div>
          <div className="bar-chart">
            {data.occupancyWeek.length ? data.occupancyWeek.map((point) => <div className="bar-column" key={point.date}><div className="bar-value">{point.rate}%</div><div className="bar-track"><div className="bar-fill" style={{ height: `${point.rate}%` }} /></div><span>{point.label}</span></div>) : <p className="data-state">No occupancy data.</p>}
          </div>
        </div>
      </section>
      <section className="panel activity-panel">
        <PanelHeading eyebrow="Live updates" title="Recent activity"><button className="link-button" type="button">View all <Icon name="arrow" size={13} /></button></PanelHeading>
        <div className="activity-list">
          {data.recentActivity.length
            ? data.recentActivity.map((activity) => <Activity
                key={activity.id}
                icon={activityIcons[activity.tone] || 'bell'}
                title={activity.title}
                detail={activity.detail}
                time={formatActivityTime(activity.time)}
                tone={activity.tone}
              />)
            : <p className="data-state">No recent activity.</p>}
        </div>
      </section>
    </div>
    <section className="panel arrivals-panel">
      <PanelHeading eyebrow="Front desk" title="Today’s arrivals">{canViewReservations && <button className="link-button" type="button" onClick={() => setActiveTab('reservations')}>View reservations <Icon name="arrow" size={13} /></button>}</PanelHeading>
      <div className="arrival-table">
        <div className="table-row table-head"><span>Guest</span><span>Room</span><span>Stay</span><span>Status</span></div>
        {data.arrivalsTodayList.length ? data.arrivalsTodayList.map((arrival) => <div className="table-row" key={arrival.id}>
          <span className="guest-cell"><span className="avatar avatar-gold">{arrival.initials}</span><span><strong>{arrival.guestName}</strong><small>{arrival.reservationCode}</small></span></span>
          <span>{arrival.roomNumbers}</span>
          <span>{arrival.nights} night{arrival.nights === 1 ? '' : 's'} · {arrival.guests} guest{arrival.guests === 1 ? '' : 's'}</span>
          <span><span className={`pill ${String(arrival.status || '').toLowerCase().replace(/_/g, '-')}`}>{arrivalStatusLabels[arrival.status] || arrival.status}</span></span>
        </div>) : <p className="data-state">No arrivals scheduled for today.</p>}
      </div>
    </section>
  </>;
}


function PanelHeading({ eyebrow, title, children }) { return <div className="panel-heading"><div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div>{children}</div>; }
function Activity({ icon, title, detail, time, tone }) { return <div className="activity-item"><span className={`activity-icon ${tone}`}><Icon name={icon} size={14} /></span><div><strong>{title}</strong><small>{detail}</small></div><time>{time}</time></div>; }

function StaffAvatar({ member }) {
  const [source, setSource] = useState(null);

  useEffect(() => {
    let active = true;
    let objectUrl;

    if (!member.avatarUrl) {
      setSource(null);
      return undefined;
    }

    staffApi.avatar(member.id)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) {
          setSource(objectUrl);
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      })
      .catch(() => {
        if (active) setSource(null);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [member.id, member.avatarUrl]);

  return <span className={`avatar avatar-${member.color}`}>{source ? <img className="avatar-image" src={source} alt="" /> : member.initials}</span>;
}

function Accounts({ staff, total, pageInfo, onPageChange, search, setSearch, statusFilter, setStatusFilter, sortOrder, setSortOrder, onCreate, onView, onToggle, statusUpdatingId }) {
  return <><div className="page-heading accounts-heading"><div><h1>Staff accounts</h1></div><button className="primary-button" type="button" onClick={onCreate}><Icon name="plus" size={17} /> Create account</button></div><section className="panel accounts-panel"><div className="accounts-toolbar"><label className="search-box"><Icon name="search" size={17} /><input value={search} onChange={(event) => { setSearch(event.target.value); onPageChange(0); }} placeholder="Search by name, role or email" aria-label="Search staff" /></label><div className="toolbar-actions"><select className="filter-button" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); onPageChange(0); }} aria-label="Filter by status"><option>All status</option><option>Active</option><option>Pending</option><option>Suspended</option><option>Inactive</option></select><select className="filter-button" value={sortOrder} onChange={(event) => { setSortOrder(event.target.value); onPageChange(0); }} aria-label="Sort staff"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option></select></div></div>{staff.length ? <div className="account-table"><div className="account-row account-head"><span>Staff id</span><span>Team member</span><span>Role & department</span><span>Status</span><span>Last active</span><span /></div>{staff.map((member) => <div className="account-row account-data-row" key={member.id} role="button" tabIndex="0" aria-label={`View account details for ${member.name}`} onClick={() => onView(member)} onKeyDown={(event) => { if (event.target !== event.currentTarget) return; if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onView(member); } }}><span className="staff-id">{member.id}</span><span className="guest-cell"><StaffAvatar member={member} /><span><strong>{member.name}</strong><small>{member.email}</small></span></span><span><strong className="role-name">{member.role}</strong><small>{member.department}</small></span><span><span className={`pill ${member.status.toLowerCase()}`}>{member.status}</span></span><span className="last-active">{member.lastActive}</span><span className="row-actions" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}><button type="button" className="row-action row-action-muted" onClick={() => onToggle(member)} disabled={statusUpdatingId === member.id}>{statusUpdatingId === member.id ? 'Updating…' : member.status === 'Active' ? 'Suspend' : 'Activate'}</button></span></div>)}</div> : <div className="empty-state"><span><Icon name="search" size={20} /></span><h3>No staff accounts found</h3><p>Try a different search or status filter.</p></div>}<p className="table-foot">Showing {staff.length} of {total} staff accounts</p><Pagination page={pageInfo?.page || 0} totalPages={pageInfo?.totalPages || 0} totalElements={pageInfo?.totalElements || 0} onPageChange={onPageChange} itemLabel="staff accounts" /></section></>;
}

function AccountModal({ mode, member, onClose, onSubmit, onDelete, canDelete, onAvatarUpdated, onNotice }) {
  const isView = mode === 'view';
  const nameParts = member?.name.split(' ') || ['', ''];
  const firstName = member ? nameParts.slice(0, -1).join(' ') : '';
  const lastName = member ? nameParts.at(-1) : '';
  const [roles, setRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState(member?.roleName || '');
  const [rolesLoading, setRolesLoading] = useState(true);
  const [rolesError, setRolesError] = useState('');

  useEffect(() => {
    setRolesLoading(true);
    let active = true;
    accessApi.roles()
      .then((roleResponse) => {
        if (!active) return;
        const nextRoles = (roleResponse || [])
          .map((role) => ({ id: role.id, name: String(role.name || '').toUpperCase() }))
          .filter((role) => role.name && role.name !== 'ADMIN');
        setRoles(nextRoles);
        setSelectedRole((current) => current || nextRoles[0]?.name || '');
      })
      .catch((error) => {
        if (active) setRolesError(error.message || 'Unable to load roles.');
      })
      .finally(() => {
        if (active) setRolesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  useEffect(() => {
    setSelectedRole(member?.roleName || '');
  }, [member?.id, member?.roleName]);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className={`account-modal ${isView ? 'account-details-modal' : ''}`} role="dialog" aria-modal="true" aria-labelledby="account-modal-title">
        <div className="modal-heading">
          <div><p className="eyebrow">Staff portal</p><h2 id="account-modal-title">{isView ? 'Staff account details' : mode === 'edit' ? 'Edit staff account' : 'Create a staff account'}</h2><p>{isView ? 'Review this person’s access and account information.' : mode === 'edit' ? 'Keep this person’s access details up to date.' : 'Set the login credentials for this team member.'}</p></div>
          <button className="close-button" type="button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {isView ? <AccountDetails member={member} onClose={onClose} onSubmit={onSubmit} onDelete={onDelete} canDelete={canDelete} roles={roles} rolesLoading={rolesLoading} rolesError={rolesError} onAvatarUpdated={onAvatarUpdated} onNotice={onNotice} /> : <form className="account-form" onSubmit={onSubmit} encType="multipart/form-data">
            <div className="form-row"><label htmlFor="firstName">First name<input id="firstName" name="firstName" defaultValue={firstName} placeholder="Minh" required /></label><label htmlFor="lastName">Last name<input id="lastName" name="lastName" defaultValue={lastName} placeholder="Anh" required /></label></div>
            <label htmlFor="email">Work email<input id="email" name="email" type="email" defaultValue={member?.email || ''} placeholder="name@aureliahotel.com" required /></label>
            {mode === 'create' && <label htmlFor="password">Password<input id="password" name="password" type="password" minLength="8" maxLength="72" autoComplete="new-password" placeholder="At least 8 characters" required /></label>}
            {mode === 'create' && <label htmlFor="avatar">Avatar<input id="avatar" name="avatar" type="file" accept="image/jpeg,image/png,image/gif,image/webp" /><small>JPEG, PNG, GIF or WebP · max 5 MB</small></label>}
            <div className="form-row">
              <label htmlFor="department">Department<select id="department" name="department" defaultValue={member?.department || 'Front office'}><option>Front office</option><option>Housekeeping</option><option>Operations</option><option>Maintenance</option></select></label>
              <label htmlFor="role">Role<select id="role" name="role" value={selectedRole} onChange={(event) => setSelectedRole(event.target.value)} disabled={rolesLoading || !roles.length} required><option value="">{rolesLoading ? 'Loading roles…' : rolesError || 'Select a role'}</option>{roles.map((role) => <option value={role.name} key={role.id}>{formatRoleName(role.name)}</option>)}</select></label>
            </div>
            <div className="form-actions"><button className="secondary-button" type="button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit" disabled={rolesLoading || !selectedRole}>{mode === 'edit' ? 'Save changes' : 'Create account'}</button></div>
          </form>}
      </div>
    </div>
  );
}

function AccountDetails({ member, onClose, onSubmit, onDelete, canDelete, roles, rolesLoading, rolesError, onAvatarUpdated, onNotice }) {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isDeleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pendingSave, setPendingSave] = useState(null);
  const [selectedRole, setSelectedRole] = useState(member.roleName || normalizeRoleName(member.role));
  const [selectedStatus, setSelectedStatus] = useState(member.status.toUpperCase());
  const createdAt = member.createdAt ? new Date(member.createdAt).toLocaleDateString() : '—';

  useEffect(() => {
    setIsEditing(false);
    setPendingSave(null);
    setDeleteConfirmOpen(false);
    setSelectedRole(member.roleName || normalizeRoleName(member.role));
    setSelectedStatus(member.status.toUpperCase());
  }, [member.id, member.roleName, member.role, member.status]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!isEditing) return;
    const form = event.currentTarget;
    setPendingSave({
      form,
      fullName: String(form.elements.fullName?.value || member.name).trim(),
      email: String(form.elements.email?.value || member.email).trim(),
      roleName: form.elements.role?.value || selectedRole,
      department: form.elements.department?.value || '',
      status: form.elements.status?.value || selectedStatus,
    });
  }

  async function confirmSave() {
    if (!pendingSave) return;
    setIsSaving(true);
    try {
      const saved = await onSubmit(pendingSave.form);
      setPendingSave(null);
      if (saved) setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  }

  function cancelEditing() {
    setSelectedRole(member.roleName || normalizeRoleName(member.role));
    setSelectedStatus(member.status.toUpperCase());
    setPendingSave(null);
    setIsEditing(false);
  }

  async function confirmDelete() {
    setIsDeleting(true);
    try {
      const deleted = await onDelete(member);
      if (!deleted) setDeleteConfirmOpen(false);
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleAvatarChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setIsUploadingAvatar(true);
    try {
      const response = await staffApi.uploadAvatar(member.id, file);
      const downloadUrl = response?.downloadUrl || `/auth/staff/${member.id}/avatar`;
      onAvatarUpdated(member.id, `${downloadUrl}?v=${Date.now()}`);
      onNotice('Avatar updated.');
    } catch (error) {
      onNotice(error.message || 'Unable to update avatar.', 'error');
    } finally {
      setIsUploadingAvatar(false);
    }
  }

  return <>
    <div className="account-details">
      <form className="account-details-form" onSubmit={handleSubmit}>
        <div className="account-view-identity">
          <div className="account-view-avatar">
            <StaffAvatar member={member} />
            <label className="avatar-upload-button" htmlFor={`avatar-upload-${member.id}`}>
              {isUploadingAvatar ? 'Updating…' : 'Update avatar'}
              <input id={`avatar-upload-${member.id}`} type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={handleAvatarChange} disabled={isUploadingAvatar} />
            </label>
          </div>
          <div className="account-view-copy">
            {isEditing ? <>
              <label className="account-inline-field">Full name<input name="fullName" defaultValue={member.name} required /></label>
              <label className="account-inline-field">Work email<input name="email" type="email" defaultValue={member.email} required /></label>
              <label className="account-inline-field">Staff id<input value={member.id} disabled /></label>
            </> : <><strong>Name: {member.name}</strong><span>Email: {member.email}</span><span className="account-view-staff-id">Staff id: {member.id}</span></>}
          </div>
          {isEditing ? <label className="account-status-editor">Status<select name="status" value={selectedStatus} onChange={(event) => setSelectedStatus(event.target.value)}><option value="ACTIVE">Active</option><option value="PENDING">Pending</option><option value="SUSPENDED">Suspended</option><option value="INACTIVE">Inactive</option></select></label> : <span className={`pill ${member.status.toLowerCase()}`}>{member.status}</span>}
        </div>
        <div className="account-details-grid">
          {isEditing ? <>
            <label className="account-detail"><span>Role</span><select name="role" value={selectedRole} onChange={(event) => setSelectedRole(event.target.value)} disabled={rolesLoading || !roles.length} required><option value="">{rolesLoading ? 'Loading roles…' : rolesError || 'Select a role'}</option>{roles.map((role) => <option value={role.name} key={role.id}>{formatRoleName(role.name)}</option>)}</select></label>
            <label className="account-detail"><span>Department</span><select name="department" defaultValue={member.department === '—' ? '' : member.department}><option value="">—</option><option>Front office</option><option>Housekeeping</option><option>Operations</option><option>Maintenance</option></select></label>
          </> : <>
            <div className="account-detail"><span>Role</span><strong>{member.role}</strong></div>
            <div className="account-detail"><span>Department</span><strong>{member.department}</strong></div>
          </>}
          <div className="account-detail"><span>Last active</span><strong>{member.lastActive}</strong></div>
          <div className="account-detail"><span>Account created</span><strong>{createdAt}</strong></div>
        </div>
        <div className="form-actions">{isEditing
          ? <>
              <button key="save" className="primary-button" type="submit" disabled={isSaving || rolesLoading || !selectedRole}>{isSaving ? 'Saving…' : 'Save changes'}</button>
              <button key="cancel" className="secondary-button" type="button" onClick={cancelEditing} disabled={isSaving || isUploadingAvatar}>Cancel</button>
            </>
          : <>
              {canDelete && <button key="delete" className="danger-button" type="button" onClick={() => setDeleteConfirmOpen(true)} disabled={isSaving || isUploadingAvatar}>Delete account</button>}
              <button key="edit" className="primary-button" type="button" onClick={() => setIsEditing(true)}>Edit</button>
              <button key="close" className="secondary-button" type="button" onClick={onClose} disabled={isSaving || isUploadingAvatar}>Close</button>
            </>}</div>
      </form>
    </div>
    {pendingSave && <SaveConfirmModal member={member} draft={pendingSave} isSaving={isSaving} onClose={() => isSaving || setPendingSave(null)} onConfirm={confirmSave} />}
    {isDeleteConfirmOpen && <DeleteAccountConfirmModal member={member} isDeleting={isDeleting} onClose={() => isDeleting || setDeleteConfirmOpen(false)} onConfirm={confirmDelete} />}
  </>;
}

function DeleteAccountConfirmModal({ member, isDeleting, onClose, onConfirm }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !isDeleting && onClose()}>
    <div className="account-modal delete-role-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-account-title" aria-describedby="delete-account-description">
      <div className="delete-role-modal-top"><span className="delete-role-icon"><Icon name="trash" size={21} /></span><button className="close-button" type="button" onClick={onClose} disabled={isDeleting} aria-label="Close"><Icon name="close" /></button></div>
      <p className="eyebrow">Staff account removal</p>
      <h2 id="delete-account-title">Delete {member.name}?</h2>
      <p className="delete-role-copy" id="delete-account-description">This permanently removes this account and revokes its access to the staff workspace. This action cannot be undone.</p>
      <div className="delete-role-card"><StaffAvatar member={member} /><span><strong>{member.name}</strong><small>{member.role} · {member.email}</small></span></div>
      <div className="delete-role-warning"><span>!</span><p>The account, its sign-in access and profile photo will be deleted permanently.</p></div>
      <div className="form-actions"><button className="secondary-button" type="button" onClick={onClose} disabled={isDeleting}>Cancel</button><button className="danger-button" type="button" onClick={onConfirm} disabled={isDeleting}><Icon name="trash" size={15} />{isDeleting ? 'Deleting…' : 'Delete account'}</button></div>
    </div>
  </div>;
}

function SaveConfirmModal({ member, draft, isSaving, onClose, onConfirm }) {
  const statusLabel = draft.status ? draft.status.charAt(0) + draft.status.slice(1).toLowerCase() : member.status;
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !isSaving && onClose()}>
    <div className="account-modal status-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="save-confirm-title" aria-describedby="save-confirm-description">
      <div className="modal-heading">
        <div><p className="eyebrow">Staff account</p><h2 id="save-confirm-title">Save changes to {draft.fullName}?</h2><p id="save-confirm-description">Review the updated account information before applying it.</p></div>
        <button className="close-button" type="button" onClick={onClose} disabled={isSaving} aria-label="Close"><Icon name="close" /></button>
      </div>
      <div className="status-confirm-summary is-safe"><StaffAvatar member={member} /><div className="status-confirm-identity"><strong>{draft.fullName}</strong><small>{formatRoleName(draft.roleName)}</small><span>{draft.email}</span></div><span className="status-confirm-icon"><Icon name="check" size={18} /></span></div>
      <div className="account-details-grid save-confirm-details">
        <div className="account-detail"><span>Department</span><strong>{draft.department || '—'}</strong></div>
        <div className="account-detail"><span>Status</span><strong>{statusLabel}</strong></div>
      </div>
      <div className="form-actions"><button className="primary-button" type="button" onClick={onConfirm} disabled={isSaving}>{isSaving ? 'Saving…' : 'Save changes'}</button><button className="secondary-button" type="button" onClick={onClose} disabled={isSaving}>Cancel</button></div>
    </div>
  </div>;
}

function StatusConfirmModal({ member, isSubmitting, onClose, onConfirm }) {
  const isActive = member.status === 'Active';
  const action = isActive ? 'Suspend' : 'Activate';
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !isSubmitting && onClose()}>
    <div className="account-modal status-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="status-confirm-title" aria-describedby="status-confirm-description">
      <div className="modal-heading">
        <div><p className="eyebrow">Staff account</p><h2 id="status-confirm-title">{action} {member.name}?</h2><p id="status-confirm-description">{isActive ? 'This account will no longer be able to access the staff workspace.' : 'This account will regain access to the staff workspace.'}</p></div>
        <button className="close-button" type="button" onClick={onClose} disabled={isSubmitting} aria-label="Close"><Icon name="close" /></button>
      </div>
      <div className={`status-confirm-summary ${isActive ? 'is-warning' : 'is-safe'}`}><StaffAvatar member={member} /><div className="status-confirm-identity"><strong>{member.name}</strong><small>{member.role}</small><span>{member.email}</span></div><span className="status-confirm-icon"><Icon name={isActive ? 'alert' : 'check'} size={18} /></span></div>
      <div className="form-actions"><button className="secondary-button" type="button" onClick={onClose} disabled={isSubmitting}>Cancel</button>{isActive ? <button className="danger-button" type="button" onClick={onConfirm} disabled={isSubmitting}><Icon name="alert" size={15} />{isSubmitting ? 'Suspending…' : 'Suspend account'}</button> : <button className="primary-button" type="button" onClick={onConfirm} disabled={isSubmitting}><Icon name="check" size={15} />{isSubmitting ? 'Activating…' : 'Activate account'}</button>}</div>
    </div>
  </div>;
}

function AccessDenied({ fullName, onLogout }) {
  return <main className="access-denied"><div className="access-denied-card"><div className="brand brand-dark"><span className="brand-mark">A</span><span><strong>AURELIA</strong><small>HOTEL OPERATIONS</small></span></div><p className="eyebrow">Access restricted</p><h1>Hello, {fullName}</h1><p>Your account does not currently have permission to access the staff workspace. Please contact an administrator to assign the appropriate role permissions.</p><button className="secondary-button" type="button" onClick={onLogout}><Icon name="logout" size={17} /> Sign out</button></div></main>;
}
