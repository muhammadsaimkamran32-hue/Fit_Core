const ROLES = { USER: 'user', OWNER: 'owner', ADMIN: 'admin', SUPPORT_AGENT: 'support_agent' };
const STAFF_ROLES = [ROLES.OWNER, ROLES.ADMIN, ROLES.SUPPORT_AGENT];
module.exports = { ROLES, STAFF_ROLES, ROLE_VALUES: Object.values(ROLES) };