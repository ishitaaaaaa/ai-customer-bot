const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');

const Session = require('../models/Session');
const Message = require('../models/Message');
const Ticket = require('../models/Ticket');
const FAQ = require('../services/faq');
const LLM = require('../services/llm');

const MAX_CONTEXT = parseInt(process.env.MAX_CONTEXT_MESSAGES || '6', 10);

// Create session
router.post('/', async (req, res) => {
  try {
    const id = uuidv4();
    const session = new Session({ _id: id });
    await session.save();
    return res.json({ session_id: id });
  } catch (err) {
    console.error('create session err', err);
    return res.status(500).json({ error: 'failed to create session' });
  }
});

// Send message -> generate reply
router.post('/:id/messages', async (req, res) => {
  const sessionId = req.params.id;
  const text = (req.body && req.body.text || '').trim();
  if (!text) return res.status(400).json({ error: 'text is required' });

  try {
    // ensure session exists
    const session = await Session.findById(sessionId);
    if (!session) return res.status(404).json({ error: 'session not found' });

    // store user message
    const userMsg = new Message({
      _id: uuidv4(),
      sessionId,
      sender: 'user',
      content: text
    });
    await userMsg.save();

    // fetch last N messages (chronological)
    const msgs = await Message.find({ sessionId }).sort({ timestamp: 1 }).limit(1000).exec();
    // pick last MAX_CONTEXT messages for context
    const contextMessages = msgs.slice(-MAX_CONTEXT).map(m => ({ sender: m.sender, content: m.content, timestamp: m.timestamp }));

    // get top FAQ snippets
    const topFaqs = FAQ.getTopFaqs(text, 3);

    // call LLM
    const llmResult = await LLM.generateReply({
      sessionId,
      userText: text,
      messages: contextMessages,
      faqs: topFaqs
    });

    // save bot message
    const botMsg = new Message({
      _id: uuidv4(),
      sessionId,
      sender: 'bot',
      content: llmResult.answer || 'Sorry, could not generate answer.',
      meta: {
        usedFaqIds: (topFaqs || []).map(f => f.id),
        escalate: !!llmResult.escalate,
        escalation_reason: llmResult.escalation_reason || null,
        llm_model: llmResult.model || null
      }
    });
    await botMsg.save();

    // if escalate -> create ticket and update session status
    let ticketId = null;
    if (llmResult.escalate) {
      ticketId = uuidv4();
      const ticket = new Ticket({
        _id: ticketId,
        sessionId,
        reason: llmResult.escalation_reason || 'Needs human intervention',
        details: llmResult.answer || ''
      });
      await ticket.save();
      session.status = 'escalated';
      session.updatedAt = Date.now();
      await session.save();
    } else {
      session.updatedAt = Date.now();
      await session.save();
    }

    return res.json({ reply: llmResult.answer, escalate: !!llmResult.escalate, ticket_id: ticketId });

  } catch (err) {
    console.error('message handling err', err);
    return res.status(500).json({ error: 'internal server error' });
  }
});

// Get session with messages
router.get('/:id', async (req, res) => {
  const sessionId = req.params.id;
  try {
    const session = await Session.findById(sessionId).lean();
    if (!session) return res.status(404).json({ error: 'session not found' });

    const messages = await Message.find({ sessionId }).sort({ timestamp: 1 }).lean();
    return res.json({ session, messages });
  } catch (err) {
    console.error('get session err', err);
    return res.status(500).json({ error: 'internal error' });
  }
});

// Summarize conversation
router.get('/:id/summary', async (req, res) => {
  const sessionId = req.params.id;
  try {
    const messages = await Message.find({ sessionId }).sort({ timestamp: 1 }).lean();
    if (!messages || messages.length === 0) return res.status(404).json({ error: 'no messages found' });

    const summary = await LLM.summarizeConversation({ sessionId, messages: messages.map(m => ({ sender: m.sender, content: m.content })) });
    // save to session
    await Session.findByIdAndUpdate(sessionId, { summary, updatedAt: Date.now() });
    return res.json({ summary });
  } catch (err) {
    console.error('summary err', err);
    return res.status(500).json({ error: 'summarization failed' });
  }
});

module.exports = router;
