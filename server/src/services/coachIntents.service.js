// AI ke baghair jawab: "Show my November 22 record" jaise saaf database-only sawal.
// Yahan sirf bohat saaf pattern pakde jate hain; baaki sab AI ko jata hai.
const { todayKey, addDays, validDay } = require('./coachUtil.service');

const MONTHS = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };
const MON = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

const WANTS_RECORD = /(\brecords?\b|\breports?\b|\bsummary\b|\bhistory\b|\bdiary\b|ریکارڈ|رپورٹ)/i;
const CHANGES_DATA = /(\badd\b|\bsave\b|\bdelete\b|\bremove\b|\bupdate\b|\bcreate\b|\bplan\b|\blikh|\bdalo\b|\bhata|\bset\b|\bkar do\b|\bkardo\b|شامل|ڈال|حذف|ہٹا|بنا)/i;

const pad = (n) => String(n).padStart(2, '0');

function fromParts(m, d, y, tz) {
  const today = todayKey(tz);
  let year = y || Number(today.slice(0, 4));
  let key = `${year}-${pad(m)}-${pad(d)}`;
  if (!y && key > today) { year -= 1; key = `${year}-${pad(m)}-${pad(d)}`; } // saal na ho aur date aage ho => pichhla saal
  try { return validDay(key); } catch { return null; }
}

// Return: 'YYYY-MM-DD' ya null
function matchDayRecord(text, tz) {
  const t = String(text || '').trim();
  if (!t || t.length > 140 || !WANTS_RECORD.test(t) || CHANGES_DATA.test(t)) return null;
  let m;
  if ((m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) return fromParts(Number(m[2]), Number(m[3]), Number(m[1]), tz);
  if ((m = t.match(new RegExp(`\\b${MON}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, 'i')))) return fromParts(MONTHS[m[1].toLowerCase()], Number(m[2]), m[3] ? Number(m[3]) : null, tz);
  if ((m = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MON}\\b(?:,?\\s+(\\d{4}))?`, 'i')))) return fromParts(MONTHS[m[2].toLowerCase()], Number(m[1]), m[3] ? Number(m[3]) : null, tz);
  if (/\byesterday\b/i.test(t)) return addDays(todayKey(tz), -1);
  if (/\b(today|aaj|aj)\b|آج/i.test(t)) return todayKey(tz);
  if (/(\bkal\b|گزشتہ کل|\bkl\b)/i.test(t) && /\b(gaya|guzra|guzri|beeta)\b|گزشتہ/i.test(t)) return addDays(todayKey(tz), -1);
  return null;
}

// Jawab ki zubaan: Urdu script / Roman Urdu / English
function detectLang(text) {
  if (/[؀-ۿ]/.test(text)) return 'ur';
  if (/\b(mera|meri|mere|dikhao|dikha|batao|aaj|kal|ka|ki|ke|mein|hai|kya|karo|kijiye)\b/i.test(text)) return 'roman';
  return 'en';
}
const LINE = {
  en: (label) => `Here is your record for ${label}.`,
  roman: (label) => `Ye raha aapka ${label} ka record.`,
  ur: (label) => `یہ رہا آپ کا ${label} کا ریکارڈ۔`,
};
const replyFor = (text, label) => LINE[detectLang(text)](label);

module.exports = { matchDayRecord, replyFor };