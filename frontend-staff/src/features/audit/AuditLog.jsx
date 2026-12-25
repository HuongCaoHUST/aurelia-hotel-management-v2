import { useEffect, useState } from 'react';
import { auditApi } from '../../app/api.js';
import { Pagination } from '../../components/Pagination.jsx';
import { Icon } from '../stage/Icon.jsx';

const actionLabels = {
  LOGIN: 'Login',
  LOGIN_FAILED: 'Login failed',
  CREATE: 'Create',
  UPDATE: 'Update',
  DELETE: 'Delete',
  CANCEL: 'Cancel',
  CONFIRM: 'Confirm',
  CHECK_IN: 'Check-in',
  CHECK_OUT: 'Check-out',
  REFUND: 'Refund',
  MARK_PAID: 'Mark paid',
  STATUS_UPDATE: 'Status update',
  PERMISSION_UPDATE: 'Permission update',
  AVATAR_UPDATE: 'Avatar update',
  BULK_CREATE: 'Bulk create',
  TEST: 'Test',
};

const dangerActions = new Set(['DELETE', 'CANCEL', 'REFUND', 'LOGIN_FAILED']);
const successActions = new Set(['CREATE', 'CONFIRM', 'CHECK_IN', 'MARK_PAID', 'LOGIN', 'BULK_CREATE']);
const infoActions = new Set(['UPDATE', 'STATUS_UPDATE', 'PERMISSION_UPDATE', 'AVATAR_UPDATE', 'CHECK_OUT', 'TEST']);

function actionClass(action) {
  if (dangerActions.has(action)) return 'is-danger';
  if (successActions.has(action)) return 'is-success';
  if (infoActions.has(action)) return 'is-info';
  return '';
}

function entityLabel(type) {
  if (!type) return '—';
  return type.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [page, setPage] = useState(0);
  const [pageInfo, setPageInfo] = useState({ page: 0, totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  async function load(nextPage = page, nextSearch = search, nextAction = actionFilter) {
    setLoading(true);
    setError('');
    try {
      const data = await auditApi.page({
        q: nextSearch.trim(),
        action: nextAction === 'ALL' ? undefined : nextAction,
        page: nextPage,
        size: 20,
      });
      setLogs(data?.items || []);
      setPageInfo(data || { page: nextPage, totalPages: 0, totalElements: 0 });
    } catch (requestError) {
      setError(requestError.message || 'Unable to load the access log.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => load(page, search, actionFilter), 250);
    return () => window.clearTimeout(timer);
  }, [page, search, actionFilter]);

  const actionOptions = Object.keys(actionLabels).sort();

  return <>
    <div className="page-heading">
      <div>
        <h1>Access log</h1>
        <p>Track who changed what across the staff workspace.</p>
      </div>
      <button className="secondary-button" type="button" onClick={() => load(page, search, actionFilter)} disabled={loading}>
        <Icon name="refresh" size={16} /> {loading ? 'Refreshing…' : 'Refresh'}
      </button>
    </div>

    <section className="panel data-panel audit-panel">
      <div className="accounts-toolbar">
        <label className="search-box">
          <Icon name="search" size={17} />
          <input
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(0); }}
            placeholder="Search by user, action or target"
            aria-label="Search access log"
          />
        </label>
        <div className="toolbar-actions">
          <select
            className="filter-button"
            value={actionFilter}
            onChange={(event) => { setActionFilter(event.target.value); setPage(0); }}
            aria-label="Filter by action"
          >
            <option value="ALL">All actions</option>
            {actionOptions.map((action) => (
              <option value={action} key={action}>{actionLabels[action] || action}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? <p className="data-state">Loading activity…</p>
        : error ? <p className="data-state">{error}</p>
        : logs.length ? <div className="data-table">
          <div className="data-row data-head audit-row">
            <span>Time</span>
            <span>User</span>
            <span>Action</span>
            <span>Target</span>
            <span>Details</span>
          </div>
          {logs.map((log) => (
            <div className="data-row audit-row" key={log.id}>
              <span className="audit-time">{formatDateTime(log.createdAt)}</span>
              <span className="audit-user">
                <strong>{log.actorName || 'System'}</strong>
                <small>{log.actorRole || 'No role'}{log.actorId ? ` · #${log.actorId}` : ''}</small>
              </span>
              <span>
                <span className={`audit-action ${actionClass(log.action)}`}>{actionLabels[log.action] || log.action}</span>
              </span>
              <span className="audit-entity">
                {entityLabel(log.entityType)}{log.entityId ? ` #${log.entityId}` : ''}
              </span>
              <span className="audit-description">{log.description || '—'}</span>
            </div>
          ))}
        </div> : <div className="empty-state">
          <span><Icon name="receipt" size={20} /></span>
          <h3>No activity found</h3>
          <p>{search || actionFilter !== 'ALL' ? 'Try a different search or action filter.' : 'Staff actions will appear here as they happen.'}</p>
        </div>}
      <Pagination page={pageInfo.page || 0} totalPages={pageInfo.totalPages || 0} totalElements={pageInfo.totalElements || 0} onPageChange={setPage} itemLabel="entries" />
    </section>
  </>;
}
