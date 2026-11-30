// Landing page contact details (.env se; na ho to placeholder)
export const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || 'muhammadsaimkamran32@gmail.com';
export const SUPPORT_PHONE = import.meta.env.VITE_SUPPORT_PHONE || '+92 0384934984';
export const SUPPORT_ADDRESS = import.meta.env.VITE_SUPPORT_ADDRESS || 'Pakistan, Karachi';
// Admin charts ke din user ke apne timezone ke hisaab se count hote hain
export const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';