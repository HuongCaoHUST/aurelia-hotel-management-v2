import { useEffect, useState } from 'react';
import { amenityPermissions, chatPermissions, guestPermissions, housekeepingPermissions, paymentPermissions, reservationPermissions, settingsPermissions, staffPermissions } from '../../app/access.js';
import sidebarLogo from '../../logo/main2.png';
import { Icon } from './Icon.jsx';

export const navItems = [
  { id: 'dashboard', label: 'Overview', icon: 'grid', permission: staffPermissions.viewDashboard },
  { id: 'reservations', label: 'Reservations', icon: 'calendar', permissions: reservationPermissions },
  { id: 'guests', label: 'Guests', icon: 'users', permissions: guestPermissions },
  { id: 'messages', label: 'Messages', icon: 'message', permissions: chatPermissions },
  { id: 'payments', label: 'Payments', icon: 'receipt', permissions: paymentPermissions },
  { id: 'accounts', label: 'Staff accounts', icon: 'users', permissions: [staffPermissions.manageStaffAccounts, staffPermissions.viewAuditLog], children: [
    { id: 'list', label: 'Staff list' },
    { id: 'permissions', label: 'Permissions' },
    { id: 'audit', label: 'Access log' },
  ] },
  { id: 'rooms', label: 'Room management', icon: 'bed', permission: staffPermissions.manageRooms, children: [
    { id: 'rooms', label: 'Room type' },
    { id: 'room-list', label: 'Rooms' },
  ] },
  { id: 'housekeeping', label: 'Housekeeping', icon: 'broom', permissions: housekeepingPermissions },
  { id: 'amenities', label: 'Amenities', icon: 'sparkle', permissions: amenityPermissions },
  { id: 'settings', label: 'Settings', icon: 'settings', permissions: settingsPermissions },
];

function isItemActive(item, activeTab) {
  if (item.id === 'rooms') return activeTab === 'rooms' || activeTab === 'room-list';
  return activeTab === item.id;
}

function isChildActive(itemId, childId, activeTab, accountSection) {
  if (itemId === 'accounts') return activeTab === 'accounts' && accountSection === childId;
  return activeTab === childId;
}

export function StaffSidebar({ items, activeTab, accountSection, isOpen, onNavigate, onSelectSection, onHome, onClose }) {
  const activeParentId = items.find((item) => isItemActive(item, activeTab))?.id || null;
  const [openId, setOpenId] = useState(activeParentId);
  const [isCollapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('aurelia.staff.sidebar.collapsed') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (activeParentId) setOpenId(activeParentId);
  }, [activeParentId]);

  useEffect(() => {
    try {
      window.localStorage.setItem('aurelia.staff.sidebar.collapsed', isCollapsed ? '1' : '0');
    } catch {
      // Sidebar preference persistence is optional when storage is unavailable.
    }
  }, [isCollapsed]);

  function isMobileViewport() {
    return typeof window !== 'undefined' && window.matchMedia?.('(max-width: 720px)').matches;
  }

  function handleParentClick(item) {
    if (isCollapsed && item.children?.length) {
      setCollapsed(false);
      setOpenId(item.id);
      if (!isMobileViewport() && !isItemActive(item, activeTab)) onNavigate(item.id);
      return;
    }
    if (!item.children?.length) {
      onNavigate(item.id);
      return;
    }
    const active = isItemActive(item, activeTab);
    setOpenId((current) => (current === item.id && active ? null : item.id));
    // On mobile the drawer must stay open so the submenu can be selected.
    if (!isMobileViewport() && !active) onNavigate(item.id);
  }

  function handleChildClick(item, child) {
    if (item.id === 'accounts') {
      onSelectSection(child.id);
      return;
    }
    onNavigate(child.id);
  }

  return (
    <aside
      className={`admin-sidebar light-sidebar ${isCollapsed ? 'is-collapsed' : ''} ${isOpen ? 'is-open' : ''}`.trim()}
      aria-label="Staff navigation"
    >
      <div className="sidebar-brand">
        <button className="sidebar-logo-button" type="button" onClick={onHome} aria-label="Aurelia Hotel – Overview">
          <img className="sidebar-logo" src={sidebarLogo} alt="Aurelia Hotel" />
        </button>
        <button
          className="sidebar-mini-mark"
          type="button"
          onClick={onHome}
          aria-label="Aurelia Hotel – Overview"
          aria-hidden={!isCollapsed}
          tabIndex={isCollapsed ? 0 : -1}
        >
          <img src={`${import.meta.env.BASE_URL}icon.webp`} alt="" />
        </button>
        <button className="sidebar-mobile-close" type="button" onClick={onClose} aria-label="Close navigation">
          <Icon name="close" size={19} />
        </button>
      </div>

      <div className="sidebar-section-label">Workspace</div>

      <ul className="metismenu">
        {items.map((item) => {
          const active = isItemActive(item, activeTab);
          const expanded = openId === item.id;
          return (
            <li key={item.id} className={`${active ? 'mm-active' : ''} ${expanded ? 'is-open' : ''}`.trim()}>
              <button
                className="menu-link"
                type="button"
                onClick={() => handleParentClick(item)}
                aria-expanded={item.children ? expanded : undefined}
                aria-label={item.label}
                title={item.label}
              >
                <span className="nav-icon"><Icon name={item.icon} size={19} /></span>
                <span className="nav-text">{item.label}</span>
                {item.children?.length > 0 && <span className="nav-chevron"><Icon name="chevron" size={15} /></span>}
              </button>

              {item.children?.length > 0 && (
                <ul className={expanded ? 'mm-show' : ''}>
                  {item.children.map((child) => (
                    <li key={child.id}>
                      <button
                        className={`submenu-link ${isChildActive(item.id, child.id, activeTab, accountSection) ? 'active' : ''}`}
                        type="button"
                        onClick={() => handleChildClick(item, child)}
                      >
                        {child.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      <div className="sidebar-footer">
        <button
          className="sidebar-collapse"
          type="button"
          onClick={() => setCollapsed((collapsed) => !collapsed)}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-pressed={isCollapsed}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <span className="collapse-icon"><Icon name="panel" size={18} /></span>
          <span className="collapse-label">Collapse sidebar</span>
        </button>
      </div>
    </aside>
  );
}
