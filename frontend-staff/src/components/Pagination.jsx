export function Pagination({ page, totalPages, totalElements, onPageChange, itemLabel = 'items' }) {
  if (!totalPages || totalPages <= 1) return null;
  const current = Math.min(Math.max(page, 0), totalPages - 1);
  return <div className="pagination-bar">
    <span className="pagination-summary">
      Page {current + 1} of {totalPages} · {totalElements} {itemLabel}
    </span>
    <div className="pagination-actions">
      <button type="button" onClick={() => onPageChange(current - 1)} disabled={current <= 0}>Previous</button>
      <button type="button" onClick={() => onPageChange(current + 1)} disabled={current >= totalPages - 1}>Next</button>
    </div>
  </div>;
}
