import Skeleton from './Skeleton';

// columns: [{ key, header, render?(row), width? }]
export default function DataTable({ columns, rows, rowKey = 'id', onRowClick, selectedId, loading, skeletonRows = 6 }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>{columns.map((c) => <th key={c.key} style={{ width: c.width }}>{c.header}</th>)}</tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: skeletonRows }).map((_, i) => (
                <tr key={i}>{columns.map((c) => <td key={c.key}><Skeleton height={16} /></td>)}</tr>
              ))
            : rows.map((r) => (
                <tr key={r[rowKey]} className={`${onRowClick ? 'clickable' : ''} ${selectedId === r[rowKey] ? 'selected' : ''}`} onClick={() => onRowClick?.(r)}>
                  {columns.map((c) => <td key={c.key}>{c.render ? c.render(r) : r[c.key]}</td>)}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}