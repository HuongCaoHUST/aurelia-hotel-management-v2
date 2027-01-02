export const RESERVATION_STATUS_META = {
  PENDING: { label: 'Pending', bg: '#F6E7CE', fg: '#8A6A2F' },
  CONFIRMED: { label: 'Confirmed', bg: '#E3F1ED', fg: '#4F7D72' },
  CHECKED_IN: { label: 'Checked in', bg: '#E3EDF6', fg: '#3E6B96' },
  CHECKED_OUT: { label: 'Checked out', bg: '#ECE9E4', fg: '#6E675F' },
  CANCELLED: { label: 'Cancelled', bg: '#F9E4E1', fg: '#A45149' },
  NO_SHOW: { label: 'No show', bg: '#EDEAE6', fg: '#57514B' },
};

export function reservationStatusMeta(status) {
  return RESERVATION_STATUS_META[status] || {
    label: status || '—',
    bg: '#ECE9E4',
    fg: '#6E675F',
  };
}
