import dns from 'dns';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dns.setDefaultResultOrder('ipv4first');
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Set up Multer in memory for audio uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  }
});

// Helper function to initialize Gemini Client
const getGeminiClient = (req) => {
  // Check if frontend sent a custom API key in headers
  const customApiKey = req.headers['x-api-key'];
  const apiKey = customApiKey || process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('Gemini API Key is missing. Please set GEMINI_API_KEY in the backend .env or provide it in the frontend settings.');
  }
  return new GoogleGenAI({ apiKey });
};

// Endpoint 1: Translate Text (Gemini backup text translation)
app.post('/api/translate-text', async (req, res) => {
  try {
    const {
      text,
      targetLanguage,
      sourceLanguage = 'Auto-Detect',
      pronunciationLanguage = 'English',
      model = 'gemini-2.0-flash'
    } = req.body;

    if (!text || !targetLanguage) {
      return res.status(400).json({ error: 'Text and targetLanguage are required.' });
    }

    const ai = getGeminiClient(req);

    const pronunciationInstruction = pronunciationLanguage === 'Off'
      ? 'Set "pronunciation" to "".'
      : `Provide a clear phonetic pronunciation of the translated text written in "${pronunciationLanguage}" script.`;

    const prompt = `
You are a real-time translator.
Translate the following text from "${sourceLanguage}" into "${targetLanguage}".
${pronunciationInstruction}
Text to translate:
"${text}"

Respond ONLY with valid JSON matching:
{
  "translation": "translated text",
  "pronunciation": "phonetic pronunciation or empty string"
}
`;

    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const responseText = (response.text || response.text()).trim();
    const cleaned = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    res.json({
      translation: parsed.translation || '',
      pronunciation: parsed.pronunciation || ''
    });
  } catch (error) {
    console.error('Text translation error:', error);
    res.status(500).json({ error: error.message || 'Failed to translate text.' });
  }
});

// Endpoint 2: Translate Audio and Detect Voice Gender
app.post('/api/translate-audio', upload.single('audio'), async (req, res) => {
  try {
    const {
      targetLanguage = 'Hindi',
      pronunciationLanguage = 'English',
      mimeType = 'audio/webm',
      model = 'gemini-2.0-flash'
    } = req.body;
    console.log(`Received translation request. Model: "${model}", Target: "${targetLanguage}"`);
    
    if (!req.file) {
      return res.status(400).json({ error: 'Audio file chunk is required.' });
    }

    const ai = getGeminiClient(req);

    const base64Audio = req.file.buffer.toString('base64');

    const pronunciationInstruction = pronunciationLanguage === 'Off'
      ? '3. Set "pronunciation" to an empty string "".'
      : `3. Provide a clear phonetic pronunciation of the translated text written in "${pronunciationLanguage}" script (if English, use Romanized Latin letters like "Genki desu ka" or "Aap kaise hain"; if Hindi, write the foreign sound in Devanagari like "कोन्निचिवा गेंकी देसु का" or "हाउ आर यू").`;

    const prompt = `
You are a real-time speech translation and voice gender detection system.
Analyze the attached audio chunk carefully.
1. Transcribe the spoken audio in its original language.
2. Translate the transcript into the target language: "${targetLanguage}".
${pronunciationInstruction}
4. Detect the vocal gender of the speaker: "male" or "female" or "unknown" based on the audio frequency, pitch, and vocal characteristics.

Respond ONLY with a JSON object conforming to this schema:
{
  "originalText": "transcription of original language",
  "translation": "translated text in the target language",
  "pronunciation": "phonetic pronunciation in the requested script or empty string",
  "gender": "male" | "female" | "unknown"
}
Ensure the output is valid JSON and nothing else. Do not wrap in markdown blocks like \`\`\`json.
`;

    const response = await ai.models.generateContent({
      model: model,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Audio
              }
            }
          ]
        }
      ],
      config: {
        responseMimeType: 'application/json'
      }
    });

    const responseText = response.text || response.text();
    let result;
    try {
      result = JSON.parse(responseText.trim());
    } catch (parseErr) {
      console.warn("JSON parsing failed, attempting cleanup. Raw response:", responseText);
      // Fallback regex cleanup if markdown block was returned despite instruction
      const cleaned = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      result = JSON.parse(cleaned);
    }

    res.json(result);
  } catch (error) {
    console.error('Audio translation error:', error);
    res.status(500).json({ error: error.message || 'Failed to process and translate audio.' });
  }
});

