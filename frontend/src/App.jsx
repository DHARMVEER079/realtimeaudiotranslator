import React, { useState, useEffect, useRef } from 'react';
import { Trash2, Download, Smartphone, Play, Square, ArrowLeftRight, Volume2, VolumeX, LogOut, User, Info } from 'lucide-react';
import Visualizer from './components/Visualizer';
import Controls from './components/Controls';
import Settings from './components/Settings';
import Subtitles from './components/Subtitles';
import AuthPage from './components/AuthPage';
import AboutModal from './components/AboutModal';
import { LOCALE_MAP, LANG_CODE_MAP, INDIAN_LANGUAGE_CODES } from './languages';

const App = () => {
  // Application State
  const [engineMode, setEngineMode] = useState(() => localStorage.getItem('echosync_engine_mode') || 'keyless');
  const [earbudsMode, setEarbudsMode] = useState(() => localStorage.getItem('echosync_earbuds_mode') === 'true');
  const [autoFallback, setAutoFallback] = useState(() => localStorage.getItem('echosync_auto_fallback') !== 'false');
  const [mode, setMode] = useState('ambient');
  const [sourceLang, setSourceLang] = useState(() => localStorage.getItem('echosync_source_lang') || 'Auto-Detect');
  const [targetLang, setTargetLang] = useState(() => localStorage.getItem('echosync_target_lang') || 'Hindi');
  const [pronunciationLang, setPronunciationLang] = useState(() => localStorage.getItem('echosync_pronunciation_lang') || 'English');
  const [isListening, setIsListening] = useState(false);
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [isMiniOpen, setIsMiniOpen] = useState(false);
  const [speakOutput, setSpeakOutput] = useState(() => localStorage.getItem('echosync_speak') !== 'false');
  const [volume, setVolume] = useState(() => parseFloat(localStorage.getItem('echosync_volume') || '0.8'));
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('echosync_api_key') || '');
  const [status, setStatus] = useState({ type: 'info', message: 'Ready' });
  const [model, setModel] = useState(() => localStorage.getItem('echosync_model') || 'gemini-2.0-flash');

  // Custom Voice Settings
  const [maleVoice, setMaleVoice] = useState(() => localStorage.getItem('echosync_male_voice') || '');
  const [femaleVoice, setFemaleVoice] = useState(() => localStorage.getItem('echosync_female_voice') || '');
  const [customPitch, setCustomPitch] = useState(() => parseFloat(localStorage.getItem('echosync_pitch') || '1.0'));
  const [customRate, setCustomRate] = useState(() => parseFloat(localStorage.getItem('echosync_rate') || '1.0'));

  // Translation Streams & Saved Phrases (persisted across mobile/browser refreshes)
  const [translations, setTranslations] = useState(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('echosync_history') || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  });
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [authUser, setAuthUser] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('echosync_auth_user') || 'null');
      return saved && saved.email ? saved : null;
    } catch (_) {
      return null;
    }
  });
  const [currentPath, setCurrentPath] = useState(() => window.location.pathname);

  const navigateTo = (targetPath, replace = false) => {
    if (window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState({}, '', targetPath);
      } else {
        window.history.pushState({}, '', targetPath);
      }
    }
    setCurrentPath(targetPath);
  };
  const [favorites, setFavorites] = useState(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('echosync_favorites') || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  });

  // Audio References
  const [stream, setStream] = useState(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingIntervalRef = useRef(null);
  const speechDetectedRef = useRef(false);
  const vadCleanupRef = useRef(null);
  const recognitionRef = useRef(null);
  const clientGenderRef = useRef('unknown');
  const isListeningRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const processedResultIndexRef = useRef(0);
  const lastTranscriptRef = useRef({ text: '', time: 0 });
  const speakSafetyTimerRef = useRef(null);
  const speakDelayTimerRef = useRef(null);
  const recognitionRestartTimerRef = useRef(null);
  const activeUtteranceRef = useRef(null);
  const playbackCtxRef = useRef(null);
  const keepAliveCleanupRef = useRef(null);
  const activeAudioSourceRef = useRef(null);
  const startFreshRecognitionRef = useRef(null);
  const ttsBufferCacheRef = useRef(new Map());
  const miniWindowRef = useRef(null);
  const speakSessionIdRef = useRef(0);

  // Live refs so changing languages or audio settings while listening takes effect immediately
  const sourceLangRef = useRef(sourceLang);
  const targetLangRef = useRef(targetLang);
  const pronunciationLangRef = useRef(pronunciationLang);
  const speakOutputRef = useRef(speakOutput);
  const volumeRef = useRef(volume);
  const customPitchRef = useRef(customPitch);
  const customRateRef = useRef(customRate);
  const earbudsModeRef = useRef(earbudsMode);
  const autoFallbackRef = useRef(autoFallback);
  const engineModeRef = useRef(engineMode);

  const getRecognitionLocale = (src, tgt) => {
    if (src === 'Auto-Detect') {
      return INDIAN_LANGUAGE_CODES.has(tgt) ? 'en-IN' : 'en-US';
    }
    return LOCALE_MAP[src] || 'en-US';
  };

  // Smart keyless translation: browser direct CORS first (bypasses shared Render datacenter IP limits), backend fallback
  const translateFreeSmart = async (text, sourceLanguage, targetLanguage, pronunciationLanguage) => {
    const srcCode = (sourceLanguage === 'Auto-Detect' || !sourceLanguage) ? 'auto' : (LANG_CODE_MAP[sourceLanguage] || 'en');
    const tgtCode = LANG_CODE_MAP[targetLanguage] || 'hi';

    const resolveBrowserPronunciation = async (translated, romanized) => {
      if (!pronunciationLanguage || pronunciationLanguage === 'Off') return '';
      if (pronunciationLanguage === 'English' || pronunciationLanguage === 'English (India)') {
        return romanized || '';
      }
      if (pronunciationLanguage === targetLanguage) return '';
      const latinSeed = romanized || translated;
      try {
        const tRes = await fetch('/api/transliterate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: latinSeed, pronunciationLanguage })
        });
        if (tRes.ok) {
          const tData = await tRes.json();
          if (tData?.pronunciation) return tData.pronunciation;
        }
      } catch (_) {}
      return romanized || '';
    };

    // 1. Direct browser CORS -> translate.googleapis.com (uses user's own IP, not Render's shared IP)
    try {
      const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(srcCode)}&tl=${encodeURIComponent(tgtCode)}&dt=t&dt=rm&q=${encodeURIComponent(text)}`;
      const gtxRes = await fetch(gtxUrl);
      if (gtxRes.ok) {
        const gtxData = await gtxRes.json();
        if (Array.isArray(gtxData) && Array.isArray(gtxData[0])) {
          const translatedParts = [];
          const pronunciationParts = [];
          for (const seg of gtxData[0]) {
            if (Array.isArray(seg)) {
              if (seg[0]) translatedParts.push(seg[0]);
              else if (seg[2]) pronunciationParts.push(seg[2]);
            }
          }
          const translated = translatedParts.join('').trim();
          const romanized = pronunciationParts.join(' ').trim();
          if (translated) {
            return {
              translation: translated,
              pronunciation: await resolveBrowserPronunciation(translated, romanized)
            };
          }
        }
      }
    } catch (_) {}

    // 2. Direct browser CORS -> clients5.google.com
    try {
      const c5Url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=${encodeURIComponent(srcCode)}&tl=${encodeURIComponent(tgtCode)}&q=${encodeURIComponent(text)}`;
      const c5Res = await fetch(c5Url);
      if (c5Res.ok) {
        const c5Data = await c5Res.json();
        let translated = '';
        if (Array.isArray(c5Data)) {
          translated = Array.isArray(c5Data[0]) ? String(c5Data[0][0] || '') : String(c5Data[0] || '');
        }
        translated = translated.trim();
        if (translated) {
          return {
            translation: translated,
            pronunciation: await resolveBrowserPronunciation(translated, '')
          };
        }
      }
    } catch (_) {}

    // 3. Backend proxy fallback
    const response = await fetch('/api/translate-free', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        targetLanguage,
        sourceLanguage,
        pronunciationLanguage
      })
    });
    if (!response.ok) {
      throw new Error('Translation providers unavailable.');
    }
    return response.json();
  };

  // Verify backend online status on mount
  useEffect(() => {
    fetch('/api/status')
      .then(res => res.json())
      .then(data => {
        if (data.status === 'online') {
          setStatus({ 
            type: 'success', 
            message: 'Ready • Chrome Keyless (Main) online.'
          });
        }
      })
      .catch(() => {
        setStatus({ type: 'warning', message: 'Backend offline. Start server to enable translation & voice proxy.' });
      });
  }, []);

  // Save Settings to LocalStorage when changed
  useEffect(() => {
    localStorage.setItem('echosync_engine_mode', engineMode);
    engineModeRef.current = engineMode;
  }, [engineMode]);
  useEffect(() => {
    localStorage.setItem('echosync_earbuds_mode', earbudsMode.toString());
    earbudsModeRef.current = earbudsMode;
  }, [earbudsMode]);
  useEffect(() => {
    localStorage.setItem('echosync_auto_fallback', autoFallback.toString());
    autoFallbackRef.current = autoFallback;
  }, [autoFallback]);
  useEffect(() => {
    localStorage.setItem('echosync_favorites', JSON.stringify(favorites));
  }, [favorites]);
  useEffect(() => {
    try {
      localStorage.setItem('echosync_history', JSON.stringify(translations.slice(-50)));
    } catch (_) {}
  }, [translations]);
  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onAppInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);
  useEffect(() => {
    localStorage.setItem('echosync_api_key', apiKey);
  }, [apiKey]);
  useEffect(() => {
    localStorage.setItem('echosync_male_voice', maleVoice);
  }, [maleVoice]);
  useEffect(() => {
    localStorage.setItem('echosync_female_voice', femaleVoice);
  }, [femaleVoice]);
  useEffect(() => {
    localStorage.setItem('echosync_source_lang', sourceLang);
    sourceLangRef.current = sourceLang;
  }, [sourceLang]);
  useEffect(() => {
    localStorage.setItem('echosync_target_lang', targetLang);
    targetLangRef.current = targetLang;
  }, [targetLang]);
  useEffect(() => {
    localStorage.setItem('echosync_pronunciation_lang', pronunciationLang);
    pronunciationLangRef.current = pronunciationLang;
  }, [pronunciationLang]);
  useEffect(() => {
    localStorage.setItem('echosync_volume', volume.toString());
    volumeRef.current = volume;
  }, [volume]);
  useEffect(() => {
    localStorage.setItem('echosync_speak', speakOutput.toString());
    speakOutputRef.current = speakOutput;
  }, [speakOutput]);
  useEffect(() => {
    localStorage.setItem('echosync_pitch', customPitch.toString());
    customPitchRef.current = customPitch;
  }, [customPitch]);
  useEffect(() => {
    localStorage.setItem('echosync_rate', customRate.toString());
    customRateRef.current = customRate;
  }, [customRate]);
  useEffect(() => {
    localStorage.setItem('echosync_model', model);
  }, [model]);

  // Apply live language changes immediately without stopping translation
  useEffect(() => {
    if (!isListeningRef.current) return;
    if (engineMode === 'keyless') {
      const nextLocale = getRecognitionLocale(sourceLang, targetLang);
      setStatus({ type: 'success', message: `EchoSync Active: [Keyless Main • ${nextLocale} → ${targetLang}]` });
      if (!isSpeakingRef.current && startFreshRecognitionRef.current) {
        startFreshRecognitionRef.current(150);
      }
    } else {
      setStatus({ type: 'success', message: `EchoSync Active: [Gemini Backup • ${mode === 'ambient' ? 'Mic' : 'Tab Audio'} → ${targetLang}]` });
    }
  }, [sourceLang, targetLang, mode, engineMode]);

  // Keep audio output device awake (prevents Windows/Bluetooth first-word clipping)
  const ensurePlaybackAudioContext = async () => {
    try {
      if (!playbackCtxRef.current || playbackCtxRef.current.state === 'closed') {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        playbackCtxRef.current = new AudioCtx();
      }
      const ctx = playbackCtxRef.current;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (!keepAliveCleanupRef.current) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 30;
        gain.gain.value = 0.00001; // Completely inaudible keep-alive signal
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        keepAliveCleanupRef.current = () => {
          try { osc.stop(); } catch (_) {}
          try { osc.disconnect(); } catch (_) {}
          try { gain.disconnect(); } catch (_) {}
        };
      }
      return ctx;
    } catch (e) {
      console.warn('Playback AudioContext unavailable:', e);
      return null;
    }
  };

  const stopActivePlayback = () => {
    if (activeAudioSourceRef.current) {
      try {
        activeAudioSourceRef.current.onended = null;
        activeAudioSourceRef.current.stop();
      } catch (_) {}
      activeAudioSourceRef.current = null;
    }
    if (window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
      window.speechSynthesis.cancel();
    }
  };

  const stopKeepAliveAudio = () => {
    stopActivePlayback();
    if (keepAliveCleanupRef.current) {
      keepAliveCleanupRef.current();
      keepAliveCleanupRef.current = null;
    }
    if (playbackCtxRef.current && playbackCtxRef.current.state !== 'closed') {
      playbackCtxRef.current.close().catch(() => {});
      playbackCtxRef.current = null;
    }
  };

  // Helper to resume local speech recognition after TTS finishes
  const resumeRecognitionAfterSpeech = () => {
    if (speakDelayTimerRef.current) {
      clearTimeout(speakDelayTimerRef.current);
      speakDelayTimerRef.current = null;
    }
    if (speakSafetyTimerRef.current) {
      clearTimeout(speakSafetyTimerRef.current);
      speakSafetyTimerRef.current = null;
    }
    activeUtteranceRef.current = null;
    if (!isSpeakingRef.current) return;
    isSpeakingRef.current = false;

    if (recognitionRestartTimerRef.current) {
      clearTimeout(recognitionRestartTimerRef.current);
    }
    recognitionRestartTimerRef.current = setTimeout(() => {
      if (isListeningRef.current && !isSpeakingRef.current && startFreshRecognitionRef.current) {
        startFreshRecognitionRef.current(0);
      }
    }, 200);
  };

  // Fallback browser speechSynthesis playback
  const speakWithBrowserSynthesis = (text, gender, explicitTargetLang) => {
    if (!window.speechSynthesis) {
      resumeRecognitionAfterSpeech();
      return;
    }

    const activeTarget = explicitTargetLang || targetLangRef.current;
    const targetLocale = LOCALE_MAP[activeTarget] || 'en-US';
    const targetPrefix = targetLocale.split('-')[0].toLowerCase();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.volume = volumeRef.current;
    utterance.pitch = customPitchRef.current;
    utterance.rate = customRateRef.current;
    utterance.lang = targetLocale;

    const voices = window.speechSynthesis.getVoices();
    const matchingLangVoices = voices.filter(
      v => v.lang && v.lang.toLowerCase().startsWith(targetPrefix)
    );

    const selectedVoiceName = gender === 'male' ? maleVoice : femaleVoice;
    let voice = matchingLangVoices.find(v => v.name === selectedVoiceName);

    if (!voice && matchingLangVoices.length > 0) {
      const maleHints = ['hemant', 'madhur', 'prabhat', 'ravi', 'david', 'mark', 'guy', 'male'];
      const femaleHints = ['swara', 'heera', 'kalpana', 'neerja', 'zira', 'hazel', 'susan', 'aria', 'jenny', 'female', 'हिन्दी'];
      const hints = gender === 'male' ? maleHints : femaleHints;

      voice = matchingLangVoices.find(v =>
        hints.some(hint => v.name.toLowerCase().includes(hint))
      ) || matchingLangVoices[0];
    }

    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }

    activeUtteranceRef.current = utterance;

    utterance.onstart = () => {
      if (speakSafetyTimerRef.current) clearTimeout(speakSafetyTimerRef.current);
      speakSafetyTimerRef.current = setTimeout(
        resumeRecognitionAfterSpeech,
        Math.max(4500, text.length * 160)
      );
    };
    utterance.onend = () => {
      activeUtteranceRef.current = null;
      resumeRecognitionAfterSpeech();
    };
    utterance.onerror = () => {
      activeUtteranceRef.current = null;
      resumeRecognitionAfterSpeech();
    };

    speakSafetyTimerRef.current = setTimeout(
      resumeRecognitionAfterSpeech,
      Math.max(6000, text.length * 180)
    );

    speakDelayTimerRef.current = setTimeout(() => {
      speakDelayTimerRef.current = null;
      try { window.speechSynthesis.resume(); } catch (_) {}
      window.speechSynthesis.speak(utterance);
    }, 250);
  };

  const splitIntoTtsChunks = (rawText, maxLen = 180) => {
    const clean = rawText.replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];

    const sentences = clean.match(/[^।.!?\n]+[।.!?\n]*/g) || [clean];
    const chunks = [];
    let current = '';

    for (const sentence of sentences) {
      const part = sentence.trim();
      if (!part) continue;
      if ((current + ' ' + part).trim().length <= maxLen) {
        current = (current + ' ' + part).trim();
      } else {
        if (current) chunks.push(current);
        if (part.length <= maxLen) {
          current = part;
        } else {
          // Split extra-long single sentences on word boundaries
          const words = part.split(' ');
          let slice = '';
          for (const w of words) {
            if ((slice + ' ' + w).trim().length <= maxLen) {
              slice = (slice + ' ' + w).trim();
            } else {
              if (slice) chunks.push(slice);
              slice = w.slice(0, maxLen);
            }
          }
          current = slice;
        }
      }
    }
    if (current) chunks.push(current);
    return chunks;
  };

  // Audio Playback Synthesis function (chunked MP3 + padded Web Audio buffer + in-memory cache)
  const speakText = async (text, gender, force = false, explicitTargetLang = null) => {
    if ((!speakOutputRef.current && !force) || !text?.trim()) return;
    const activeTarget = explicitTargetLang || targetLangRef.current;
    const useEarbudsZeroLag = earbudsModeRef.current;
    const sessionId = ++speakSessionIdRef.current;

    if (speakDelayTimerRef.current) {
      clearTimeout(speakDelayTimerRef.current);
      speakDelayTimerRef.current = null;
    }
    if (speakSafetyTimerRef.current) {
      clearTimeout(speakSafetyTimerRef.current);
      speakSafetyTimerRef.current = null;
    }
    activeUtteranceRef.current = null;
    if (recognitionRestartTimerRef.current) {
      clearTimeout(recognitionRestartTimerRef.current);
      recognitionRestartTimerRef.current = null;
    }

    stopActivePlayback();

    // Only pause SpeechRecognition on Speakers; Earbuds stay full-duplex with zero mic gap
    if (!useEarbudsZeroLag) {
      isSpeakingRef.current = true;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (_) {
          // ignore
        }
      }
    }

    try {
      const ctx = await ensurePlaybackAudioContext();
      if (!ctx) throw new Error('AudioContext unavailable');

      const chunks = splitIntoTtsChunks(text, 180);
      const getDecodedChunk = async (chunkText) => {
        const cacheKey = `${activeTarget}::${chunkText}`;
        let decoded = ttsBufferCacheRef.current.get(cacheKey);
        if (!decoded) {
          const ttsUrl = `/api/tts?targetLanguage=${encodeURIComponent(activeTarget)}&text=${encodeURIComponent(chunkText)}`;
          const res = await fetch(ttsUrl);
          if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);

          const arrayBuffer = await res.arrayBuffer();
          decoded = await ctx.decodeAudioData(arrayBuffer);

          if (ttsBufferCacheRef.current.size >= 50) {
            const oldest = ttsBufferCacheRef.current.keys().next().value;
            ttsBufferCacheRef.current.delete(oldest);
          }
          ttsBufferCacheRef.current.set(cacheKey, decoded);
        }
        return decoded;
      };

      for (let idx = 0; idx < chunks.length; idx++) {
        if (speakSessionIdRef.current !== sessionId) return;
        if (!force && !isListeningRef.current) {
          isSpeakingRef.current = false;
          return;
        }

        const decoded = await getDecodedChunk(chunks[idx]);
        if (speakSessionIdRef.current !== sessionId) return;

        // Prepend silence lead-in only on first chunk so multi-chunk speech flows seamlessly
        const padSeconds = idx === 0 ? (useEarbudsZeroLag ? 0.08 : 0.26) : 0;
        const padSamples = Math.floor(ctx.sampleRate * padSeconds);
        let bufferToPlay = decoded;
        if (padSamples > 0) {
          const padded = ctx.createBuffer(
            decoded.numberOfChannels,
            decoded.length + padSamples,
            ctx.sampleRate
          );
          for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
            padded.getChannelData(ch).set(decoded.getChannelData(ch), padSamples);
          }
          bufferToPlay = padded;
        }

        const activeRate = customRateRef.current;
        const activePitch = customPitchRef.current;
        await new Promise((resolve) => {
          const source = ctx.createBufferSource();
          source.buffer = bufferToPlay;
          source.playbackRate.value = activeRate;
          if (activePitch !== 1.0) {
            source.detune.value = (activePitch - 1.0) * 400;
          }

          const gainNode = ctx.createGain();
          gainNode.gain.value = volumeRef.current;

          source.connect(gainNode);
          gainNode.connect(ctx.destination);

          activeAudioSourceRef.current = source;

          const estimatedMs = Math.ceil((bufferToPlay.duration / Math.max(activeRate, 0.5)) * 1000) + 1500;
          if (speakSafetyTimerRef.current) clearTimeout(speakSafetyTimerRef.current);
          speakSafetyTimerRef.current = setTimeout(() => {
            if (activeAudioSourceRef.current === source) {
              try { source.stop(); } catch (_) {}
              activeAudioSourceRef.current = null;
            }
            resolve();
          }, estimatedMs);

          source.onended = () => {
            if (speakSafetyTimerRef.current) {
              clearTimeout(speakSafetyTimerRef.current);
              speakSafetyTimerRef.current = null;
            }
            if (activeAudioSourceRef.current === source) {
              activeAudioSourceRef.current = null;
            }
            resolve();
          };

          source.start(0);
        });
      }

      if (speakSessionIdRef.current === sessionId && !useEarbudsZeroLag) {
        resumeRecognitionAfterSpeech();
      }
    } catch (err) {
      console.warn('MP3 TTS failed, falling back to browser speechSynthesis:', err.message);
      if (speakSessionIdRef.current === sessionId) {
        speakWithBrowserSynthesis(text, gender, activeTarget);
      }
    }
  };

  // Process a recorded audio chunk and send to Gemini Backup backend
  const processAudioChunk = async (audioBlob, mimeType) => {
    if (audioBlob.size < 1000) return; // Ignore empty/tiny chunks

    const activeTarget = targetLangRef.current;
    const activePronunciation = pronunciationLangRef.current;

    try {
      const formData = new FormData();
      formData.append('targetLanguage', activeTarget);
      formData.append('pronunciationLanguage', activePronunciation);
      formData.append('mimeType', mimeType);
      formData.append('model', model);
      formData.append('audio', audioBlob);

      const headers = {};
      if (apiKey) {
        headers['x-api-key'] = apiKey;
      }

      const response = await fetch('/api/translate-audio', {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Server error translating audio.');
      }

      const data = await response.json();

      if (data.translation && data.translation.trim()) {
        const newSubtitle = {
          id: Math.random().toString(36).substr(2, 9),
          originalText: data.originalText,
          translation: data.translation,
          pronunciation: data.pronunciation || '',
          targetLang: activeTarget,
          gender: data.gender || 'unknown',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        };

        setTranslations(prev => [...prev, newSubtitle]);
        speakText(data.translation, data.gender, false, activeTarget);
      }
    } catch (err) {
      console.error('Gemini audio chunk translation failed:', err);
      if (autoFallbackRef.current && mode === 'ambient' && isListeningRef.current) {
        stopListening();
        setEngineMode('keyless');
        setStatus({
          type: 'info',
          message: 'Gemini Backup failed — auto-switching to Chrome Keyless (Main)...'
        });
        await startLocalSpeechRecognition();
        return;
      }
      setStatus({ 
        type: 'error', 
        message: `Gemini Backup failed: ${err.message}` 
      });
    }
  };

  // Local Web Speech Recognition Mode (100% Free, keyless primary engine)
  const startLocalSpeechRecognition = async () => {
    try {
      if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        throw new Error("Browser Speech Recognition is not supported in this browser. Try Google Chrome or use Gemini AI (Backup).");
      }

      const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      let audioStream = null;

      // Desktop browsers share mic between getUserMedia (visualizer/pitch) and SpeechRecognition.
      // Android/mobile OSes grant exclusive mic access, so skip getUserMedia on mobile so SpeechRecognition hears clearly.
      if (!isMobileDevice) {
        audioStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          },
          video: false
        });
      }

      setStream(audioStream);
      setIsListening(true);
      isListeningRef.current = true;
      isSpeakingRef.current = false;
      processedResultIndexRef.current = 0;
      lastTranscriptRef.current = { text: '', time: 0 };

      const recognitionLocale = getRecognitionLocale(sourceLangRef.current, targetLangRef.current);

      setStatus({ type: 'success', message: `EchoSync Active: [Keyless Main • ${recognitionLocale} → ${targetLangRef.current}]` });

      // 2. Set up client-side VAD & Pitch / Gender Classifier (desktop stream only)
      clientGenderRef.current = 'unknown';
      setIsVoiceActive(false);

      if (audioStream) {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const source = audioContext.createMediaStreamSource(audioStream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 2048; // Higher FFT size for pitch resolution
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const sampleRate = audioContext.sampleRate;

        let intervalId = setInterval(() => {
          if (!audioStream.active) {
            clearInterval(intervalId);
            return;
          }
          if (isSpeakingRef.current) {
            setIsVoiceActive(false);
            return;
          }

          // Get volume level
          analyser.getByteTimeDomainData(dataArray);
          let peak = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const val = Math.abs(dataArray[i] - 128);
            if (val > peak) peak = val;
          }
          const vol = peak / 128;

          if (vol > 0.02) {
            setIsVoiceActive(true);

            // Classify pitch frequency to estimate gender
            const freqData = new Uint8Array(analyser.frequencyBinCount);
            analyser.getByteFrequencyData(freqData);

            const binWidth = sampleRate / 2048;
            const minBin = Math.floor(80 / binWidth);
            const maxBin = Math.ceil(300 / binWidth);

            let maxVal = -1;
            let peakBin = -1;
            for (let i = minBin; i <= maxBin; i++) {
              if (freqData[i] > maxVal) {
                maxVal = freqData[i];
                peakBin = i;
              }
            }

            if (maxVal > 40) {
              const pitch = peakBin * binWidth;
              if (pitch > 80 && pitch < 160) {
                clientGenderRef.current = 'male';
              } else if (pitch >= 160 && pitch < 300) {
                clientGenderRef.current = 'female';
              }
            }
          } else {
            setIsVoiceActive(false);
          }
        }, 100);

        vadCleanupRef.current = () => {
          clearInterval(intervalId);
          audioContext.close().catch(() => {});
        };
      } else {
        vadCleanupRef.current = null;
      }

      // 3. Setup Browser Speech Recognition factory (fresh instance guarantees clean locale switches)
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

      const spawnRecognition = (delayMs = 0) => {
        if (recognitionRestartTimerRef.current) {
          clearTimeout(recognitionRestartTimerRef.current);
          recognitionRestartTimerRef.current = null;
        }

        if (recognitionRef.current) {
          const prev = recognitionRef.current;
          recognitionRef.current = null;
          prev.onend = null;
          prev.onerror = null;
          prev.onresult = null;
          prev.onspeechstart = null;
          prev.onspeechend = null;
          try { prev.abort(); } catch (_) {}
        }

        const runStart = () => {
          if (!isListeningRef.current || isSpeakingRef.current || (audioStream && !audioStream.active)) return;

          const activeLocale = getRecognitionLocale(sourceLangRef.current, targetLangRef.current);
          const recognition = new SpeechRecognition();
          // Android Chrome continuous=true often hangs/duplicates; single-utterance restart is rock-solid on mobile
          recognition.continuous = !isMobileDevice;
          recognition.interimResults = true;
          recognition.maxAlternatives = 1;
          recognition.lang = activeLocale;

          let preventAutoRestart = false;

          recognition.onstart = () => {
            processedResultIndexRef.current = 0;
            setInterimText('');
          };

          if (isMobileDevice) {
            recognition.onspeechstart = () => setIsVoiceActive(true);
            recognition.onspeechend = () => setIsVoiceActive(false);
          }

          recognition.onresult = async (event) => {
            if (isSpeakingRef.current && !earbudsModeRef.current) return;

            const finalParts = [];
            const interimParts = [];
            const startIdx = Math.max(event.resultIndex || 0, processedResultIndexRef.current);
            for (let i = startIdx; i < event.results.length; i++) {
              const result = event.results[i];
              const part = result[0]?.transcript?.trim();
              if (!part) continue;
              if (result.isFinal) {
                processedResultIndexRef.current = i + 1;
                finalParts.push(part);
              } else {
                interimParts.push(part);
              }
            }

            setInterimText(interimParts.join(' ').trim());

            const resultText = finalParts.join(' ').trim();
            if (!resultText) return;
            setInterimText('');

            // Deduplicate identical consecutive utterances within 2.5 seconds
            const normalized = resultText.toLowerCase();
            const now = Date.now();
            if (
              normalized === lastTranscriptRef.current.text &&
              now - lastTranscriptRef.current.time < 2500
            ) {
              return;
            }
            lastTranscriptRef.current = { text: normalized, time: now };

            const activeSource = sourceLangRef.current;
            const activeTarget = targetLangRef.current;
            const activePronunciation = pronunciationLangRef.current;
            const currentLocale = getRecognitionLocale(activeSource, activeTarget);

            const detectedGender = clientGenderRef.current;
            setStatus({ type: 'info', message: 'Translating speech...' });

            try {
              const data = await translateFreeSmart(
                resultText,
                activeSource,
                activeTarget,
                activePronunciation
              );

              if (data?.translation) {
                const newSubtitle = {
                  id: Math.random().toString(36).substr(2, 9),
                  originalText: resultText,
                  translation: data.translation,
                  pronunciation: data.pronunciation || '',
                  targetLang: activeTarget,
                  gender: detectedGender,
                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                };

                setTranslations(prev => [...prev, newSubtitle]);
                speakText(data.translation, detectedGender, false, activeTarget);
                setStatus({ type: 'success', message: `EchoSync Active: [Keyless Main • ${currentLocale} → ${activeTarget}]` });
              }
            } catch (err) {
              console.error("Free translation failed:", err);
              setStatus({ type: 'error', message: 'Free translation failed. Check internet connection or try Gemini Key.' });
            }
          };

          recognition.onerror = (event) => {
            if (event.error === 'aborted' || event.error === 'no-speech') return;
            console.error("Browser speech recognition error:", event.error);
            if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
              preventAutoRestart = true;
              setStatus({ type: 'error', message: 'Microphone/Speech permission blocked. Allow mic permission in Chrome / App Settings.' });
            } else if (event.error === 'audio-capture') {
              preventAutoRestart = true;
              setStatus({ type: 'error', message: 'No microphone audio detected. Close other apps using mic and try again.' });
            } else if (event.error === 'language-not-supported') {
              preventAutoRestart = true;
              setStatus({ type: 'error', message: `${activeLocale} speech recognition not supported in this browser. Use Google Chrome or add a Gemini Key.` });
            } else if (event.error === 'network') {
              preventAutoRestart = true;
              setStatus({ type: 'error', message: 'Browser SpeechRecognition network error (requires Google Chrome online, or add a Gemini Key).' });
            }
          };

          recognition.onend = () => {
            if (
              !preventAutoRestart &&
              isListeningRef.current &&
              !isSpeakingRef.current &&
              (!audioStream || audioStream.active) &&
              recognitionRef.current === recognition
            ) {
              spawnRecognition(isMobileDevice ? 120 : 150);
            }
          };

          recognitionRef.current = recognition;
          try {
            recognition.start();
          } catch (e) {
            console.warn('Recognition start retry scheduled:', e);
            spawnRecognition(250);
          }
        };

        if (delayMs > 0) {
          recognitionRestartTimerRef.current = setTimeout(runStart, delayMs);
        } else {
          runStart();
        }
      };

      startFreshRecognitionRef.current = spawnRecognition;
      spawnRecognition(0);

    } catch (err) {
      console.error("Failed to start Local Speech Mode:", err);
      setStatus({ type: 'error', message: err.message });
      isListeningRef.current = false;
      setIsListening(false);
    }
  };

  // Start Streaming
  const startListening = async () => {
    try {
      setStatus({ type: 'info', message: 'Initializing audio capture stream...' });
      // Keep audio output awake & clear stale queues on user gesture
      await ensurePlaybackAudioContext();
      window.speechSynthesis?.cancel(); // clear queue
      audioChunksRef.current = [];

      // Route to Chrome Keyless (Main) by default, or Gemini AI (Backup) when selected
      if (engineModeRef.current === 'keyless') {
        if (mode === 'ambient') {
          await startLocalSpeechRecognition();
          return;
        }
        if (!apiKey) {
          throw new Error('Device Audio requires Gemini AI (Backup) with an API Key. Switch to Ambient Mic for Chrome Keyless (Main), or paste a Gemini Key in Settings.');
        }
      } else if (!apiKey) {
        if (mode === 'ambient' && autoFallbackRef.current) {
          setEngineMode('keyless');
          await startLocalSpeechRecognition();
          return;
        }
        throw new Error('Gemini AI (Backup) requires a Gemini API Key in Audio & Engine Settings.');
      }

      let audioStream;

      if (mode === 'ambient') {
        audioStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          },
          video: false
        });
      } else {
        // Device Audio Mode (capturing display output stream)
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            width: 320,
            height: 240,
            frameRate: 5
          },
          audio: true
        });

        const audioTracks = displayStream.getAudioTracks();
        if (audioTracks.length === 0) {
          displayStream.getTracks().forEach(t => t.stop());
          throw new Error('No audio channel detected. Make sure to tick the "Share audio" checkbox when choosing your browser tab or screen!');
        }

        // Stop video tracks immediately since we only need the audio
        displayStream.getVideoTracks().forEach(t => t.stop());
        audioStream = new MediaStream(audioTracks);
      }

      setStream(audioStream);
      setIsListening(true);
      isListeningRef.current = true;
      setStatus({ type: 'success', message: `EchoSync Listening: [${mode === 'ambient' ? 'Microphone' : 'Tab Audio'}]` });

      // Start Volume Monitor (Voice Activity Detection - VAD)
      speechDetectedRef.current = false;
      setIsVoiceActive(false);

      if (vadCleanupRef.current) vadCleanupRef.current();

      try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const source = audioContext.createMediaStreamSource(audioStream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        let intervalId = setInterval(() => {
          if (!audioStream.active) {
            clearInterval(intervalId);
            return;
          }
          analyser.getByteTimeDomainData(dataArray);
          let peak = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const val = Math.abs(dataArray[i] - 128);
            if (val > peak) peak = val;
          }
          const vol = peak / 128;
          // Threshold of 0.02 filters background noise/murmuring, catches clear speech
          if (vol > 0.02) {
            speechDetectedRef.current = true;
            setIsVoiceActive(true);
          } else {
            setIsVoiceActive(false);
          }
        }, 100);

        vadCleanupRef.current = () => {
          clearInterval(intervalId);
          audioContext.close().catch(() => {});
        };
      } catch (err) {
        console.warn("Failed to set up VAD audio context, defaulting to always send:", err);
        speechDetectedRef.current = true;
      }

      // Start recording in chunks
      // We will record 4-second intervals.
      // To prevent gaps or latency, we record continuously, stopping and restarting the recorder every 4.5 seconds.
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/ogg';
      
      const startNewRecorder = () => {
        const recorder = new MediaRecorder(audioStream, { mimeType });
        mediaRecorderRef.current = recorder;
        audioChunksRef.current = [];

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
          if (speechDetectedRef.current) {
            processAudioChunk(audioBlob, mimeType);
          } else {
            console.log("VAD: Silence or murmur detected (chunk skipped to save API quota).");
            setStatus({ type: 'info', message: 'VAD: No speech detected (skipped API call).' });
          }
          // Reset speech detection flag for the next chunk
          speechDetectedRef.current = false;
        };

        recorder.start();

        // Automatically stop after 4 seconds to trigger data upload, then trigger restart
        recordingIntervalRef.current = setTimeout(() => {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
          if (isListeningRef.current && audioStream.active) {
            startNewRecorder();
          }
        }, 4000);
      };

      startNewRecorder();

    } catch (err) {
      console.error('Failed to start audio listening:', err);
      setStatus({ 
        type: 'error', 
        message: err.name === 'NotAllowedError' 
          ? 'Permission denied. Please grant microphone/screen share audio permissions.' 
          : err.message 
      });
      isListeningRef.current = false;
      setIsListening(false);
    }
  };

  // Stop Streaming
  const stopListening = () => {
    speakSessionIdRef.current++;
    isListeningRef.current = false;
    isSpeakingRef.current = false;
    setIsListening(false);
    setIsVoiceActive(false);
    setInterimText('');
    setStatus({ type: 'info', message: 'Translation stopped.' });

    if (speakDelayTimerRef.current) {
      clearTimeout(speakDelayTimerRef.current);
      speakDelayTimerRef.current = null;
    }
    if (speakSafetyTimerRef.current) {
      clearTimeout(speakSafetyTimerRef.current);
      speakSafetyTimerRef.current = null;
    }
    activeUtteranceRef.current = null;
    if (recognitionRestartTimerRef.current) {
      clearTimeout(recognitionRestartTimerRef.current);
      recognitionRestartTimerRef.current = null;
    }

    startFreshRecognitionRef.current = null;
    if (recognitionRef.current) {
      recognitionRef.current.onend = null;
      recognitionRef.current.onerror = null;
      recognitionRef.current.onresult = null;
      try { recognitionRef.current.stop(); } catch (_) {}
      recognitionRef.current = null;
    }

    if (recordingIntervalRef.current) {
      clearTimeout(recordingIntervalRef.current);
    }

    if (vadCleanupRef.current) {
      vadCleanupRef.current();
      vadCleanupRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }

    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    
    stopKeepAliveAudio();
  };

  const clearHistory = () => {
    setTranslations([]);
  };

  // Global keyboard shortcuts (Alt+S swap languages, Alt+M mute/unmute, Alt+L start/stop)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!e.altKey) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        const effectiveSource = sourceLangRef.current === 'Auto-Detect' ? 'English' : sourceLangRef.current;
        const prevTarget = targetLangRef.current;
        setSourceLang(prevTarget);
        setTargetLang(effectiveSource);
      } else if (key === 'm') {
        e.preventDefault();
        setSpeakOutput((prev) => !prev);
      } else if (key === 'l') {
        e.preventDefault();
        if (isListeningRef.current) {
          stopListening();
        } else {
          startListening();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const exportTranscript = () => {
    if (translations.length === 0) return;
    const lines = translations.map((item) => {
      const parts = [`[${item.timestamp}] (${item.gender || 'voice'})`];
      if (item.originalText) parts.push(`Original: ${item.originalText}`);
      parts.push(`Translation (${item.targetLang || targetLang}): ${item.translation}`);
      if (item.pronunciation) parts.push(`Sounds like: ${item.pronunciation}`);
      return parts.join('\n');
    });
    const blob = new Blob([lines.join('\n\n---\n\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `echosync-transcript-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    const onPopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Enforce separate routes: /login (or /register) when signed out, /app when signed in
  useEffect(() => {
    const isAuthRoute = currentPath === '/login' || currentPath === '/register' || currentPath === '/signup';
    if (!authUser && !isAuthRoute) {
      navigateTo('/login', true);
    } else if (authUser && (isAuthRoute || currentPath === '/')) {
      navigateTo('/app', true);
    }
  }, [authUser, currentPath]);

  useEffect(() => {
    const token = localStorage.getItem('echosync_auth_token');
    if (!token) return;
    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setAuthUser(data.user);
          localStorage.setItem('echosync_auth_user', JSON.stringify(data.user));
        } else {
          localStorage.removeItem('echosync_auth_token');
          localStorage.removeItem('echosync_auth_user');
          setAuthUser(null);
          navigateTo('/login', true);
        }
      })
      .catch(() => {});
  }, []);

  const handleAuthSuccess = (user, token) => {
    localStorage.setItem('echosync_auth_token', token);
    localStorage.setItem('echosync_auth_user', JSON.stringify(user));
    setAuthUser(user);
    setStatus({ type: 'success', message: `Signed in as ${user.name || user.email}` });
    navigateTo('/app');
  };

  const handleLogout = () => {
    if (isListeningRef.current) {
      stopListening();
    }
    fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    localStorage.removeItem('echosync_auth_token');
    localStorage.removeItem('echosync_auth_user');
    setAuthUser(null);
    setStatus({ type: 'info', message: 'Signed out.' });
    navigateTo('/login');
  };

  const toggleFavorite = (item) => {
    setFavorites((prev) => {
      const exists = prev.some(
        (f) => f.translation === item.translation && f.targetLang === item.targetLang
      );
      if (exists) {
        return prev.filter(
          (f) => !(f.translation === item.translation && f.targetLang === item.targetLang)
        );
      }
      return [
        {
          id: item.id || Math.random().toString(36).substr(2, 9),
          translation: item.translation,
          targetLang: item.targetLang || targetLangRef.current,
          gender: item.gender || 'female'
        },
        ...prev
      ].slice(0, 12);
    });
  };

  // Sync live captions into floating Document PiP / Mini Window if open
  useEffect(() => {
    const win = miniWindowRef.current;
    if (!win || win.closed) return;
    const container = win.document.getElementById('echosync-mini-feed');
    if (!container) return;

    container.replaceChildren();
    const recent = translations.slice(-3);
    if (recent.length === 0 && !interimText) {
      const empty = win.document.createElement('div');
      empty.className = 'mini-empty';
      empty.textContent = 'Awaiting live translation...';
      container.appendChild(empty);
    } else {
      for (const item of recent) {
        const card = win.document.createElement('div');
        card.className = 'mini-card';

        if (item.originalText) {
          const orig = win.document.createElement('div');
          orig.className = 'mini-orig';
          orig.textContent = `"${item.originalText}"`;
          card.appendChild(orig);
        }
        const trans = win.document.createElement('div');
        trans.className = 'mini-trans';
        trans.textContent = item.translation;
        card.appendChild(trans);

        if (item.pronunciation) {
          const pron = win.document.createElement('div');
          pron.className = 'mini-pron';
          pron.textContent = `Sounds like: ${item.pronunciation}`;
          card.appendChild(pron);
        }
        container.appendChild(card);
      }
      if (interimText) {
        const live = win.document.createElement('div');
        live.className = 'mini-interim';
        live.textContent = `Hearing: "${interimText}"...`;
        container.appendChild(live);
      }
    }
    container.scrollTop = container.scrollHeight;
  }, [translations, interimText, isMiniOpen]);

  const toggleMiniWindow = async () => {
    if (miniWindowRef.current && !miniWindowRef.current.closed) {
      miniWindowRef.current.close();
      miniWindowRef.current = null;
      setIsMiniOpen(false);
      return;
    }

    try {
      let win;
      if ('documentPictureInPicture' in window) {
        win = await window.documentPictureInPicture.requestWindow({ width: 460, height: 280 });
      } else {
        win = window.open('', 'EchoSyncMini', 'width=460,height=280,resizable=yes');
      }
      if (!win) {
        setStatus({ type: 'error', message: 'Popup blocked. Allow popups to open Mini Window.' });
        return;
      }

      const style = win.document.createElement('style');
      style.textContent = `
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #070a17; color: #f8fafc; font-family: 'Segoe UI', system-ui, sans-serif; padding: 12px; display: flex; flex-direction: column; height: 100vh; }
        .mini-header { display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 700; color: #818cf8; margin-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 6px; }
        #echosync-mini-feed { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; }
        .mini-card { background: rgba(15, 23, 42, 0.8); border-left: 3px solid #818cf8; padding: 8px 10px; border-radius: 8px; }
        .mini-orig { font-size: 12px; color: #94a3b8; font-style: italic; margin-bottom: 2px; }
        .mini-trans { font-size: 16px; font-weight: 700; color: #fff; }
        .mini-pron { font-size: 12px; color: #c7d2fe; margin-top: 3px; }
        .mini-interim { font-size: 12px; color: #6ee7b7; padding: 6px 8px; border: 1px dashed rgba(16,185,129,0.4); border-radius: 6px; }
        .mini-empty { color: #64748b; font-size: 13px; text-align: center; margin-top: 40px; }
      `;
      win.document.head.appendChild(style);
      win.document.title = 'EchoSync Mini Captions';

      const header = win.document.createElement('div');
      header.className = 'mini-header';
      header.textContent = 'EchoSync Live Mini Captions';
      const feed = win.document.createElement('div');
      feed.id = 'echosync-mini-feed';
      win.document.body.appendChild(header);
      win.document.body.appendChild(feed);

      win.addEventListener('pagehide', () => {
        miniWindowRef.current = null;
        setIsMiniOpen(false);
      });

      miniWindowRef.current = win;
      setIsMiniOpen(true);
    } catch (err) {
      console.error('Mini window error:', err);
      setStatus({ type: 'error', message: 'Could not open floating Mini Window.' });
    }
  };

  const handleQuickTranslate = async (text) => {
    const activeSource = sourceLangRef.current;
    const activeTarget = targetLangRef.current;
    const activePronunciation = pronunciationLangRef.current;
    const useGeminiFirst = engineModeRef.current === 'gemini' && !!apiKey;

    await ensurePlaybackAudioContext();

    try {
      let data = null;
      let usedEngine = 'Chrome Keyless (Main)';

      if (useGeminiFirst) {
        try {
          const gRes = await fetch('/api/translate-text', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': apiKey
            },
            body: JSON.stringify({
              text,
              targetLanguage: activeTarget,
              sourceLanguage: activeSource,
              pronunciationLanguage: activePronunciation,
              model
            })
          });
          if (!gRes.ok) {
            const errBody = await gRes.json().catch(() => ({}));
            throw new Error(errBody.error || `Gemini HTTP ${gRes.status}`);
          }
          data = await gRes.json();
          usedEngine = 'Gemini AI (Backup)';
        } catch (geminiErr) {
          if (!autoFallbackRef.current) throw geminiErr;
          console.warn('Gemini text translation failed, falling back to Chrome Keyless:', geminiErr.message);
          setStatus({ type: 'info', message: 'Gemini Backup failed — auto-fell back to Chrome Keyless (Main).' });
        }
      }

      if (!data) {
        data = await translateFreeSmart(
          text,
          activeSource,
          activeTarget,
          activePronunciation
        );
      }

      if (data?.translation) {
        const newSubtitle = {
          id: Math.random().toString(36).substr(2, 9),
          originalText: text,
          translation: data.translation,
          pronunciation: data.pronunciation || '',
          targetLang: activeTarget,
          gender: 'female',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        };
        setTranslations(prev => [...prev, newSubtitle]);
        if (usedEngine === 'Gemini AI (Backup)') {
          setStatus({ type: 'success', message: `Translated via ${usedEngine}` });
        }
        if (speakOutputRef.current) {
          speakText(data.translation, 'female', true, activeTarget);
        }
      }
    } catch (err) {
      console.error('Quick text translation failed:', err);
      setStatus({ type: 'error', message: `Translation failed: ${err.message}` });
    }
  };

  if (!authUser) {
    const authInitialMode = currentPath === '/register' || currentPath === '/signup' ? 'register' : 'login';
    return (
      <>
        <AuthPage
          initialMode={authInitialMode}
          onAuthSuccess={handleAuthSuccess}
          onOpenAbout={() => setIsAboutOpen(true)}
          statusMessage={status.message}
        />
        <AboutModal
          isOpen={isAboutOpen}
          onClose={() => setIsAboutOpen(false)}
        />
      </>
    );
  }

  return (
    <div className="app-container">
      {/* Header Area */}
      <header className="header">
        <div className="brand">
          <div className="brand-icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="36" height="36">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
              <line x1="12" x2="12" y1="19" y2="22"/>
            </svg>
          </div>
          <div>
            <h1>EchoSync</h1>
            <p>Real-Time Translation & Audiodub Companion</p>
          </div>
        </div>

        {/* Global Connection Status, Account & Mobile Install Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {installPrompt && (
            <button
              type="button"
              className="install-app-btn"
              onClick={async () => {
                try {
                  await installPrompt.prompt();
                  await installPrompt.userChoice;
                  setInstallPrompt(null);
                } catch (_) {}
              }}
            >
              <Smartphone size={15} />
              <span>Install App</span>
            </button>
          )}
          <button
            type="button"
            className="install-app-btn"
            onClick={() => setIsAboutOpen(true)}
            title="Learn how EchoSync works"
          >
            <Info size={14} />
            <span>About</span>
          </button>
          {authUser && (
            <button
              type="button"
              className="install-app-btn"
              onClick={handleLogout}
              title={`Signed in as ${authUser.email} — click to sign out`}
            >
              <User size={14} />
              <span>{authUser.name || authUser.email}</span>
              <LogOut size={14} style={{ opacity: 0.75 }} />
            </button>
          )}
          <div className={`status-badge ${status.type === 'error' ? 'error' : ''}`}>
            <div className="dot" />
            <span>{status.message}</span>
          </div>
        </div>
      </header>

      {/* Main Dashboard Layout */}
      <main className="dashboard-grid">
        {/* Left Column: Visualizer & Subtitles */}
        <div className="main-column">
          {/* Visualizer Panel */}
          <Visualizer 
            isListening={isListening} 
            stream={stream} 
            mode={mode} 
          />

          {isListening && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              marginTop: '-1rem',
              marginBottom: '1rem',
              fontSize: '0.85rem',
              fontWeight: 600,
              color: isVoiceActive ? '#10b981' : '#64748b',
              transition: 'all 0.3s ease'
            }}>
              <span style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: isVoiceActive ? '#10b981' : '#64748b',
                boxShadow: isVoiceActive ? '0 0 10px #10b981' : 'none',
                transition: 'all 0.3s ease'
              }} />
              <span>{isVoiceActive ? 'Speech Detected (Translating)' : 'Listening... (Silence/Murmur Filtered)'}</span>
            </div>
          )}

          {/* Subtitles Output Panel */}
          <Subtitles
            translations={translations}
            interimText={interimText}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
            onReplay={(text, gender, itemTargetLang) => speakText(text, gender, true, itemTargetLang)}
            onQuickTranslate={handleQuickTranslate}
            onToggleMiniWindow={toggleMiniWindow}
            isMiniOpen={isMiniOpen}
            targetLang={targetLang}
          />
          
          {translations.length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', flexWrap: 'wrap' }}>
              <button
                className="btn btn-secondary"
                onClick={exportTranscript}
                style={{ display: 'flex', gap: '0.5rem', fontSize: '0.85rem', padding: '0.65rem 1.1rem' }}
              >
                <Download size={14} />
                Export Transcript (.txt)
              </button>
              <button 
                className="btn btn-secondary" 
                onClick={clearHistory}
                style={{ display: 'flex', gap: '0.5rem', fontSize: '0.85rem', padding: '0.65rem 1.1rem' }}
              >
                <Trash2 size={14} />
                Clear Subtitle Feed
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Controls & Settings */}
        <div className="side-column">
          {/* Controls Config */}
          <Controls
            engineMode={engineMode}
            setEngineMode={setEngineMode}
            earbudsMode={earbudsMode}
            setEarbudsMode={setEarbudsMode}
            mode={mode}
            setMode={setMode}
            sourceLang={sourceLang}
            setSourceLang={setSourceLang}
            targetLang={targetLang}
            setTargetLang={setTargetLang}
            pronunciationLang={pronunciationLang}
            setPronunciationLang={setPronunciationLang}
            isListening={isListening}
            hasApiKey={!!apiKey}
            onStartListening={startListening}
            onStopListening={stopListening}
            speakOutput={speakOutput}
            setSpeakOutput={setSpeakOutput}
            volume={volume}
            setVolume={setVolume}
            disabled={false}
          />

          {/* Detailed Vocal Modulation Settings */}
          <Settings
            apiKey={apiKey}
            setApiKey={setApiKey}
            autoFallback={autoFallback}
            setAutoFallback={setAutoFallback}
            model={model}
            setModel={setModel}
            maleVoice={maleVoice}
            setMaleVoice={setMaleVoice}
            femaleVoice={femaleVoice}
            setFemaleVoice={setFemaleVoice}
            customPitch={customPitch}
            setCustomPitch={setCustomPitch}
            customRate={customRate}
            setCustomRate={setCustomRate}
          />
        </div>
      </main>

      {/* Mobile Thumb-Friendly Floating Action Dock (visible on <= 768px) */}
      <div className="mobile-dock" role="region" aria-label="Quick Mobile Controls">
        <button
          type="button"
          className="mobile-dock-btn"
          onClick={() => {
            const effectiveSource = sourceLang === 'Auto-Detect' ? 'English' : sourceLang;
            setSourceLang(targetLang);
            setTargetLang(effectiveSource);
          }}
          title="Swap Source and Target languages"
        >
          <ArrowLeftRight size={15} />
          <span>
            {sourceLang === 'Auto-Detect' ? 'AUTO' : (LOCALE_MAP[sourceLang]?.split('-')[0].toUpperCase() || sourceLang.slice(0, 3).toUpperCase())}
            {' ⇄ '}
            {LOCALE_MAP[targetLang]?.split('-')[0].toUpperCase() || targetLang.slice(0, 3).toUpperCase()}
          </span>
        </button>

        <button
          type="button"
          className={`btn btn-primary mobile-dock-main ${isListening ? 'recording-btn' : ''}`}
          onClick={isListening ? stopListening : startListening}
        >
          {isListening ? <Square size={16} /> : <Play size={16} />}
          <span>{isListening ? 'Stop' : 'Speak'}</span>
        </button>

        <button
          type="button"
          className="mobile-dock-btn"
          onClick={() => setSpeakOutput(!speakOutput)}
          title={speakOutput ? 'Mute audio' : 'Unmute audio'}
        >
          {speakOutput ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
      </div>

      <AboutModal
        isOpen={isAboutOpen}
        onClose={() => setIsAboutOpen(false)}
      />
    </div>
  );
};

export default App;
