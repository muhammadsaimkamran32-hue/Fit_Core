// Background jobs yahan se start hoti hain (server.js call karta hai)
exports.start = () => {
  require('./reminder.job').start(); // user reminders (har 30 sec)
  require('./rules.job').start(); // admin ke automated rules (har 5 min)
  console.log('⏰ Reminder scheduler and automated rules started');
};