// Single source of truth for EchoSync languages, BCP-47 speech locales, and pronunciation scripts

export const INDIAN_LANGUAGES_LIST = [
  { name: 'Hindi (हिन्दी)', code: 'Hindi', locale: 'hi-IN', gtCode: 'hi' },
  { name: 'English (India)', code: 'English (India)', locale: 'en-IN', gtCode: 'en' },
  { name: 'Bengali (বাংলা)', code: 'Bengali', locale: 'bn-IN', gtCode: 'bn' },
  { name: 'Tamil (தமிழ்)', code: 'Tamil', locale: 'ta-IN', gtCode: 'ta' },
  { name: 'Telugu (తెలుగు)', code: 'Telugu', locale: 'te-IN', gtCode: 'te' },
  { name: 'Marathi (मराठी)', code: 'Marathi', locale: 'mr-IN', gtCode: 'mr' },
  { name: 'Gujarati (ગુજરાતી)', code: 'Gujarati', locale: 'gu-IN', gtCode: 'gu' },
  { name: 'Kannada (ಕನ್ನಡ)', code: 'Kannada', locale: 'kn-IN', gtCode: 'kn' },
  { name: 'Malayalam (മലയാളം)', code: 'Malayalam', locale: 'ml-IN', gtCode: 'ml' },
  { name: 'Punjabi (ਪੰਜਾਬੀ)', code: 'Punjabi', locale: 'pa-Guru-IN', gtCode: 'pa' },
  { name: 'Urdu (اردو)', code: 'Urdu', locale: 'ur-IN', gtCode: 'ur' },
  { name: 'Odia (ଓଡ଼ିଆ)', code: 'Odia', locale: 'or-IN', gtCode: 'or' },
  { name: 'Assamese (অসমীয়া)', code: 'Assamese', locale: 'as-IN', gtCode: 'as' },
  { name: 'Nepali (नेपाली)', code: 'Nepali', locale: 'ne-NP', gtCode: 'ne' },
  { name: 'Sanskrit (संस्कृतम्)', code: 'Sanskrit', locale: 'sa-IN', gtCode: 'sa' },
  { name: 'Maithili (मैथिली)', code: 'Maithili', locale: 'hi-IN', gtCode: 'mai' },
  { name: 'Konkani (कोंकणी)', code: 'Konkani', locale: 'kok-IN', gtCode: 'gom' },
  { name: 'Dogri (डोगरी)', code: 'Dogri', locale: 'hi-IN', gtCode: 'doi' },
  { name: 'Sindhi (سنڌي)', code: 'Sindhi', locale: 'sd-IN', gtCode: 'sd' },
  { name: 'Manipuri (ꯃꯩꯇꯩꯂꯣꯟ)', code: 'Manipuri', locale: 'mni-IN', gtCode: 'mni-Mtei' },
];

export const GLOBAL_LANGUAGES_LIST = [
  { name: 'English (US)', code: 'English', locale: 'en-US', gtCode: 'en' },
  { name: 'Spanish (Español)', code: 'Spanish', locale: 'es-ES', gtCode: 'es' },
  { name: 'French (Français)', code: 'French', locale: 'fr-FR', gtCode: 'fr' },
  { name: 'German (Deutsch)', code: 'German', locale: 'de-DE', gtCode: 'de' },
  { name: 'Japanese (日本語)', code: 'Japanese', locale: 'ja-JP', gtCode: 'ja' },
  { name: 'Mandarin (中文)', code: 'Mandarin', locale: 'zh-CN', gtCode: 'zh-CN' },
  { name: 'Arabic (العربية)', code: 'Arabic', locale: 'ar-SA', gtCode: 'ar' },
  { name: 'Italian (Italiano)', code: 'Italian', locale: 'it-IT', gtCode: 'it' },
  { name: 'Portuguese (Português)', code: 'Portuguese', locale: 'pt-PT', gtCode: 'pt' },
  { name: 'Russian (Русский)', code: 'Russian', locale: 'ru-RU', gtCode: 'ru' },
  { name: 'Korean (한국어)', code: 'Korean', locale: 'ko-KR', gtCode: 'ko' },
  { name: 'Turkish (Türkçe)', code: 'Turkish', locale: 'tr-TR', gtCode: 'tr' },
];

export const ALL_LANGUAGES = [...INDIAN_LANGUAGES_LIST, ...GLOBAL_LANGUAGES_LIST];

export const LOCALE_MAP = Object.fromEntries(
  ALL_LANGUAGES.map(lang => [lang.code, lang.locale])
);

export const LANG_CODE_MAP = Object.fromEntries(
  ALL_LANGUAGES.map(lang => [lang.code, lang.gtCode])
);

export const INDIAN_LANGUAGE_CODES = new Set(
  INDIAN_LANGUAGES_LIST.map(lang => lang.code)
);

export const PRONUNCIATION_SCRIPTS = [
  { name: 'English (Romanized)', code: 'English' },
  { name: 'Hindi (हिन्दी)', code: 'Hindi' },
  { name: 'Bengali (বাংলা)', code: 'Bengali' },
  { name: 'Tamil (தமிழ்)', code: 'Tamil' },
  { name: 'Telugu (తెలుగు)', code: 'Telugu' },
  { name: 'Marathi (मराठी)', code: 'Marathi' },
  { name: 'Gujarati (ગુજરાતી)', code: 'Gujarati' },
  { name: 'Kannada (ಕನ್ನಡ)', code: 'Kannada' },
  { name: 'Malayalam (മലയാളം)', code: 'Malayalam' },
  { name: 'Punjabi (ਪੰਜਾਬੀ)', code: 'Punjabi' },
  { name: 'Urdu (اردو)', code: 'Urdu' },
  { name: 'Odia (ଓଡ଼ିଆ)', code: 'Odia' },
  { name: 'Assamese (অসমীয়া)', code: 'Assamese' },
  { name: 'Nepali (नेपाली)', code: 'Nepali' },
  { name: 'Sanskrit (संस्कृतम्)', code: 'Sanskrit' },
  { name: 'Arabic (العربية)', code: 'Arabic' },
  { name: 'Russian (Русский)', code: 'Russian' },
  { name: 'Off (Hide Pronunciation)', code: 'Off' },
];

export const QUICK_PAIR_PRESETS = [
  { label: 'EN → HI', source: 'English (India)', target: 'Hindi' },
  { label: 'HI → EN', source: 'Hindi', target: 'English' },
  { label: 'EN → TA', source: 'English (India)', target: 'Tamil' },
  { label: 'EN → BN', source: 'English (India)', target: 'Bengali' },
  { label: 'EN → JA', source: 'English (India)', target: 'Japanese' },
];
