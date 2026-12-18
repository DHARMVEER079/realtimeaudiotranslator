import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  MessageSquare,
  Volume2,
  Copy,
  Check,
  Send,
  Star,
  PictureInPicture2,
  X,
  Search
} from 'lucide-react';

const Subtitles = ({
  translations,
  interimText,
  favorites = [],
  onToggleFavorite,
  onReplay,
  onQuickTranslate,
  onToggleMiniWindow,
  isMiniOpen,
  targetLang
}) => {
  const bottomRef = useRef(null);
  const [copiedId, setCopiedId] = useState(null);
  const [quickText, setQuickText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTranslations = searchQuery.trim()
    ? translations.filter((item) => {
        const q = searchQuery.toLowerCase();
        return (
          (item.originalText && item.originalText.toLowerCase().includes(q)) ||
          (item.translation && item.translation.toLowerCase().includes(q)) ||
          (item.pronunciation && item.pronunciation.toLowerCase().includes(q))
        );
      })
    : translations;

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [translations, interimText]);

  const handleCopy = async (item) => {
    const payload = item.pronunciation
      ? `${item.translation} (${item.pronunciation})`
      : item.translation;
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
    } catch (_) {}
  };

  const handleSubmitQuick = async (e) => {
    e.preventDefault();
    const trimmed = quickText.trim();
    if (!trimmed || !onQuickTranslate || isSending) return;
    setIsSending(true);
    try {
      await onQuickTranslate(trimmed);
      setQuickText('');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="card-panel subtitles-panel">
      <div className="panel-header" style={{ marginBottom: favorites.length > 0 ? '0.85rem' : '1.5rem' }}>
        <h3 className="panel-title">
          <Sparkles size={20} />
          Live Translations
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          {onToggleMiniWindow && (
            <button
              type="button"
              className="replay-btn"
              onClick={onToggleMiniWindow}
              title="Pop out a floating mini subtitle window over YouTube / Zoom / Meet"
              style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
            >
              <PictureInPicture2 size={14} />
              <span>{isMiniOpen ? 'Close Mini' : 'Mini Window'}</span>
            </button>
          )}
          <span style={{ fontSize: '0.85rem', color: '#818cf8', fontWeight: 600 }}>
            {translations.length} segments
          </span>
        </div>
      </div>

      {/* Saved / Pinned Quick-Play Phrases */}
      {favorites.length > 0 && (
        <div className="saved-phrases-bar">
          <span className="saved-phrases-label">
            <Star size={12} fill="currentColor" />
            Saved:
          </span>
          <div className="saved-phrases-list">
            {favorites.map((fav) => (
              <div key={fav.id} className="saved-phrase-chip">
                <button
                  type="button"
                  className="saved-phrase-play"
                  onClick={() => onReplay && onReplay(fav.translation, fav.gender, fav.targetLang)}
                  title={`Play "${fav.translation}"`}
                >
                  <Volume2 size={12} />
                  <span>{fav.translation}</span>
                </button>
                {onToggleFavorite && (
                  <button
                    type="button"
                    className="saved-phrase-remove"
                    onClick={() => onToggleFavorite(fav)}
                    title="Remove saved phrase"
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search filter when history grows */}
      {translations.length >= 4 && (
        <div className="subtitles-search">
          <Search size={14} style={{ color: '#94a3b8', flexShrink: 0 }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter conversation history..."
            className="subtitles-search-input"
          />
          {searchQuery && (
            <button
              type="button"
              className="saved-phrase-remove"
              style={{ borderLeft: 'none' }}
              onClick={() => setSearchQuery('')}
              title="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>
      )}

      <div className="subtitles-scroller">
        {filteredTranslations.length === 0 && !interimText ? (
          <div className="empty-state">
            <MessageSquare size={48} />
            <p style={{ fontWeight: 600, fontSize: '1.05rem', color: '#fff' }}>
              {searchQuery ? 'No matching translations found' : 'Awaiting Audio Feed...'}
            </p>
            <p style={{ fontSize: '0.85rem', maxWidth: '300px' }}>
              {searchQuery
                ? 'Try clearing the filter above to view all segments.'
                : 'Choose your languages and click "Start EchoSync Translation" — or type a phrase below to translate & speak right away.'}
            </p>
          </div>
        ) : (
          filteredTranslations.map((item, index) => {
            const isMale = item.gender === 'male';
            const isFemale = item.gender === 'female';
            const genderClass = isMale ? 'male' : isFemale ? 'female' : '';
            const genderLabel = isMale ? '♂ Male Voice' : isFemale ? '♀ Female Voice' : '🎤 Voice';
            const isCopied = copiedId === item.id;
            const isFav = favorites.some((f) => f.translation === item.translation && f.targetLang === item.targetLang);

            return (
              <div
                key={item.id || index}
                className={`subtitle-block ${genderClass}`}
              >
                <div className="subtitle-meta">
                  <span className="speaker-badge">
                    {genderLabel}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {onReplay && (
                      <button
                        type="button"
                        className="replay-btn"
                        title="Replay translated audio"
                        onClick={() => onReplay(item.translation, item.gender, item.targetLang)}
                      >
                        <Volume2 size={13} />
                        <span>Play</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="replay-btn"
                      title="Copy translation"
                      onClick={() => handleCopy(item)}
                    >
                      {isCopied ? <Check size={13} /> : <Copy size={13} />}
                      <span>{isCopied ? 'Copied' : 'Copy'}</span>
                    </button>
                    {onToggleFavorite && (
                      <button
                        type="button"
                        className={`replay-btn ${isFav ? 'fav-active' : ''}`}
                        title={isFav ? 'Remove from Saved Phrases' : 'Save phrase for 1-click replay'}
                        onClick={() => onToggleFavorite(item)}
                      >
                        <Star size={13} fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                    )}
                    <span>{item.timestamp || new Date().toLocaleTimeString()}</span>
                  </div>
                </div>

                {item.originalText && (
                  <div className="subtitle-original">
                    "{item.originalText}"
                  </div>
                )}

                <div className="subtitle-translated">
                  {item.translation}
                </div>

                {item.pronunciation && item.pronunciation.toLowerCase() !== item.translation.toLowerCase() && (
                  <div className="subtitle-pronunciation">
                    <span className="pronunciation-label">Sounds like:</span> {item.pronunciation}
                  </div>
                )}
              </div>
            );
          })
        )}

        {interimText && (
          <div className="interim-preview">
            <span className="interim-dot" />
            <span>Hearing: "{interimText}"...</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {onQuickTranslate && (
        <form className="quick-translate-form" onSubmit={handleSubmitQuick}>
          <input
            type="text"
            className="form-input"
            style={{ flex: 1, fontSize: '0.88rem', padding: '0.65rem 0.9rem' }}
            placeholder={`Type text to translate into ${targetLang} & speak...`}
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            disabled={isSending}
          />
          <button
            type="submit"
            className="btn btn-primary"
            style={{ padding: '0.65rem 1.1rem', fontSize: '0.88rem', flexShrink: 0 }}
            disabled={!quickText.trim() || isSending}
          >
            <Send size={15} />
            <span>{isSending ? 'Sending...' : 'Translate'}</span>
          </button>
        </form>
      )}
    </div>
  );
};

export default Subtitles;
