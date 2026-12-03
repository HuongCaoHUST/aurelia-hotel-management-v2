import { useEffect, useMemo, useState } from 'react';
import { housekeepingApi } from '../../app/api.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { Icon } from '../stage/Icon.jsx';

const typeLabels = {
  CLEANING: 'Cleaning',
  MAINTENANCE: 'Maintenance',
  INSPECTION: 'Inspection',
};

const statusLabels = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In progress',
  DONE: 'Done',
};

const priorityLabels = {
  LOW: 'Low',
  NORMAL: 'Normal',
  HIGH: 'High',
  URGENT: 'Urgent',
};

const roomStatusLabels = {
  AVAILABLE: 'Available',
  OCCUPIED: 'Occupied',
  RESERVED: 'Reserved',
  CLEANING: 'Cleaning',
  MAINTENANCE: 'Maintenance',
  OUT_OF_SERVICE: 'Out of service',
};

const columns = ['PENDING', 'IN_PROGRESS', 'DONE'];

const emptyForm = {
  id: null,
  roomId: '',
  type: 'CLEANING',
  priority: 'NORMAL',
  title: '',
  description: '',
  assigneeId: '',
};

function typeClass(type) {
  return String(type || '').toLowerCase();
}

function priorityClass(priority) {
  return String(priority || '').toLowerCase();
}

function formatDate(value) {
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

const priorityOrder = { URGENT: 0, HIGH: 1, NORMAL: 2, LOW: 3 };

function daysUntil(value) {
  if (!value) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  return Math.round((date - today) / 86400000);
}

function arrivalText(value) {
  const days = daysUntil(value);
  if (days === null) return '';
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
  });
}

