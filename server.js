const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const DATA = path.join(__dirname, 'data');
if (!fs.existsSync(DATA)) fs.mkdirSync(DATA, { recursive: true });

const FILES = {
  vocab: path.join(DATA, 'vocab.json'),
  review: path.join(DATA, 'review.json'),
  difficult: path.join(DATA, 'difficult.json'),
  config: path.join(DATA, 'config.json'),
};

const DEFAULTS = { vocab: [], review: {}, difficult: {}, config: {} };
Object.entries(FILES).forEach(([k, f]) => {
  if (!fs.existsSync(f)) fs.writeFileSync(f, JSON.stringify(DEFAULTS[k], null, 2));
});

const read = (file, def) => {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { return def !== undefined ? def : {}; }
};
const write = (file, data) => {
  try { fs.writeFileSync(file, JSON.stringify(data, null, 2)); return true; }
  catch { return false; }
};

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// WORDS
app.get('/api/words', (req, res) => {
  let words = read(FILES.vocab, []);
  if (req.query.group) words = words.filter(w => w.group === req.query.group);
  if (req.query.rank === 'top1000') words = words.filter(w => w.rank && w.rank <= 1000);
  res.json(words);
});

app.get('/api/groups', (req, res) => {
  const words = read(FILES.vocab, []);
  const g = {};
  words.forEach(w => {
    if (!g[w.group]) g[w.group] = { name: w.group, total: 0, completed: 0, hasNew: false };
    g[w.group].total++;
    if (w.completed) g[w.group].completed++;
    if (w.isNew) g[w.group].hasNew = true;
  });
  res.json(Object.values(g));
});

app.get('/api/stats', (req, res) => {
  const words = read(FILES.vocab, []);
  const dif = read(FILES.difficult, {});
  const scored = words.filter(w => w.score > 0);
  res.json({
    total: words.length,
    completed: words.filter(w => w.completed).length,
    difficult: Object.keys(dif).length,
    avgScore: scored.length ? Math.round(scored.reduce((a, w) => a + w.score, 0) / scored.length) : 0,
  });
});

app.post('/api/words/upload', (req, res) => {
  const existing = read(FILES.vocab, []);
  const incoming = Array.isArray(req.body.words) ? req.body.words : (Array.isArray(req.body) ? req.body : []);
  let added = 0, skipped = 0, addedNames = [];
  incoming.forEach(w => {
    if (existing.some(e => e.word === w.word)) { skipped++; return; }
    existing.push({ ...w, completed: false, score: 0, tries: 0, isNew: true, youtube_links: [] });
    added++; addedNames.push(w.word);
  });
  existing.sort((a, b) => (a.rank || 9999) - (b.rank || 9999) || a.word.localeCompare(b.word));
  write(FILES.vocab, existing);
  res.json({ success: true, added, skipped, addedNames });
});

app.post('/api/words/replace', (req, res) => {
  const incoming = Array.isArray(req.body.words) ? req.body.words : (Array.isArray(req.body) ? req.body : []);
  const words = incoming.map(w => ({ ...w, completed: false, score: 0, tries: 0, isNew: true, youtube_links: [] }));
  words.sort((a, b) => (a.rank || 9999) - (b.rank || 9999) || a.word.localeCompare(b.word));
  write(FILES.vocab, words);
  res.json({ success: true, count: words.length });
});

app.post('/api/words/complete/:word', (req, res) => {
  const words = read(FILES.vocab, []);
  const idx = words.findIndex(w => w.word === req.params.word);
  if (idx !== -1) { words[idx].completed = true; words[idx].isNew = false; if (req.body.score) words[idx].score = req.body.score; }
  write(FILES.vocab, words);
  res.json({ success: true });
});

app.post('/api/words/score', (req, res) => {
  const words = read(FILES.vocab, []);
  const idx = words.findIndex(w => w.word === req.body.word);
  if (idx !== -1) { words[idx].score = req.body.score; words[idx].tries = (words[idx].tries || 0) + 1; }
  write(FILES.vocab, words);
  res.json({ success: true });
});

app.post('/api/words/clearnew', (req, res) => {
  const words = read(FILES.vocab, []);
  const names = req.body.wordNames || [];
  words.forEach(w => { if (names.includes(w.word)) w.isNew = false; });
  write(FILES.vocab, words);
  res.json({ success: true });
});

app.delete('/api/words/all', (req, res) => {
  write(FILES.vocab, []);
  res.json({ success: true });
});

app.delete('/api/words/:word', (req, res) => {
  const words = read(FILES.vocab, []);
  write(FILES.vocab, words.filter(w => w.word !== req.params.word));
  res.json({ success: true });
});

app.post('/api/pronunciation/fix', async (req, res) => {
  const { word, type, value } = req.body;
  const words = read(FILES.vocab, []);
  const idx = words.findIndex(w => w.word === word);
  if (idx !== -1) {
    if (!words[idx].bangla_phon) words[idx].bangla_phon = {};
    words[idx].bangla_phon[type] = value;
    write(FILES.vocab, words);
  }
  res.json({ success: true });
});

// YOUTUBE
app.get('/api/youtube/:word', (req, res) => {
  const words = read(FILES.vocab, []);
  const w = words.find(x => x.word === req.params.word);
  res.json({ videos: (w && w.youtube_links && w.youtube_links.length) ? w.youtube_links : null });
});

