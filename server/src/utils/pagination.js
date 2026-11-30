// Query (?page=2&limit=8) se skip/limit nikalta hai. limit max 50 (koi poora database na maang le)
exports.getPage = (query, defaultLimit = 10) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), 50);
  return { page, limit, skip: (page - 1) * limit };
};

// Response ke saath bhejne wala pagination info
exports.pageMeta = (page, limit, total) => ({ page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) });