const scheduler = require('../services/reminderScheduler.service');

let running = false;
// Server start hone ke 5 second baad, phir har 30 second
exports.start = () => {
  const run = async () => {
    if (running) return; // pichhla tick abhi chal raha ho to skip
    running = true;
    try { await scheduler.tick(); } catch (err) { console.error('Reminder job failed:', err.message); } finally { running = false; }
  };
  setTimeout(run, 5000);
  return setInterval(run, 30000);
};