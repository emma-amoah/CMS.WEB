interface PaginationProps {
  page: number;
  totalPages: number;
  totalCount: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, totalPages, totalCount, onChange }: PaginationProps) {
  if (totalPages <= 1) {
    return <div className="pagination small muted">{totalCount} {totalCount === 1 ? 'record' : 'records'}</div>;
  }

  return (
    <div className="pagination">
      <span className="small muted">
        Page {page} of {totalPages} · {totalCount} records
      </span>
      <div className="pagination-buttons">
        <button type="button" className="btn btn-small" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Previous
        </button>
        <button
          type="button"
          className="btn btn-small"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
