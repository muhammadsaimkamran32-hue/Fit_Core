const runner = require('../services/ruleRunner.service');

let running = false;
// Har 5 minute automated reminder rules check
exports.start = () => {
  const run = async () => {
    if (running) return;
    running = true;
    try { await runner.tick(); } catch (err) { console.error('Rules job failed:', err.message); } finally { running = false; }
  };
  setTimeout(run, 10000);
  return setInterval(run, 5 * 60000);
};
    