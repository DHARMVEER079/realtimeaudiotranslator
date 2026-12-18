import React from 'react';
import { X, Sparkles, Cpu, Headphones, Globe, Smartphone, ShieldCheck } from 'lucide-react';

const AboutModal = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="About EchoSync">
      <div className="modal-card" style={{ maxWidth: '520px', maxHeight: '85vh', overflowY: 'auto' }}>
        <div className="panel-header" style={{ marginBottom: '1rem' }}>
          <h3 className="panel-title">
            <Sparkles size={20} />
            About EchoSync
          </h3>
          <button
            type="button"
            className="saved-phrase-remove"
            style={{ borderLeft: 'none', padding: '0.35rem' }}
            onClick={onClose}
            aria-label="Close about dialog"
          >
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: '0.9rem', color: '#cbd5e1', lineHeight: 1.55, marginBottom: '1.1rem' }}>
          <strong>EchoSync</strong> is a real-time voice &amp; text translation companion built for instant
          conversations across <strong>20 Indian</strong> and <strong>12 global</strong> languages—with live
          spoken audio output and phonetic <em>Sounds Like</em> pronunciation guides.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.84rem', color: '#94a3b8' }}>
          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
            <Cpu size={16} style={{ color: '#818cf8', flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong style={{ color: '#f8fafc' }}>Chrome Keyless (Main) + Gemini AI (Backup):</strong> Runs free out of the box with zero API keys required. Optionally add a Gemini key for Device/Tab Audio and automatic fallback.
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
            <Globe size={16} style={{ color: '#818cf8', flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong style={{ color: '#f8fafc' }}>Sounds Like &amp; Live Switching:</strong> View phonetic pronunciation in English or Indian scripts, swap languages anytime mid-session (<code style={{ color: '#c7d2fe' }}>Alt+S</code>), and pin favorite phrases.
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
            <Headphones size={16} style={{ color: '#818cf8', flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong style={{ color: '#f8fafc' }}>Earbuds (Fast) &amp; Chunked MP3 Voice:</strong> Full-duplex mode removes mic-pause lag when wearing earbuds, and long translations play seamlessly without cutting off.
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
            <Smartphone size={16} style={{ color: '#818cf8', flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong style={{ color: '#f8fafc' }}>Mobile PWA &amp; Mini Captions:</strong> Install directly onto Android/desktop over HTTPS, or pop out a floating Mini Window over YouTube, Zoom, or Meet.
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
            <ShieldCheck size={16} style={{ color: '#818cf8', flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong style={{ color: '#f8fafc' }}>Privacy &amp; Persistence:</strong> Your settings, saved phrases, and recent history stay locally in your browser; optional Sign In keeps sessions active via <code style={{ color: '#c7d2fe' }}>/api/health</code> &amp; <code style={{ color: '#c7d2fe' }}>/api/auth/login</code>.
            </div>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          style={{ width: '100%', padding: '0.75rem', marginTop: '1.25rem' }}
          onClick={onClose}
        >
          Got It
        </button>
      </div>
    </div>
  );
};

export default AboutModal;
