require('dotenv').config();
const axios = require('axios');

const OPENAI_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.LLM_MODEL || 'gpt-4o-mini';
const TEMPERATURE = parseFloat(process.env.LLM_TEMPERATURE || '0.0');

if (!OPENAI_KEY) {
  console.warn('OPENAI_API_KEY not set. LLM calls will fail until you set it.');
}

async function callOpenAI(messages, maxTokens = 512) {
  const url = 'https://api.openai.com/v1/chat/completions';
  const payload = {
    model: MODEL,
    messages,
    temperature: TEMPERATURE,
    max_tokens: maxTokens
  };
  const headers = {
    Authorization: `Bearer ${OPENAI_KEY}`,
    'Content-Type': 'application/json'
  };
  const resp = await axios.post(url, payload, { headers });
  return resp.data;
}

async function generateReply({ sessionId, userText, messages = [], faqs = [] }) {
  const system = {
    role: 'system',
    content: `You are a helpful customer support assistant. Use FAQ snippets if relevant. If the user's request is outside FAQ knowledge, or it requires human intervention (billing disputes, legal, account takeover, chargeback, refunds requiring manual checks), return JSON only with keys: { "answer": "...", "escalate": true|false, "escalation_reason": "..." }`
  };

  let faqText = 'No matching FAQs found.\n';
  if (faqs && faqs.length) {
    faqText = 'FAQ snippets:\n' + faqs.map((f, i) => `${i + 1}) Q: ${f.question}\nA: ${f.answer}\n`).join('\n');
  }

  const convo = (messages || []).map(m => `${m.sender === 'user' ? 'User' : 'Agent'}: ${m.content}`).join('\n');

  const userRole = {
    role: 'user',
    content: `CONTEXT:\n${convo}\n\nFAQS:\n${faqText}\n\nUser's latest message: "${userText}"\n\nRespond with JSON only:{ "answer": "...", "escalate": true|false, "escalation_reason": "..." } Keep answer concise (max 200 words).`
  };

  const apiMessages = [system, userRole];

  try {
    const data = await callOpenAI(apiMessages, 400);
    const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    // try parse JSON
    let parsed = null;
    try {
      const cleaned = content.replace(/^\s*```(?:json)?\s*/, '').replace(/\s*```\s*$/, '').trim();
      parsed = JSON.parse(cleaned);
    } catch (e) {
      const m = content && content.match(/\{[\s\S]*\}/);
      if (m) {
        try { parsed = JSON.parse(m[0]); } catch (e2) { parsed = null; }
      }
    }

    if (!parsed) {
      // fallback answer with escalate=false
      return {
        answer: content || "Sorry, I couldn't produce a structured answer.",
        escalate: false,
        escalation_reason: null,
        model: MODEL,
        raw: content || null,
        tokensUsed: data.usage && data.usage.total_tokens
      };
    }

    return {
      answer: parsed.answer || '',
      escalate: !!parsed.escalate,
      escalation_reason: parsed.escalation_reason || null,
      model: MODEL,
      raw: content,
      tokensUsed: data.usage && data.usage.total_tokens
    };
  } catch (err) {
    console.error('LLM call failed', err.response ? err.response.data : err.message);
    return {
      answer: "Sorry, I'm having trouble accessing the knowledge base right now. I'll escalate this to our human team.",
      escalate: true,
      escalation_reason: "LLM service error",
      model: MODEL,
      raw: null
    };
  }
}

async function summarizeConversation({ sessionId, messages = [] }) {
  const sys = {
    role: 'system',
    content: 'You are a helpful assistant that summarizes conversations. Return JSON only: { "summary": "...", "next_action": "..." }'
  };
  const convoText = (messages || []).map(m => `${m.sender}: ${m.content}`).join('\n');
  const userMsg = {
    role: 'user',
    content: `CONVERSATION:\n${convoText}\n\nReturn JSON only: {"summary":"...","next_action":"..."} (summary max 50 words).`
  };

  try {
    const data = await callOpenAI([sys, userMsg], 200);
    const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    try {
      const cleaned = content.replace(/^\s*```(?:json)?\s*/, '').replace(/\s*```\s*$/, '').trim();
      const parsed = JSON.parse(cleaned);
      return parsed.summary + (parsed.next_action ? `\nNext action: ${parsed.next_action}` : '');
    } catch (e) {
      const m = content && content.match(/\{[\s\S]*\}/);
      if (m) {
        try { const parsed = JSON.parse(m[0]); return parsed.summary + (parsed.next_action ? `\nNext action: ${parsed.next_action}` : ''); } catch (e2) { return content || 'No summary available.'; }
      }
      return content || 'No summary available.';
    }
  } catch (err) {
    console.error('summarize error', err.response ? err.response.data : err.message);
    return 'Summary unavailable due to LLM error.';
  }
}

module.exports = { generateReply, summarizeConversation };
