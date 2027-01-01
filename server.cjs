require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 8080;

// Only trust the configured number of reverse-proxy hops. Cloud Run uses one.
const proxyHops = Number(process.env.TRUST_PROXY_HOPS ?? (process.env.K_SERVICE ? 1 : 0));
if (!Number.isInteger(proxyHops) || proxyHops < 0) throw new Error('Invalid TRUST_PROXY_HOPS');
app.set('trust proxy', proxyHops);

// 1. Body Parsing
app.use(express.json({ limit: '32kb' }));

// 2. Nonce & Security
app.use((req, res, next) => {
  res.locals.cspNonce = crypto.randomBytes(16).toString('base64');
  // Set requested Permissions-Policy
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

// Consolidate Helmet & CSP per request
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'", 
        (req, res) => "'nonce-" + res.locals.cspNonce + "'",
        "https://www.gstatic.com", 
        "https://unpkg.com",
        "https://www.googletagmanager.com",
        "https://www.google-analytics.com",
        "https://translate.google.com",
        "https://translate.googleapis.com"
      ],
      scriptSrcAttr: ["'none'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      connectSrc: [
        "'self'", 
        "https://*.firebaseio.com", 
        "https://identitytoolkit.googleapis.com",
        "https://securetoken.googleapis.com",
        "https://firestore.googleapis.com",
        "https://firebaseinstallations.googleapis.com",
        "https://www.google-analytics.com",
        "https://translate.googleapis.com"
      ],
      imgSrc: ["'self'", "data:", "https://*.gstatic.com", "https://www.googletagmanager.com"],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    }
  },
  xFrameOptions: { action: 'deny' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  hsts: { 
    maxAge: 31536000, 
    includeSubDomains: true, 
    preload: false 
  },
}));


// 3. API Routes
const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: 'Too many requests.' }),
});

app.get('/api/live-updates', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  const interval = setInterval(() => {
    res.write(`data: ${JSON.stringify({ type: 'HEARTBEAT', ts: Date.now() })}\n\n`);
  }, 30000);
  req.on('close', () => clearInterval(interval));
});

const translationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: 'Too many translation requests.' }),
});

const supportedLanguages = new Set(['en', 'hi', 'ta', 'bn', 'as', 'gu', 'kn', 'mai', 'ml', 'mr', 'ne', 'or', 'pa', 'te', 'ur']);

app.post('/chat-endpoint', aiLimiter, async (req, res) => {
  const { prompt } = req.body || {};
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 2000) {
    return res.status(400).json({ error: 'Prompt must contain 1–2000 characters.' });
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'your_gemini_api_key_here') {
    return res.status(503).json({ error: 'AI service is not configured.' });
  }
  const model = encodeURIComponent(process.env.GEMINI_MODEL || 'gemini-1.5-flash');
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent';
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 1000, temperature: 0.7 }
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) return res.status(502).json({ error: 'AI service unavailable.' });
    const data = await response.json();
    res.json(data);
  } catch {
    res.status(502).json({ error: 'AI service unavailable.' });
  }
});

app.post('/api/translate', translationLimiter, async (req, res) => {
  const { text, target } = req.body || {};
  const values = Array.isArray(text) ? text : [text];
  const language = target === 'ma' ? 'mai' : target;
  if (!supportedLanguages.has(language) || values.length < 1 || values.length > 50 ||
      values.some(value => typeof value !== 'string' || !value.trim() || value.length > 1000) ||
      values.reduce((total, value) => total + value.length, 0) > 6000) {
    return res.status(400).json({ error: 'Invalid translation text or target language.' });
  }
  const key = process.env.TRANSLATION_API_KEY || process.env.GEMINI_API_KEY;
  if (!key || key === 'your_gemini_api_key_here') {
    return res.status(503).json({ error: 'Translation service is not configured.' });
  }

  const url = new URL('https://translation.googleapis.com/language/translate/v2');
  url.searchParams.set('key', key);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: text, target: language, format: 'text' }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return res.status(502).json({ error: 'Translation service unavailable.' });
    res.json(await response.json());
  } catch {
    res.status(502).json({ error: 'Translation service unavailable.' });
  }
});

app.get('/api/news', (req, res) => {
  res.json([
    { id: 1, category: "National", title: "ECI Announces Final Voter Turnout", summary: "Official figures for Phase 7 released.", date: "May 1, 2024", link: "#" },
    { id: 2, category: "Process", title: "Counting Day Guidelines", summary: "ECI updates transparency rules.", date: "April 30, 2024", link: "#" }
  ]);
});

// 4. Dynamic Index Helper
const serveIndex = (req, res) => {
  const indexPath = path.join(__dirname, 'public', 'index.html');
  fs.readFile(indexPath, 'utf8', (err, data) => {
    if (err) return res.status(500).send('Error');
    res.send(data.replace(/{{CSP_NONCE}}/g, res.locals.cspNonce));
  });
};

// 5. Custom Routes
app.get('/', serveIndex);
app.get('/index.html', serveIndex);

// 6. Static Files (Below custom routes)
app.use(express.static(path.join(__dirname, 'public')));

// 7. Catch-all
app.get('*', serveIndex);

// Keep request parser failures generic and suitable for API clients.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  return res.status(500).json({ error: 'Internal server error.' });
});

if (require.main === module) app.listen(PORT, () => console.log('Server on ' + PORT));
module.exports = app;
