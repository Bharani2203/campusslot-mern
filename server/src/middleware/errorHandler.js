const errorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error && error.code === 11000) {
    return res.status(409).json({ message: 'A record with that value already exists' });
  }

  if (error && (error.name === 'ValidationError' || error.name === 'CastError')) {
    return res.status(400).json({ message: error.message });
  }

  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600
    ? error.status
    : 500;

  if (status === 500) {
    console.error(`Request failed: ${error.message}`);
  }

  return res.status(status).json({
    message: status === 500 ? 'Internal server error' : error.message,
  });
};

module.exports = errorHandler;
