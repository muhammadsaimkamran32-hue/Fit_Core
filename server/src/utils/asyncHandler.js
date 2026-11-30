// async controller ke errors ko errorHandler tak pohanchata hai (try/catch repeat nahi karna parta)
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);