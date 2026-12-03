import { useCallback, useEffect, useRef, useState } from 'react';
import { notificationApi } from '../../app/api.js';
import { Icon } from '../stage/Icon.jsx';

function timeAgo(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

export function NotificationBell({ onNavigate }) {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const rootRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await notificationApi.list();
      setItems(data?.items || []);
      setUnread(data?.unreadCount || 0);
    } catch (requestError) {
      setError(requestError.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 20000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    function handlePointerDown(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  function toggle() {
    setOpen((current) => {
      if (!current) load();
      return !current;
    });
  }

  async function markAllRead() {
    try {
      await notificationApi.markAllRead();
      setItems((current) => current.map((item) => ({ ...item, read: true })));
      setUnread(0);
    } catch (requestError) {
      setError(requestError.message || 'Unable to update notifications.');
    }
  }

  async function openNotification(notification) {
    setOpen(false);
    if (!notification.read) {
      try {
        const updated = await notificationApi.markRead(notification.id);
        setItems((current) => current.map((item) => (item.id === notification.id ? updated : item)));
        setUnread((current) => Math.max(0, current - 1));
      } catch {
        // Navigation should still work if marking the notification as read fails.
      }
    }
    if (notification.linkTab) {
      onNavigate?.(notification.linkTab);
    }
  }

  return <div className="notification-center" ref={rootRef}>
    <button
      className="notification-button"
      type="button"
      aria-label="Notifications"
      aria-expanded={open}
      onClick={toggle}
    >
      <Icon name="bell" size={19} />
      {unread > 0 && <i>{unread > 99 ? '99+' : unread}</i>}
    </button>

    {open && <div className="notification-panel" role="menu" aria-label="Notifications">
      <div className="notification-panel-head">
        <strong>Notifications</strong>
        {unread > 0 && <button type="button" onClick={markAllRead}>Mark all read</button>}
      </div>
      <div className="notification-list">
        {loading ? <p className="notification-state">Loading notifications…</p>
          : error ? <p className="notification-state">{error}</p>
          : items.length ? items.map((notification) => (
            <button
              className={`notification-item ${notification.read ? '' : 'is-unread'}`.trim()}
              type="button"
              role="menuitem"
              key={notification.id}
              onClick={() => openNotification(notification)}
            >
              <span className={`notification-dot type-${String(notification.type || 'system').toLowerCase().replace(/_/g, '-')}`} />
              <span className="notification-copy">
                <strong>{notification.title}</strong>
                <small>{notification.message}</small>
                <time>{timeAgo(notification.createdAt)}</time>
              </span>
            </button>
          )) : <p className="notification-state">You’re all caught up.</p>}
      </div>
    </div>}
  </div>;
}
