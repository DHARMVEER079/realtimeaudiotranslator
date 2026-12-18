import React, { useState, useEffect } from 'react';
import { Settings2, Key, HelpCircle, Volume2, UserCheck } from 'lucide-react';

const Settings = ({
  apiKey,
  setApiKey,
  autoFallback,
  setAutoFallback,
  model,
  setModel,
  maleVoice,
  setMaleVoice,
  femaleVoice,
  setFemaleVoice,
  customPitch,
  setCustomPitch,
  customRate,
  setCustomRate,
  onSave
}) => {
  const [voices, setVoices] = useState([]);
  const [showKey, setShowKey] = useState(false);
  const [selectedMale, setSelectedMale] = useState('');
  const [selectedFemale, setSelectedFemale] = useState('');
  const [availableModels, setAvailableModels] = useState([
    { name: 'gemini-2.0-flash', displayName: 'Gemini 2.0 Flash (Recommended)' },
    { name: 'gemini-2.5-flash', displayName: 'Gemini 2.5 Flash (Newest)' },
    { name: 'gemini-1.5-flash', displayName: 'Gemini 1.5 Flash (Fallback)' },
    { name: 'gemini-1.5-pro', displayName: 'Gemini 1.5 Pro (High Reasoning)' }
  ]);

  useEffect(() => {
    if (!apiKey) return;
    
    // Fetch available models from backend for this API key
    fetch('/api/list-models', {
      headers: {
        'x-api-key': apiKey
      }
    })
    .then(res => {
      if (!res.ok) throw new Error();
      return res.json();
    })
    .then(data => {
      if (Array.isArray(data) && data.length > 0) {
        // Filter models to keep only those that support generation
        const filtered = data.filter(m => 
          m.name.includes('flash') || 
          m.name.includes('pro')
        );
        if (filtered.length > 0) {
          setAvailableModels(filtered.map(m => ({
            name: m.name,
            displayName: m.name.includes('2.0-flash') ? `${m.displayName || m.name} (Recommended)` : (m.displayName || m.name)
          })));
        }
      }
    })
    .catch(err => {
      console.warn("Failed to fetch custom models, using defaults:", err);
    });
  }, [apiKey]);

  useEffect(() => {
    const updateVoices = () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        const availableVoices = window.speechSynthesis.getVoices();
        setVoices(availableVoices);
        
        // Match default selections if not already set
        if (availableVoices.length > 0) {
          if (!maleVoice) {
            const defaultMale = availableVoices.find(v => 
              v.name.toLowerCase().includes('david') || 
              v.name.toLowerCase().includes('mark') || 
              v.name.toLowerCase().includes('male') ||
              v.name.toLowerCase().includes('ravi')
            ) || availableVoices[0];
            setMaleVoice(defaultMale.name);
            setSelectedMale(defaultMale.name);
          } else {
            setSelectedMale(maleVoice);
          }

          if (!femaleVoice) {
            const defaultFemale = availableVoices.find(v => 
              v.name.toLowerCase().includes('zira') || 
              v.name.toLowerCase().includes('hazel') || 
              v.name.toLowerCase().includes('susan') || 
              v.name.toLowerCase().includes('heera') ||
              v.name.toLowerCase().includes('female') ||
              v.name.toLowerCase().includes('google us english')
            ) || availableVoices[0];
            setFemaleVoice(defaultFemale.name);
            setSelectedFemale(defaultFemale.name);
          } else {
            setSelectedFemale(femaleVoice);
          }
        }
      }
    };

    updateVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
  }, [maleVoice, femaleVoice, setMaleVoice, setFemaleVoice]);

  const handleTestVoice = (gender) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();

    const text = gender === 'male' 
      ? 'Hello, this is your configured male translation voice.' 
      : 'Hello, this is your configured female translation voice.';
      
    const utterance = new SpeechSynthesisUtterance(text);
    const voiceName = gender === 'male' ? selectedMale : selectedFemale;
    const voice = voices.find(v => v.name === voiceName);
    
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    
    utterance.pitch = parseFloat(customPitch);
    utterance.rate = parseFloat(customRate);
    
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="card-panel">
      <div className="panel-header">
        <h3 className="panel-title">
          <Settings2 size={20} />
          Audio & Engine Settings
        </h3>
      </div>

      {/* Backup Engine: Gemini AI section */}
      <div className="settings-section">
        <div className="settings-section-title">
          <Key size={16} />
          <span>Backup Engine: Gemini AI (Optional)</span>
        </div>
        <div className="control-group" style={{ marginBottom: '1rem' }}>
          <label className="control-label" htmlFor="api-key-input">Gemini API Key (Backup)</label>
          <div style={{ display: 'flex', gap: '0.5rem', minWidth: 0 }}>
            <input
              id="api-key-input"
              type={showKey ? 'text' : 'password'}
              className="form-input"
              style={{ flex: 1, minWidth: 0, fontSize: '0.85rem' }}
              placeholder="Optional GEMINI_API_KEY for Backup Engine..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0 0.75rem', flexShrink: 0 }}
              onClick={() => setShowKey(!showKey)}
            >
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            Chrome Keyless is your primary engine. Add a key here only if you want to use Gemini AI Backup or Device Audio.
          </span>
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.8rem',
            color: '#cbd5e1',
            marginBottom: '1rem',
            cursor: 'pointer'
          }}
        >
          <input
            type="checkbox"
            checked={autoFallback}
            onChange={(e) => setAutoFallback(e.target.checked)}
            style={{ accentColor: '#818cf8', width: '15px', height: '15px' }}
          />
          <span>Auto-fallback to Chrome Keyless if Gemini Backup hits quota (429) or errors</span>
        </label>

        <div className="control-group">
          <label className="control-label" htmlFor="model-select">Gemini Model</label>
          <select
            id="model-select"
            className="form-select"
            value={model}
            onChange={(e) => setModel(e.target.value)}
          >
            {availableModels.map(m => (
              <option key={m.name} value={m.name}>
                {m.displayName}
              </option>
            ))}
          </select>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            If you get Quota Exceeded (429) errors on one model, try switching to another model.
          </span>
        </div>
      </div>

      {/* Voice Selection Profiles */}
      <div className="settings-section">
        <div className="settings-section-title">
          <UserCheck size={16} />
          <span>Voice Synthesis Profiles</span>
        </div>
        
        {/* Male Profile Selection */}
        <div className="control-group" style={{ marginBottom: '1rem' }}>
          <label className="control-label" htmlFor="male-voice-select">Male Vocal Speaker</label>
          <div style={{ display: 'flex', gap: '0.5rem', minWidth: 0 }}>
            <select
              id="male-voice-select"
              className="form-select"
              style={{ flex: 1, minWidth: 0 }}
              value={selectedMale}
              onChange={(e) => {
                setSelectedMale(e.target.value);
                setMaleVoice(e.target.value);
              }}
            >
              {voices.map((voice) => (
                <option key={voice.name} value={voice.name}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-secondary"
              title="Test male voice"
              style={{ padding: '0 0.75rem', flexShrink: 0 }}
              onClick={() => handleTestVoice('male')}
            >
              <Volume2 size={16} />
            </button>
          </div>
        </div>

        {/* Female Profile Selection */}
        <div className="control-group">
          <label className="control-label" htmlFor="female-voice-select">Female Vocal Speaker</label>
          <div style={{ display: 'flex', gap: '0.5rem', minWidth: 0 }}>
            <select
              id="female-voice-select"
              className="form-select"
              style={{ flex: 1, minWidth: 0 }}
              value={selectedFemale}
              onChange={(e) => {
                setSelectedFemale(e.target.value);
                setFemaleVoice(e.target.value);
              }}
            >
              {voices.map((voice) => (
                <option key={voice.name} value={voice.name}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-secondary"
              title="Test female voice"
              style={{ padding: '0 0.75rem', flexShrink: 0 }}
              onClick={() => handleTestVoice('female')}
            >
              <Volume2 size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Voice Characteristics Modifiers */}
      <div className="settings-section">
        <div className="settings-section-title">
          <Volume2 size={16} />
          <span>Vocal Modulation</span>
        </div>
        
        <div className="slider-container" style={{ marginBottom: '1rem' }}>
          <div className="slider-header">
            <span>Voice Pitch</span>
            <span>{customPitch}x</span>
          </div>
          <input
            type="range"
            className="slider"
            min="0.5"
            max="2.0"
            step="0.1"
            value={customPitch}
            onChange={(e) => setCustomPitch(parseFloat(e.target.value))}
          />
        </div>

        <div className="slider-container">
          <div className="slider-header">
            <span>Speech Speed Rate</span>
            <span>{customRate}x</span>
          </div>
          <input
            type="range"
            className="slider"
            min="0.5"
            max="2.0"
            step="0.1"
            value={customRate}
            onChange={(e) => setCustomRate(parseFloat(e.target.value))}
          />
        </div>
      </div>
    </div>
  );
};

export default Settings;
