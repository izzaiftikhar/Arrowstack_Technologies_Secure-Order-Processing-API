class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}
const notFound = (what) => new ApiError(404, 'NOT_FOUND', `${what} not found`);
module.exports = { ApiError, notFound };