app.post('/api/youtube/:word', (req, res) => {
  const words = read(FILES.vocab, []);
  const idx = words.findIndex(w => w.word === req.params.word);
  if (idx !== -1) words[idx].youtube_links = req.body.videos || [];
  write(FILES.vocab, words);
  res.json({ success: true });
});

// REVIEW
app.get('/api/review', (req, res) => {
  const words = read(FILES.vocab, []);
  const rev = read(FILES.review, {});
  const eligible = words.filter(w => w.completed || w.score > 0).map(w => ({
    ...w, _score: rev[w.word] ? rev[w.word].score : 50,
    _lastSeen: rev[w.word] ? rev[w.word].lastSeen : 0,
    _count: rev[w.word] ? rev[w.word].count : 0
  }));
  eligible.sort((a, b) => a._score - b._score || a._lastSeen - b._lastSeen);
  const stats = { total: Object.keys(rev).length, easy: Object.values(rev).filter(r => r.score >= 80).length, hard: Object.values(rev).filter(r => r.score < 60).length };
  res.json({ words: eligible, total: eligible.length, stats });
});

app.post('/api/review/:word', (req, res) => {
  const rev = read(FILES.review, {});
  const wn = req.params.word;
  const result = req.body.result;
  if (!rev[wn]) rev[wn] = { score: 50, count: 0, lastSeen: 0 };
  if (result === 'easy') rev[wn].score = Math.min(100, rev[wn].score + 15);
  else if (result === 'hard') rev[wn].score = Math.max(0, rev[wn].score - 20);
  rev[wn].count++; rev[wn].lastSeen = Date.now();
  write(FILES.review, rev);
  res.json({ success: true, score: rev[wn].score });
});

// DIFFICULT
app.get('/api/difficult', (req, res) => res.json(Object.values(read(FILES.difficult, {}))));

app.post('/api/difficult/:word', (req, res) => {
  const dif = read(FILES.difficult, {});
  dif[req.params.word] = { word: req.params.word, score: req.body.score, tries: req.body.tries, addedAt: new Date().toISOString() };
  write(FILES.difficult, dif);
  res.json({ success: true });
});

app.delete('/api/difficult/:word', (req, res) => {
  const dif = read(FILES.difficult, {});
  delete dif[req.params.word];
  write(FILES.difficult, dif);
  res.json({ success: true });
});

// AI REPORT
app.post('/api/report/generate', async (req, res) => {
  const cfg = read(FILES.config, {});
  const key = process.env.ANTHROPIC_API_KEY || cfg.claudeKey;
  if (!key) return res.json({ success: false, error: 'no_key' });
  const words = read(FILES.vocab, []);
  const dif = read(FILES.difficult, {});
  const done = words.filter(w => w.completed).length;
  const scored = words.filter(w => w.score > 0);
  const avg = scored.length ? Math.round(scored.reduce((a, w) => a + w.score, 0) / scored.length) : 0;
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 500,
        messages: [{ role: 'user', content: `IELTS vocabulary learner: total=${words.length}, completed=${done}, avgScore=${avg}%, difficult: ${Object.keys(dif).join(', ') || 'none'}. Give 3 tips in Bengali. Format each line: TYPE|MESSAGE (TYPE = ভালো/মনোযোগ/দুর্বল)` }]
      })
    });
    const d = await r.json();
    res.json({ success: true, report: d.content[0].text });
  } catch (e) { res.json({ success: false, error: e.message }); }
});

app.post('/api/ai/edit', async (req, res) => {
  const cfg = read(FILES.config, {});
  const key = process.env.ANTHROPIC_API_KEY || cfg.claudeKey;
  if (!key) return res.json({ success: false, error: 'no_key' });
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 150,
        messages: [{ role: 'user', content: `User wants: "${req.body.instruction}". Confirm in 2 Bengali sentences.` }]
      })
    });
    const d = await r.json();
    res.json({ success: true, message: d.content[0].text });
  } catch (e) { res.json({ success: false, error: e.message }); }
});

app.post('/api/telegram/send', async (req, res) => {
  const cfg = read(FILES.config, {});
  const token = process.env.TG_TOKEN || cfg.tgToken;
  const chatId = process.env.TG_CHAT_ID || cfg.tgChatId;
  if (!token || !chatId) return res.json({ success: false, error: 'not_configured' });
  const words = read(FILES.vocab, []);
  const dif = read(FILES.difficult, {});
  const done = words.filter(w => w.completed).length;
  const difNames = Object.keys(dif).slice(0, 5).join(', ');
  const msg = `📊 AccentMaster Daily Report\n\n✅ Complete: ${done}/${words.length} words\n⚡ Difficult: ${Object.keys(dif).length} words${difNames ? '\n⚠️ ' + difNames : ''}\n\n💪 আজকেও practice করো!`;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: msg })
    });
    res.json({ success: true });
  } catch (e) { res.json({ success: false, error: e.message }); }
});

// CONFIG
app.get('/api/config/status', (req, res) => {
  const cfg = read(FILES.config, {});
  res.json({
    claude: !!(process.env.ANTHROPIC_API_KEY || cfg.claudeKey),
    youtube: !!(process.env.YOUTUBE_API_KEY || cfg.ytKey),
    telegram: !!(process.env.TG_TOKEN || cfg.tgToken),
  });
});

app.post('/api/config', (req, res) => {
  const cfg = read(FILES.config, {});
  Object.assign(cfg, req.body);
  write(FILES.config, cfg);
  res.json({ success: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`AccentMaster: http://localhost:${PORT}`));
module.exports = app;
