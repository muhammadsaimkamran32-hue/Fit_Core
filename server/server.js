const env = require('./src/config/env');
const connectDB = require('./src/config/db');
const app = require('./src/app');
const jobs = require('./src/jobs');

(async () => {
  await connectDB();
  app.listen(env.port, () => {
    console.log(`🚀 API running on http://localhost:${env.port}  (${env.nodeEnv})`);
  });
  jobs.start(); // reminder scheduler
})();

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
});