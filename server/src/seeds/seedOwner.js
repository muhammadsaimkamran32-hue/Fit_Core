// Usage: npm run seed:owner        (owner nahi hai to banata hai)
//        npm run seed:owner:reset  (existing owner ka password .env wale password par reset)
const mongoose = require('mongoose');
const env = require('../config/env');
const connectDB = require('../config/db'); // wahi connection jo server use karta hai (DNS fix + IPv4 + retry)
const User = require('../models/User');

(async () => {
  const { name, username, email, password } = env.owner;
  if (!email || !password || password.startsWith('PASTE_')) {
    console.error('❌ server/.env mein OWNER_EMAIL aur OWNER_PASSWORD set karo.');
    process.exit(1);
  }
  await connectDB();
  const reset = process.argv.includes('--reset');
  let owner = await User.findOne({ email }).select('+passwordHash');

  if (!owner) {
    owner = await User.create({
      name, username, email, role: 'owner', status: 'active',
      passwordHash: await User.hashPassword(password),
      statusHistory: [{ status: 'active', reason: 'Owner account seeded', at: new Date() }],
    });
    console.log(`✅ Owner created: ${email}`);
  } else {
    owner.role = 'owner';
    owner.status = 'active';
    if (reset) {
      owner.passwordHash = await User.hashPassword(password);
      console.log('🔑 Owner password reset.');
    }
    await owner.save();
    console.log(`ℹ️  Owner already exists: ${email}${reset ? '' : ' (password unchanged)'}`);
  }
  await mongoose.disconnect();
})().catch((e) => {
  console.error('❌ Seed failed:', e.message);
  process.exit(1);
});