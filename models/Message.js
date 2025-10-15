const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // uuid
  sessionId: { type: String, required: true, index: true },
  sender: { type: String, enum: ['user', 'bot', 'system'], required: true },
  content: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  meta: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { _id: false });

module.exports = mongoose.model('Message', MessageSchema);
