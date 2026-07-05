// Centralized error handler. Keeps stack traces out of API responses
// while still logging them server-side for debugging.
function errorHandler(err, req, res, _next) {
  console.error(`[error] ${req.method} ${req.originalUrl}:`, err.message);

  const status = err.status || 500;
  const message = status === 500 ? 'Internal server error' : err.message;

  res.status(status).json({ message });
}

module.exports = errorHandler;
