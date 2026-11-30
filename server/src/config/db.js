const dns = require('dns');
const mongoose = require('mongoose');
const env = require('./env');

// Kuch ISP/router DNS "mongodb+srv" (SRV lookup) block kar dete hain (querySrv ECONNREFUSED).
// Isliye sirf Node ke liye Google/Cloudflare DNS set kar rahe hain.
dns.setServers(['8.8.8.8', '1.1.1.1']);

module.exports = async function connectDB() {
  try {
    const conn = await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
    console.log(`✅ MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch (err) {
    console.error('❌ MongoDB connection failed:', err.message);
    console.error('   Check: 1) MONGO_URI/password  2) Atlas > Network Access mein apna IP allow (0.0.0.0/0 for dev)');
    process.exit(1);
  }
};