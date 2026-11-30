// client/src/services/exportService.js
import { get } from './apiClient';
import { TIMEZONE } from '../config/env';

export const getExportCounts = (range) => get('/export/preview', { ...range, tz: TIMEZONE });
export const getExportHistory = () => get('/export/history');

// File download: fetch + blob (axios ke bajaye), taake error ka message sahi dikhe
export async function downloadExport({ format, sections, from, to }) {
  const res = await fetch('/api/export', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ format, sections, from: from || undefined, to: to || undefined, tz: TIMEZONE }),
  });
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new CustomEvent('auth:expired', { detail: { area: 'user' } }));
    let msg = 'Export failed. Please try again.';
    try { const j = await res.json(); if (j && j.message) msg = j.message; } catch { /* body JSON nahi */ }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const m = /filename="?([^";]+)"?/i.exec(res.headers.get('Content-Disposition') || '');
  const name = m ? m[1] : `fittrack-export.${format === 'csv' && sections.length > 1 ? 'zip' : format}`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
  return { name, bytes: blob.size };
}