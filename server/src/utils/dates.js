// Server side date helpers (timezone-safe, server ke apne timezone se independent)

// Valid IANA timezone ho to wahi, warna 'UTC'
exports.safeTz = (tz) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
};

// Aakhri n din ke 'YYYY-MM-DD' keys (user ke timezone mein), purana -> naya
exports.dayKeys = (n, tz) => {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
  return Array.from({ length: n }, (_, i) => fmt.format(new Date(Date.now() - (n - 1 - i) * 86400000)));
};

// key = 'YYYY-MM-DD' -> us din ka [start, end) us timezone ke hisaab se
// Fix: pehle toLocaleString + new Date(string) use hota tha, jo server ke local timezone
// mein parse hota tha aur offset 0 aa jata tha. Ab Intl formatToParts se offset nikalte hain.
exports.dayRange = (key, tz) => {
  // utcMs par tz ka offset (ms)
  const offsetAt = (utcMs) => {
    const p = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(new Date(utcMs))
      .reduce((a, x) => ((a[x.type] = x.value), a), {});
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - utcMs;
  };

  const [y, m, d] = key.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d); // us din ka UTC midnight
  const start = guess - offsetAt(guess - offsetAt(guess)); // local midnight in UTC (DST safe)
  return [new Date(start), new Date(start + 86400000)];
};