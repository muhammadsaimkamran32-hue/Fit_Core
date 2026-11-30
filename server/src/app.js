const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const path = require('path');
const env = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimiter');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.clientUrl, credentials: true }));
const json1mb = express.json({ limit: '1mb' });
app.use((req, res, next) => (req.path.startsWith('/api/face') ? next() : json1mb(req, res, next)));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
if (!env.isProd) app.use(morgan('dev'));

app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), { maxAge: '7d' }));
app.get('/', (_req, res) => res.json({ success: true, message: 'FitTrack API. Try /api/health' }));
app.get('/api/health', (_req, res) => res.json({ success: true, message: 'FitTrack API is running' }));

app.use('/api', apiLimiter);
app.use('/api/public', require('./routes/public.routes')); // login se pehle bhi (maintenance, banner)
app.use('/api', require('./middleware/maintenanceMode')); // maintenance mein user API band (admin/public khule)
app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/user'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;