const langCodeMap = {
  // Indian Languages & English (India)
  'English (India)': 'en',
  'Hindi': 'hi',
  'Bengali': 'bn',
  'Tamil': 'ta',
  'Telugu': 'te',
  'Marathi': 'mr',
  'Gujarati': 'gu',
  'Kannada': 'kn',
  'Malayalam': 'ml',
  'Punjabi': 'pa',
  'Urdu': 'ur',
  'Odia': 'or',
  'Assamese': 'as',
  'Nepali': 'ne',
  'Sanskrit': 'sa',
  'Maithili': 'mai',
  'Konkani': 'gom',
  'Dogri': 'doi',
  'Sindhi': 'sd',
  'Manipuri': 'mni-Mtei',
  // Global Languages
  'English': 'en',
  'Spanish': 'es',
  'French': 'fr',
  'German': 'de',
  'Japanese': 'ja',
  'Mandarin': 'zh-CN',
  'Arabic': 'ar',
  'Italian': 'it',
  'Portuguese': 'pt',
  'Russian': 'ru',
  'Korean': 'ko',
  'Turkish': 'tr'
};

// Devanagari-script Indian languages without dedicated Google TTS voices fall back cleanly to Hindi ('hi') voice
const ttsFallbackLangMap = {
  'sa': 'hi',
  'mai': 'hi',
  'gom': 'hi',
  'doi': 'hi'
};

const inputToolsCodeMap = {
  'Hindi': 'hi-t-i0-und',
  'Bengali': 'bn-t-i0-und',
  'Tamil': 'ta-t-i0-und',
  'Telugu': 'te-t-i0-und',
  'Marathi': 'mr-t-i0-und',
  'Gujarati': 'gu-t-i0-und',
  'Kannada': 'kn-t-i0-und',
  'Malayalam': 'ml-t-i0-und',
  'Punjabi': 'pa-t-i0-und',
  'Urdu': 'ur-t-i0-und',
  'Odia': 'or-t-i0-und',
  'Assamese': 'as-t-i0-und',
  'Nepali': 'ne-t-i0-und',
  'Sanskrit': 'sa-t-i0-und',
  'Arabic': 'ar-t-i0-und',
  'Russian': 'ru-t-i0-und'
};

