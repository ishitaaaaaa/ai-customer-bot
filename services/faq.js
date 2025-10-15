const fs = require('fs');
const path = require('path');

const faqsPath = path.join(__dirname, '../data/faqs.json');
let faqs = [];
try {
  faqs = JSON.parse(fs.readFileSync(faqsPath, 'utf8'));
} catch (e) {
  console.error('failed to load faqs.json', e);
  faqs = [];
}

function scoreFaq(faq, text) {
  const t = (text || '').toLowerCase();
  let score = 0;
  const words = (faq.question || '').toLowerCase().split(/\W+/).filter(Boolean);
  for (const w of words) if (t.includes(w)) score++;
  if (faq.tags && Array.isArray(faq.tags)) {
    for (const tag of faq.tags) if (t.includes(tag.toLowerCase())) score += 1;
  }
  return score;
}

function getTopFaqs(text, topN = 3) {
  if (!text || faqs.length === 0) return [];
  const scored = faqs.map(f => ({ f, score: scoreFaq(f, text) }));
  scored.sort((a, b) => b.score - a.score);
  const filtered = scored.filter(s => s.score > 0).slice(0, topN).map(s => s.f);
  return filtered;
}

module.exports = { getTopFaqs };
