const mongoose = require('mongoose');

const TicketSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // uuid
  sessionId: { type: String, required: true, index: true },
  reason: { type: String, required: true },
  details: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
}, { _id: false });

module.exports = mongoose.model('Ticket', TicketSchema);
