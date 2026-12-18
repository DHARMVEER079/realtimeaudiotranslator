import dns from 'dns';
import fs from 'fs';
import path from 'path';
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

// Endpoint 2.5: Main Keyless Translation (Google Translate GTX -> MyMemory fallback)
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

    // Primary: Google Translate public GTX endpoint (accurate native script + Romanized pronunciation)
    try {
      const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(srcCode)}&tl=${encodeURIComponent(tgtCode)}&dt=t&dt=rm&q=${encodeURIComponent(text)}`;
      const gtxRes = await fetch(gtxUrl, { signal: AbortSignal.timeout(4000) });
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
            let finalPronunciation = '';
            if (pronunciationLanguage && pronunciationLanguage !== 'Off') {
              if (pronunciationLanguage === 'English' || pronunciationLanguage === 'English (India)') {
                finalPronunciation = romanized;
              } else if (pronunciationLanguage === targetLanguage) {
                finalPronunciation = '';
              } else {
                const latinSeed = romanized || translated;
                finalPronunciation = (await transliterateToScript(latinSeed, pronunciationLanguage)) || romanized;
              }
            }

            const payload = {
              translation: translated,
              pronunciation: finalPronunciation
            };
            setBoundedCache(translationCache, cacheKey, payload);
            return res.json(payload);
          }
        }
      }
    } catch (gtxErr) {
      console.warn('Google GTX translation failed, falling back to MyMemory:', gtxErr.message);
    }

    // Secondary fallback: MyMemory (requires explicit 2-letter source language)
    const mmSrc = srcCode === 'auto' ? 'en' : srcCode;
    const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${mmSrc}|${tgtCode}`;
    const response = await fetch(mmUrl);
    const data = await response.json();

    if (data.responseData && data.responseData.translatedText) {
      const payload = { translation: data.responseData.translatedText, pronunciation: '' };
      setBoundedCache(translationCache, cacheKey, payload);
      res.json(payload);
    } else {
      throw new Error('Failed to get translation from fallback providers.');
    }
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

    const fetchTts = (code) => {
      const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(code)}&q=${encodeURIComponent(clippedText)}`;
      return fetch(ttsUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        signal: AbortSignal.timeout(4000)
      });
    };

    let ttsRes = await fetchTts(rawTl);
    if (!ttsRes.ok && ttsFallbackLangMap[rawTl]) {
      ttsRes = await fetchTts(ttsFallbackLangMap[rawTl]);
    }

    if (!ttsRes.ok) {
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

// Serve a basic status check
app.get('/api/status', (req, res) => {
  res.json({ 
    status: 'online', 
    hasApiKey: !!process.env.GEMINI_API_KEY 
  });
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