const transliterateToScript = async (latinText, scriptLanguage) => {
  const itc = inputToolsCodeMap[scriptLanguage];
  if (!itc || !latinText) return '';
  const cleanedLatin = latinText.replace(/['’]/g, '').replace(/\s+/g, ' ').trim();
  if (!cleanedLatin) return '';
  try {
    const url = `https://inputtools.google.com/request?text=${encodeURIComponent(cleanedLatin.slice(0, 200))}&itc=${itc}&num=1`;
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return '';
    const data = await res.json();
    if (data?.[0] === 'SUCCESS' && Array.isArray(data?.[1]?.[0]?.[1])) {
      return data[1][0][1][0] || '';
    }
  } catch (err) {
    console.warn(`Transliteration to ${scriptLanguage} skipped:`, err.message);
  }
  return '';
};

const translationCache = new Map();
const ttsCache = new Map();
const MAX_CACHE_ENTRIES = 200;

const setBoundedCache = (cache, key, value) => {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
  cache.set(key, value);
};

const formatPronunciation = async (translated, romanized, targetLanguage, pronunciationLanguage) => {
  if (!pronunciationLanguage || pronunciationLanguage === 'Off') return '';
  if (pronunciationLanguage === 'English' || pronunciationLanguage === 'English (India)') {
    return romanized || '';
  }
  if (pronunciationLanguage === targetLanguage) return '';
  const latinSeed = romanized || translated;
  return (await transliterateToScript(latinSeed, pronunciationLanguage)) || romanized || '';
};

app.post('/api/transliterate', async (req, res) => {
  try {
    const { text = '', pronunciationLanguage = 'Hindi' } = req.body || {};
    if (!text) return res.json({ pronunciation: '' });
    const pronunciation = await transliterateToScript(text, pronunciationLanguage);
    res.json({ pronunciation });
  } catch {
    res.json({ pronunciation: '' });
  }
});

// Endpoint 2.5: Main Keyless Translation (Google GTX -> Google clients5 -> MyMemory)
app.post('/api/translate-free', async (req, res) => {
  try {
    const {
      text,
      targetLanguage,
      sourceLanguage = 'Auto-Detect',
      pronunciationLanguage = 'English'
    } = req.body;
    if (!text || !targetLanguage) {
      return res.status(400).json({ error: 'Text and targetLanguage are required.' });
    }

    const srcCode = (sourceLanguage === 'Auto-Detect' || !sourceLanguage) ? 'auto' : (langCodeMap[sourceLanguage] || 'en');
    const tgtCode = langCodeMap[targetLanguage] || 'hi';
    const cacheKey = `${srcCode}|${tgtCode}|${pronunciationLanguage}|${text.trim().toLowerCase()}`;

    if (translationCache.has(cacheKey)) {
      return res.json(translationCache.get(cacheKey));
    }

    const browserHeaders = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
    };

    // Provider 1: Google Translate GTX endpoint
    try {
      const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(srcCode)}&tl=${encodeURIComponent(tgtCode)}&dt=t&dt=rm&q=${encodeURIComponent(text)}`;
      const gtxRes = await fetch(gtxUrl, { headers: browserHeaders, signal: AbortSignal.timeout(4000) });
      if (gtxRes.ok) {
        const gtxData = await gtxRes.json();
        if (Array.isArray(gtxData) && Array.isArray(gtxData[0])) {
          const translatedParts = [];
          const pronunciationParts = [];
          for (const segment of gtxData[0]) {
            if (Array.isArray(segment)) {
              if (segment[0]) {
                translatedParts.push(segment[0]);
              } else if (segment[2]) {
                pronunciationParts.push(segment[2]);
              }
            }
          }
          const translated = translatedParts.join('').trim();
          const romanized = pronunciationParts.join(' ').trim();
          if (translated) {
            const finalPronunciation = await formatPronunciation(translated, romanized, targetLanguage, pronunciationLanguage);
            const payload = { translation: translated, pronunciation: finalPronunciation };
            setBoundedCache(translationCache, cacheKey, payload);
            return res.json(payload);
          }
        }
      }
    } catch (gtxErr) {
      console.warn('Google GTX translation skipped:', gtxErr.message);
    }

    // Provider 2: Google Translate clients5 endpoint
    try {
      const c5Url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=${encodeURIComponent(srcCode)}&tl=${encodeURIComponent(tgtCode)}&q=${encodeURIComponent(text)}`;
      const c5Res = await fetch(c5Url, { headers: browserHeaders, signal: AbortSignal.timeout(4000) });
      if (c5Res.ok) {
        const c5Data = await c5Res.json();
        let translated = '';
        if (Array.isArray(c5Data)) {
          translated = Array.isArray(c5Data[0]) ? String(c5Data[0][0] || '') : String(c5Data[0] || '');
        }
        translated = translated.trim();
        if (translated) {
          const finalPronunciation = await formatPronunciation(translated, '', targetLanguage, pronunciationLanguage);
          const payload = { translation: translated, pronunciation: finalPronunciation };
          setBoundedCache(translationCache, cacheKey, payload);
          return res.json(payload);
        }
      }
    } catch (c5Err) {
      console.warn('Google clients5 translation skipped:', c5Err.message);
    }

    // Provider 3: MyMemory (reject quota warning messages so they are never shown as translations)
    const mmSrc = srcCode === 'auto' ? 'en' : srcCode;
    const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${mmSrc}|${tgtCode}`;
    const response = await fetch(mmUrl, { signal: AbortSignal.timeout(4000) });
    const data = await response.json();
    const mmText = data?.responseData?.translatedText || '';

    if (
      data?.responseStatus === 200 &&
      mmText &&
      !mmText.toUpperCase().includes('MYMEMORY WARNING') &&
      !mmText.toUpperCase().includes('USAGELIMITS')
    ) {
      const finalPronunciation = await formatPronunciation(mmText.trim(), '', targetLanguage, pronunciationLanguage);
      const payload = { translation: mmText.trim(), pronunciation: finalPronunciation };
      setBoundedCache(translationCache, cacheKey, payload);
      return res.json(payload);
    }

    return res.status(503).json({ error: 'All server translation providers are temporarily rate-limited.' });
  } catch (error) {
    console.error('Free translation error:', error);
    res.status(500).json({ error: error.message || 'Failed to translate.' });
  }
});

// Endpoint 2.6: Clear MP3 TTS Audio Proxy (cached in memory for near-zero lag on repeats)
app.get('/api/tts', async (req, res) => {
  try {
    const { text, targetLanguage = 'Hindi' } = req.query;
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Text query parameter is required.' });
    }

    const clippedText = text.slice(0, 200).trim();
    const rawTl = langCodeMap[targetLanguage] || targetLanguage || 'hi';
    const ttsKey = `${rawTl}|${clippedText}`;

    if (ttsCache.has(ttsKey)) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(ttsCache.get(ttsKey));
    }

    const fetchTts = async (code) => {
      const urls = [
        `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(code)}&q=${encodeURIComponent(clippedText)}`,
        `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${encodeURIComponent(code)}&q=${encodeURIComponent(clippedText)}`
      ];
      for (const ttsUrl of urls) {
        try {
          const r = await fetch(ttsUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            signal: AbortSignal.timeout(4000)
          });
          if (r.ok) return r;
        } catch {}
      }
      return null;
    };

    let ttsRes = await fetchTts(rawTl);
    if (!ttsRes && ttsFallbackLangMap[rawTl]) {
      ttsRes = await fetchTts(ttsFallbackLangMap[rawTl]);
    }

    if (!ttsRes) {
      return res.status(404).json({ error: `TTS unavailable for ${targetLanguage}` });
    }

    const audioBuffer = Buffer.from(await ttsRes.arrayBuffer());
    setBoundedCache(ttsCache, ttsKey, audioBuffer);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(audioBuffer);
  } catch (error) {
    console.error('TTS proxy error:', error);
    res.status(500).json({ error: error.message || 'Failed to synthesize TTS audio.' });
  }
});

// Endpoint 3: List Models (helps debug model availability)
app.get('/api/list-models', async (req, res) => {
  try {
    const ai = getGeminiClient(req);
    const modelsResponse = await ai.models.list();
    // Some keys might return models inside a list object, the SDK handles it
    const modelsList = Array.from(modelsResponse).map(m => ({
      name: m.name.replace('models/', ''),
      displayName: m.displayName
    }));
    res.json(modelsList);
  } catch (error) {
    console.error('List models error:', error);
    res.status(500).json({ error: error.message || 'Failed to list models.' });
  }
});

// Serve a basic status check & lightweight keep-alive health check
app.get('/api/status', (req, res) => {
  res.json({ 
    status: 'online', 
    hasApiKey: !!process.env.GEMINI_API_KEY 
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'echosync',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

// Lightweight Stateless-Token Auth (works cleanly on ephemeral hosts like Render Free)
const AUTH_SECRET = process.env.AUTH_SECRET || crypto.randomBytes(32).toString('hex');
const usersStore = new Map();

const hashPassword = (password, salt = crypto.randomBytes(16).toString('hex')) => {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
};

const verifyPassword = (password, storedHash) => {
  const [salt, expectedHex] = (storedHash || '').split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
};

const signAuthToken = (user) => {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      name: user.name,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
};

const verifyAuthToken = (token) => {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
};

// Optional pre-seeded keep-alive account via Render/host environment variables
if (process.env.KEEPALIVE_EMAIL && process.env.KEEPALIVE_PASSWORD) {
  const email = process.env.KEEPALIVE_EMAIL.trim().toLowerCase();
  usersStore.set(email, {
    id: 'keepalive-user',
    name: process.env.KEEPALIVE_NAME || 'KeepAlive User',
    email,
    passwordHash: hashPassword(process.env.KEEPALIVE_PASSWORD)
  });
}

const handleRegister = (req, res) => {
  const { name = '', email = '', username = '', password = '' } = req.body || {};
  const normalizedEmail = (email || username).trim().toLowerCase();
  if (!normalizedEmail || !password || password.length < 6) {
    return res.status(400).json({ error: 'Valid email/username and password (min 6 characters) are required.' });
  }
  if (usersStore.has(normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const user = {
    id: crypto.randomUUID(),
    name: name.trim() || normalizedEmail.split('@')[0],
    email: normalizedEmail,
    passwordHash: hashPassword(password)
  };
  usersStore.set(normalizedEmail, user);

  const safeUser = { id: user.id, name: user.name, email: user.email };
  res.status(201).json({ token: signAuthToken(safeUser), user: safeUser });
};

const handleLogin = (req, res) => {
  const { email = '', username = '', password = '' } = req.body || {};
  const normalizedEmail = (email || username).trim().toLowerCase();
  if (!normalizedEmail || !password) {
    return res.status(400).json({ error: 'Email/username and password are required.' });
  }

  const user = usersStore.get(normalizedEmail);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid credentials.' });
  }

  const safeUser = { id: user.id, name: user.name, email: user.email };
  res.json({ token: signAuthToken(safeUser), user: safeUser });
};

app.post('/api/auth/register', handleRegister);
app.post('/api/register', handleRegister);
app.post('/api/auth/login', handleLogin);
app.post('/api/login', handleLogin);

app.get('/api/auth/me', (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const decoded = verifyAuthToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }
  res.json({ user: { id: decoded.sub, name: decoded.name, email: decoded.email } });
});

app.post('/api/auth/logout', (_req, res) => {
  res.json({ ok: true });
});

// Serve built React frontend in production deployments
const frontendDistPath = path.resolve(__dirname, '../frontend/dist');
const frontendIndexFile = path.join(frontendDistPath, 'index.html');
if (fs.existsSync(frontendIndexFile)) {
  app.use(express.static(frontendDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(frontendIndexFile);
  });
}

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`EchoSync backend server running on port ${PORT}`);
});
