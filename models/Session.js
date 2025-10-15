const mongoose = require('mongoose');

const SessionSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // use UUID as id
  status: { type: String, default: 'open' }, // open / escalated / closed
  summary: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { _id: false });

module.exports = mongoose.model('Session', SessionSchema);
