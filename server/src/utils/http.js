const mongoose = require('mongoose');

const isValidId = (id) => mongoose.isValidObjectId(id);

const sendInvalidId = (res) =>
  res.status(400).json({ message: 'A valid resource ID is required' });

module.exports = { isValidId, sendInvalidId };
