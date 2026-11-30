const SystemSetting = require('../models/SystemSetting');
const cfg = require('../config/systemSettings');

// Har request par DB hit na ho => 10 second ka memory cache (save par turant refresh)
const TTL = 10000;
let cache = { at: 0, value: null };

exports.get = async () => {
  if (cache.value && Date.now() - cache.at < TTL) return cache.value;
  const doc = await SystemSetting.findOne({ key: 'global' }).lean();
  cache = { at: Date.now(), value: cfg.merge(doc?.data) };
  return cache.value;
};

exports.invalidate = () => { cache = { at: 0, value: null }; };

exports.meta = async () => {
  const doc = await SystemSetting.findOne({ key: 'global' }).select('version updatedBy').lean();
  return { version: doc?.version || 0, updatedBy: doc?.updatedBy || null };
};

exports.save = async (value, admin) => {
  await SystemSetting.findOneAndUpdate(
    { key: 'global' },
    { $set: { data: value, updatedBy: { id: admin._id, name: admin.name, at: new Date() } }, $inc: { version: 1 } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
  cache = { at: Date.now(), value };
  return value;
};