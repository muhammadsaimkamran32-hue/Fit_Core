import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import Card from '../ui/Card';
import Skeleton from '../ui/Skeleton';

// Ek report type: preview numbers + PDF / CSV download links
export default function ReportCard({ icon: Icon, title, text, preview, loading, pdfUrl, csvUrl, disabled }) {
  const cls = `btn btn-sm ${disabled ? 'disabled' : ''}`;
  return (
    <Card>
      <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
        <span className="gicon big tone-green"><Icon size={20} /></span>
        <div className="grow">
          <h3>{title}</h3>
          <p className="muted" style={{ fontSize: 13, margin: '4px 0 10px', lineHeight: 1.5 }}>{text}</p>
          <div style={{ minHeight: 22, fontWeight: 600, color: 'var(--primary)' }}>{loading ? <Skeleton height={18} width={180} /> : preview}</div>
        </div>
      </div>
      <div className="row wrap" style={{ gap: 8, marginTop: 16 }}>
        <a className={`${cls} btn-primary`} href={disabled ? undefined : pdfUrl}><FileText size={15} />Download PDF</a>
        {csvUrl ? <a className={`${cls} btn-secondary`} href={disabled ? undefined : csvUrl}><FileSpreadsheet size={15} />Download CSV</a> : <span className="dim row" style={{ fontSize: 12, gap: 6 }}><Download size={13} />PDF only</span>}
      </div>
    </Card>
  );
}