export function Housekeeping({ onNotice, canManage = false }) {
  const [tasks, setTasks] = useState([]);
  const [options, setOptions] = useState({ rooms: [], staff: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [taskData, optionData] = await Promise.all([
        housekeepingApi.tasks(),
        housekeepingApi.options(),
      ]);
      setTasks(taskData || []);
      setOptions(optionData || { rooms: [], staff: [] });
    } catch (requestError) {
      setError(requestError.message || 'Unable to load the housekeeping board.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!form) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !saving) setForm(null);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [form, saving]);

  const visibleTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tasks
      .filter((task) => {
        if (typeFilter !== 'ALL' && task.type !== typeFilter) return false;
        if (!query) return true;
        return [task.title, task.description, task.roomNumber, task.roomTypeName, task.assigneeName, task.nextArrivalGuest]
          .some((value) => value && String(value).toLowerCase().includes(query));
      })
      .sort((first, second) => {
        const priority = (priorityOrder[first.priority] ?? 3) - (priorityOrder[second.priority] ?? 3);
        if (priority) return priority;
        return String(first.nextArrivalDate || '9999-12-31').localeCompare(String(second.nextArrivalDate || '9999-12-31'));
      });
  }, [tasks, search, typeFilter]);

  const groupedTasks = useMemo(() => Object.fromEntries(
    columns.map((status) => [status, visibleTasks.filter((task) => task.status === status)]),
  ), [visibleTasks]);

  const counts = useMemo(() => Object.fromEntries(
    columns.map((status) => [status, visibleTasks.filter((task) => task.status === status).length]),
  ), [visibleTasks]);

  const arrivalWatch = useMemo(() => tasks
    .filter((task) => task.status !== 'DONE'
      && task.nextArrivalDate
      && (daysUntil(task.nextArrivalDate) ?? 99) <= 1)
    .sort((first, second) => String(first.nextArrivalDate).localeCompare(String(second.nextArrivalDate))), [tasks]);

  function openCreate() {
    setForm({ ...emptyForm, roomId: options.rooms[0]?.id || '' });
  }

  function openEdit(task) {
    setForm({
      id: task.id,
      roomId: task.roomId,
      type: task.type,
      priority: task.priority,
      title: task.title,
      description: task.description || '',
      assigneeId: task.assigneeId || '',
    });
  }

  async function saveTask(event) {
    event.preventDefault();
    if (!form) return;
    const payload = {
      roomId: Number(form.roomId),
      type: form.type,
      priority: form.priority,
      title: form.title.trim(),
      description: form.description.trim(),
      assigneeId: form.assigneeId ? Number(form.assigneeId) : null,
    };
    setSaving(true);
    try {
      const saved = form.id
        ? await housekeepingApi.update(form.id, payload)
        : await housekeepingApi.create(payload);
      setTasks((current) => (form.id
        ? current.map((task) => (task.id === saved.id ? saved : task))
        : [saved, ...current]));
      setForm(null);
      onNotice?.(form.id ? 'Housekeeping task updated.' : 'Housekeeping task created.');
    } catch (requestError) {
      onNotice?.(requestError.message || 'Unable to save the housekeeping task.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(task, status) {
    setActionId(task.id);
    try {
      const saved = await housekeepingApi.updateStatus(task.id, status);
      setTasks((current) => current.map((item) => (item.id === saved.id ? saved : item)));
      onNotice?.(`Room ${saved.roomNumber} marked ${statusLabels[status].toLowerCase()}.`);
    } catch (requestError) {
      onNotice?.(requestError.message || 'Unable to update the task status.', 'error');
    } finally {
      setActionId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await housekeepingApi.delete(deleteTarget.id);
      setTasks((current) => current.filter((task) => task.id !== deleteTarget.id));
      setDeleteTarget(null);
      onNotice?.('Housekeeping task deleted.');
    } catch (requestError) {
      onNotice?.(requestError.message || 'Unable to delete the task.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return <div className="permissions-state"><span className="permissions-state-icon"><Icon name="broom" size={20} /></span><h2>Loading housekeeping board</h2><p>Reading rooms and tasks from the hotel database.</p></div>;
  }

  if (error) {
    return <div className="permissions-state permissions-state-error"><span className="permissions-state-icon"><Icon name="alert" size={20} /></span><h2>Could not load the board</h2><p>{error}</p><button className="secondary-button" type="button" onClick={load}><Icon name="refresh" size={16} /> Try again</button></div>;
  }

  return <>
    <div className="page-heading">
      <div>
        <h1>Housekeeping &amp; maintenance</h1>
        <p>Coordinate room cleaning, inspections and repairs from one board.</p>
      </div>
      {canManage && <button className="primary-button" type="button" onClick={openCreate} disabled={!options.rooms.length}>
        <Icon name="plus" size={16} /> New task
      </button>}
    </div>

    <div className="housekeeping-toolbar">
      <label className="search-box">
        <Icon name="search" size={17} />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by room, task or assignee"
          aria-label="Search housekeeping tasks"
        />
      </label>
      <div className="toolbar-actions">
        <select className="filter-button" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="Filter by task type">
          <option value="ALL">All task types</option>
          {Object.entries(typeLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </div>
    </div>

    {arrivalWatch.length ? <section className="hk-arrival-watch">
      <div className="hk-arrival-watch-head">
        <span className="hk-arrival-watch-icon"><Icon name="alert" size={16} /></span>
        <div>
          <strong>Arrival watch</strong>
          <small>{arrivalWatch.length} room{arrivalWatch.length === 1 ? '' : 's'} need{arrivalWatch.length === 1 ? 's' : ''} to be ready soon</small>
        </div>
      </div>
      <div className="hk-arrival-watch-list">
        {arrivalWatch.map((task) => <div className={`hk-arrival-chip ${(daysUntil(task.nextArrivalDate) ?? 99) <= 0 ? 'is-today' : ''}`.trim()} key={task.id}>
          <strong>#{task.roomNumber}</strong>
          <span>{arrivalText(task.nextArrivalDate)} · {task.nextArrivalGuest || 'Guest'}</span>
          <em>{statusLabels[task.status]}</em>
        </div>)}
      </div>
    </section> : null}

    {tasks.length ? <div className="housekeeping-board">
      {columns.map((status) => (
        <section className={`hk-column is-${status.toLowerCase().replace(/_/g, '-')}`} key={status}>
          <div className="hk-column-head">
            <span className="hk-column-title"><i />{statusLabels[status]}</span>
            <span className="hk-column-count">{counts[status]}</span>
          </div>
          <div className="hk-list">
            {groupedTasks[status].length ? groupedTasks[status].map((task) => (
              <article className={`hk-card type-${typeClass(task.type)}`} key={task.id}>
                <div className="hk-card-top">
                  <span className="hk-room">#{task.roomNumber}<small>Floor {task.floor}</small></span>
                  <span className={`hk-badge type-${typeClass(task.type)}`}>{typeLabels[task.type] || task.type}</span>
                </div>
                <h4>{task.title}</h4>
                {task.description && <p>{task.description}</p>}
                <div className="hk-card-meta">
                  <span className={`hk-badge priority-${priorityClass(task.priority)}`}>{priorityLabels[task.priority] || task.priority}</span>
                  <span>{task.roomTypeName}</span>
                  <span>· Room {roomStatusLabels[task.roomStatus] || task.roomStatus}</span>
                  {task.assigneeName && <span className="hk-assignee"><Icon name="user" size={13} /> {task.assigneeName}</span>}
                </div>
                {task.nextArrivalDate && <div className={`hk-next-arrival ${(daysUntil(task.nextArrivalDate) ?? 99) <= 1 ? 'is-soon' : ''}`.trim()}>
                  <Icon name="calendar" size={13} /> Next arrival: {arrivalText(task.nextArrivalDate)}{task.nextArrivalGuest ? ` · ${task.nextArrivalGuest}` : ''}
                </div>}
                {status === 'DONE' && task.completedAt && <div className="hk-card-meta"><span>Completed {formatDate(task.completedAt)}</span></div>}
                {canManage && <div className="hk-card-actions">
                  {status === 'PENDING' && <button className="hk-action is-primary" type="button" disabled={actionId === task.id} onClick={() => changeStatus(task, 'IN_PROGRESS')}>
                    <Icon name="login" size={14} /> {actionId === task.id ? 'Starting…' : 'Start'}
                  </button>}
                  {status === 'IN_PROGRESS' && <button className="hk-action is-done" type="button" disabled={actionId === task.id} onClick={() => changeStatus(task, 'DONE')}>
                    <Icon name="check" size={14} /> {actionId === task.id ? 'Saving…' : 'Complete'}
                  </button>}
                  {status === 'DONE' && <button className="hk-action" type="button" disabled={actionId === task.id} onClick={() => changeStatus(task, 'PENDING')}>
                    <Icon name="refresh" size={14} /> Reopen
                  </button>}
                  <button className="hk-icon-button" type="button" onClick={() => openEdit(task)} aria-label={`Edit ${task.title}`} title="Edit task"><Icon name="edit" size={15} /></button>
                  <button className="hk-icon-button is-danger" type="button" onClick={() => setDeleteTarget(task)} aria-label={`Delete ${task.title}`} title="Delete task"><Icon name="trash" size={15} /></button>
                </div>}
              </article>
            )) : <p className="hk-column-empty">No tasks in this column.</p>}
          </div>
        </section>
      ))}
    </div> : <div className="empty-state hk-empty">
      <span><Icon name="broom" size={20} /></span>
      <h3>No housekeeping tasks yet</h3>
      <p>Create a cleaning, inspection or maintenance task to get started.</p>
      {canManage && <button className="primary-button" type="button" onClick={openCreate} disabled={!options.rooms.length}><Icon name="plus" size={16} /> New task</button>}
    </div>}

    {form && <TaskModal value={form} options={options} saving={saving} onChange={setForm} onClose={() => !saving && setForm(null)} onSubmit={saveTask} />}
    {deleteTarget && <ConfirmDialog
      title="Delete housekeeping task?"
      description="This removes the task from the board. The room will be marked available if no other active task remains."
      details={<><strong>{deleteTarget.title}</strong><small>Room {deleteTarget.roomNumber} · {typeLabels[deleteTarget.type]}</small></>}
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

function TaskModal({ value, options, saving, onChange, onClose, onSubmit }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="housekeeping-modal-title">
      <div className="modal-heading">
        <div>
          <p className="eyebrow">Housekeeping</p>
          <h2 id="housekeeping-modal-title">{value.id ? 'Edit task' : 'New task'}</h2>
          <p>Choose the room, task type and the person responsible.</p>
        </div>
        <button className="close-button" type="button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
      </div>
      <form className="account-form" onSubmit={onSubmit}>
        <div className="form-row">
          <label>Room<select value={value.roomId} onChange={(event) => onChange({ ...value, roomId: event.target.value })} required>
            <option value="" disabled>Select room</option>
            {options.rooms.map((room) => <option value={room.id} key={room.id}>#{room.roomNumber} · Floor {room.floor} · {room.roomTypeName}</option>)}
          </select></label>
          <label>Task type<select value={value.type} onChange={(event) => onChange({ ...value, type: event.target.value })}>
            {Object.entries(typeLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
          </select></label>
        </div>
        <div className="form-row">
          <label>Priority<select value={value.priority} onChange={(event) => onChange({ ...value, priority: event.target.value })}>
            {Object.entries(priorityLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
          </select></label>
          <label>Assignee<select value={value.assigneeId} onChange={(event) => onChange({ ...value, assigneeId: event.target.value })}>
            <option value="">Unassigned</option>
            {options.staff.map((member) => <option value={member.id} key={member.id}>{member.name}{member.role ? ` · ${member.role}` : ''}</option>)}
          </select></label>
        </div>
        <label>Task title<input value={value.title} onChange={(event) => onChange({ ...value, title: event.target.value })} placeholder="Deep clean after checkout" maxLength="160" required /></label>
        <label>Description<textarea value={value.description} onChange={(event) => onChange({ ...value, description: event.target.value })} placeholder="Add notes for the team member handling this task." maxLength="1000" /></label>
        <div className="form-actions">
          <button className="secondary-button" type="button" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : value.id ? 'Save task' : 'Create task'}</button>
        </div>
      </form>
    </div>
  </div>;
}
