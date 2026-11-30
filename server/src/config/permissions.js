const { ROLES } = require('./roles');

// Admin PDF ke "Module permissions" ke mutabiq modules
const MODULES = ['dashboard', 'users', 'accountStatus', 'workouts', 'nutrition', 'support', 'notifications', 'activityLogs'];

const all = (view, edit) => Object.fromEntries(MODULES.map((m) => [m, { view, edit }]));

const ROLE_DEFAULTS = {
  [ROLES.OWNER]: all(true, true),
  [ROLES.ADMIN]: {
    ...all(true, false),
    users: { view: true, edit: true },
    workouts: { view: true, edit: true },
    nutrition: { view: true, edit: true },
    support: { view: true, edit: true },
    notifications: { view: true, edit: true },
  },
  [ROLES.SUPPORT_AGENT]: {
    ...all(false, false),
    dashboard: { view: true, edit: false },
    support: { view: true, edit: true },
  },
  [ROLES.USER]: all(false, false),
};

// role defaults + owner ne jo custom override kiye (user.permissions)
function effectivePermissions(user) {
  if (user.role === ROLES.OWNER) return ROLE_DEFAULTS[ROLES.OWNER];
  const base = ROLE_DEFAULTS[user.role] || ROLE_DEFAULTS[ROLES.USER];
  const custom = user.permissions || {};
  return Object.fromEntries(
    MODULES.map((m) => [m, { view: custom[m]?.view ?? base[m].view, edit: custom[m]?.edit ?? base[m].edit }])
  );
}

function hasPermission(user, module, level = 'view') {
  if (user.role === ROLES.OWNER) return true;
  const p = effectivePermissions(user)[module];
  return !!p && (level === 'edit' ? p.edit : p.view || p.edit);
}

module.exports = { MODULES, effectivePermissions, hasPermission };