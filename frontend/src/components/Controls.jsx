import React from 'react';
import {
  Mic,
  Tv,
  Languages,
  Volume2,
  VolumeX,
  Play,
  Square,
  ArrowLeftRight,
  Cpu,
  Headphones,
  Speaker
} from 'lucide-react';
import {
  INDIAN_LANGUAGES_LIST,
  GLOBAL_LANGUAGES_LIST,
  PRONUNCIATION_SCRIPTS,
  QUICK_PAIR_PRESETS,
} from '../languages';

const Controls = ({
  engineMode,
  setEngineMode,
  earbudsMode,
  setEarbudsMode,
  mode,
  setMode,
  sourceLang,
  setSourceLang,
  targetLang,
  setTargetLang,
  pronunciationLang,
  setPronunciationLang,
  isListening,
  hasApiKey,
  onStartListening,
  onStopListening,
  speakOutput,
  setSpeakOutput,
  volume,
  setVolume,
  disabled
}) => {
  const handleSwapLanguages = () => {
    const effectiveSource = sourceLang === 'Auto-Detect' ? 'English' : sourceLang;
    setSourceLang(targetLang);
    setTargetLang(effectiveSource);
  };

  return (
    <div className="card-panel">
      <div className="panel-header">
        <h3 className="panel-title">
          <Languages size={20} />
          Control Dashboard
        </h3>
      </div>

      <div className="controls-bar" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
        {/* Translation Engine Selector: Chrome Keyless (Main) vs Gemini AI (Backup) */}
        <div className="control-group">
          <span className="control-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Cpu size={13} />
            Translation Engine
          </span>
          <div className="mode-selector">
            <button
              type="button"
              className={`mode-tab ${engineMode === 'keyless' ? 'active' : ''}`}
              onClick={() => !isListening && setEngineMode('keyless')}
              disabled={isListening}
              title="Primary free engine using Chrome SpeechRecognition + fast Google GTX translation & MP3 voice"
            >
              Chrome Keyless (Main)
            </button>
            <button
              type="button"
              className={`mode-tab ${engineMode === 'gemini' ? 'active' : ''}`}
              onClick={() => !isListening && setEngineMode('gemini')}
              disabled={isListening}
              title="Backup Gemini AI engine (supports Device Audio & multi-language auto-detect; requires API key)"
            >
              Gemini AI (Backup)
            </button>
          </div>
          {engineMode === 'gemini' && !hasApiKey && (
            <span style={{ fontSize: '0.72rem', color: '#fbbf24', lineHeight: 1.35 }}>
              No Gemini key entered — will auto-fallback to Chrome Keyless (Main) on Ambient Mic.
            </span>
          )}
        </div>

        {/* Mode Selector */}
        <div className="control-group">
          <span className="control-label">Capture Source Mode</span>
          <div className="mode-selector">
            <button
              type="button"
              className={`mode-tab ${mode === 'ambient' ? 'active' : ''}`}
              onClick={() => !isListening && setMode('ambient')}
              disabled={isListening}
              title="Capture sounds from microphone (great for ambient talks and conversations)"
            >
              <Mic size={16} />
              Ambient Mic
            </button>
            <button
              type="button"
              className={`mode-tab ${mode === 'device' ? 'active' : ''}`}
              onClick={() => {
                if (isListening) return;
                setMode('device');
                if (engineMode === 'keyless') setEngineMode('gemini');
              }}
              disabled={isListening}
              title="Capture system audio from a browser tab (uses Gemini AI Backup engine)"
            >
              <Tv size={16} />
              Device Audio
            </button>
          </div>
        </div>

        {/* Quick Pair Presets */}
        <div className="control-group" style={{ gap: '0.4rem' }}>
          <span className="control-label">Quick Language Pairs</span>
          <div className="preset-pills">
            {QUICK_PAIR_PRESETS.map((preset) => {
              const isActive = sourceLang === preset.source && targetLang === preset.target;
              return (
                <button
                  key={preset.label}
                  type="button"
                  className={`preset-pill ${isActive ? 'active' : ''}`}
                  onClick={() => {
                    setSourceLang(preset.source);
                    setTargetLang(preset.target);
                  }}
                  title={`Switch live to ${preset.source} → ${preset.target}`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Language Selection (Live-switchable anytime) */}
        <div className="control-group" style={{ gap: '0.55rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 36px minmax(0, 1fr)', gap: '0.5rem', alignItems: 'end' }}>
            <div className="control-group">
              <label className="control-label" htmlFor="source-lang-select">Source Language</label>
              <select
                id="source-lang-select"
                className="form-select"
                value={sourceLang}
                onChange={(e) => setSourceLang(e.target.value)}
              >
                <option value="Auto-Detect">Auto-Detect</option>
                <optgroup label="Indian Languages">
                  {INDIAN_LANGUAGES_LIST.map((lang) => (
                    <option key={`src-in-${lang.code}`} value={lang.code}>
                      {lang.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Global Languages">
                  {GLOBAL_LANGUAGES_LIST.map((lang) => (
                    <option key={`src-gl-${lang.code}`} value={lang.code}>
                      {lang.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleSwapLanguages}
              title="Swap Source and Target languages (works live!)"
              style={{ width: '36px', height: '42px', padding: 0, flexShrink: 0 }}
            >
              <ArrowLeftRight size={15} />
            </button>

            <div className="control-group">
              <label className="control-label" htmlFor="target-lang-select">Target Language</label>
              <select
                id="target-lang-select"
                className="form-select"
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
              >
                <optgroup label="Indian Languages">
                  {INDIAN_LANGUAGES_LIST.map((lang) => (
                    <option key={`tgt-in-${lang.code}`} value={lang.code}>
                      {lang.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Global Languages">
                  {GLOBAL_LANGUAGES_LIST.map((lang) => (
                    <option key={`tgt-gl-${lang.code}`} value={lang.code}>
                      {lang.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          {engineMode === 'keyless' && sourceLang === 'Auto-Detect' && (
            <span style={{ fontSize: '0.73rem', color: '#94a3b8', lineHeight: 1.35 }}>
              Chrome Keyless listens in English on Auto-Detect. Pick any Indian language above (or click ⇄) anytime—even while running.
            </span>
          )}
        </div>

        {/* Sounds Like / Pronunciation Script Selection */}
        <div className="control-group">
          <label className="control-label" htmlFor="pronunciation-lang-select">
            Sounds Like (Pronunciation Script)
          </label>
          <select
            id="pronunciation-lang-select"
            className="form-select"
            value={pronunciationLang}
            onChange={(e) => setPronunciationLang(e.target.value)}
          >
            {PRONUNCIATION_SCRIPTS.map((script) => (
              <option key={script.code} value={script.code}>
                {script.name}
              </option>
            ))}
          </select>
        </div>

        {/* Listening Setup: Speakers vs Earbuds (Zero-Lag) */}
        <div className="control-group">
          <span className="control-label">Listening Mode (Latency)</span>
          <div className="mode-selector">
            <button
              type="button"
              className={`mode-tab ${!earbudsMode ? 'active' : ''}`}
              onClick={() => setEarbudsMode(false)}
              title="Pauses mic while speaking so laptop speakers do not echo back"
            >
              <Speaker size={15} />
              Speakers
            </button>
            <button
              type="button"
              className={`mode-tab ${earbudsMode ? 'active' : ''}`}
              onClick={() => setEarbudsMode(true)}
              title="Never pauses mic while speaking — zero lag when wearing earbuds/headphones"
            >
              <Headphones size={15} />
              Earbuds (Fast)
            </button>
          </div>
        </div>

        {/* Speech Output Settings */}
        <div style={{ display: 'grid', gridTemplateColumns: '112px minmax(0, 1fr)', gap: '0.85rem', alignItems: 'center' }}>
          <div className="control-group">
            <span className="control-label">Speak Result</span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSpeakOutput(!speakOutput)}
              style={{ width: '100%', height: '42px', padding: 0 }}
              title={speakOutput ? 'Mute Speech synthesis' : 'Unmute Speech synthesis'}
            >
              {speakOutput ? <Volume2 size={18} /> : <VolumeX size={18} />}
              <span style={{ marginLeft: '0.25rem', fontSize: '0.9rem' }}>
                {speakOutput ? 'On' : 'Muted'}
              </span>
            </button>
          </div>

          <div className="control-group">
            <div className="slider-container">
              <div className="slider-header">
                <span>Output Volume</span>
                <span>{Math.round(volume * 100)}%</span>
              </div>
              <input
                type="range"
                className="slider"
                min="0"
                max="1"
                step="0.1"
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                disabled={!speakOutput}
              />
            </div>
          </div>
        </div>

        {/* Main Action Button */}
        <div style={{ marginTop: '0.25rem' }}>
          {!isListening ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onStartListening}
              style={{ width: '100%', padding: '1rem' }}
              disabled={disabled}
            >
              <Play size={18} />
              Start EchoSync Translation
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary recording-btn"
              onClick={onStopListening}
              style={{ width: '100%', padding: '1rem' }}
            >
              <Square size={18} />
              Stop Translation Stream
            </button>
          )}
          <div style={{ textAlign: 'center', fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            Shortcuts: Alt+L Start/Stop · Alt+S Swap · Alt+M Mute
          </div>
        </div>
      </div>
    </div>
  );
};

export default Controls;
