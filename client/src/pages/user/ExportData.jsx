// client/src/pages/user/ExportData.jsx
import { motion } from 'framer-motion';
import ExportPanel from '../../components/export/ExportPanel';
import { usePageMeta } from '../../context/LayoutContext';

export default function ExportData() {
  usePageMeta('Export Data', 'Download your FitTrack data as PDF, Word, Excel, CSV or JSON.');
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <ExportPanel />
    </motion.div>
  );
}