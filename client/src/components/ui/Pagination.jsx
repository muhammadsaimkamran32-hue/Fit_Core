export default function Pagination({ page, pages, onChange }) {
  const nums = [];
  const start = Math.max(1, Math.min(page - 1, pages - 2));
  for (let i = start; i <= Math.min(pages, start + 2); i += 1) nums.push(i);
  return (
    <nav className="pagination" aria-label="Pagination">
      <button className="page-btn" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      {nums.map((n) => (
        <button key={n} className={`page-btn ${n === page ? 'on' : ''}`} onClick={() => onChange(n)} aria-current={n === page ? 'page' : undefined}>{n}</button>
      ))}
      <button className="page-btn" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
    </nav>
  );
}