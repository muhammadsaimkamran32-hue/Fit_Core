class ApiError extends Error {
  constructor(status, message, { code, errors } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors; // { fieldName: 'message' }
  }
}
module.exports = ApiError;