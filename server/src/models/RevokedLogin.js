const mongoose = require('mongoose');

// Store only the signed login identifier. MongoDB expires it after the JWT expires.
const revokedLoginSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { versionKey: false });

module.exports = mongoose.model('RevokedLogin', revokedLoginSchema);
