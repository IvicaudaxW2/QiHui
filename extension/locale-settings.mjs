// Chrome catalog identifiers and HTML/Intl tags differ for regional variants.
// Supported codes: Google Chrome Extensions i18n, https://developer.chrome.com/docs/extensions/reference/api/i18n#locales
export const languageNames=Object.freeze({
  "zh": "简体中文",
  "zh_TW": "繁體中文",
  "en": "English",
  "es": "Español",
  "fr": "Français",
  "de": "Deutsch",
  "pt_BR": "Português (Brasil)",
  "ja": "日本語",
  "ko": "한국어",
  "it": "Italiano",
  "nl": "Nederlands",
  "sv": "Svenska",
  "da": "Dansk",
  "no": "Norsk",
  "fi": "Suomi",
  "pl": "Polski",
  "cs": "Čeština",
  "hu": "Magyar",
  "ro": "Română",
  "el": "Ελληνικά",
  "ru": "Русский",
  "uk": "Українська",
  "tr": "Türkçe",
  "id": "Bahasa Indonesia",
  "ms": "Bahasa Melayu",
  "vi": "Tiếng Việt",
  "th": "ไทย",
  "hi": "हिन्दी",
  "ar": "العربية",
  "he": "עברית",
  "fa": "فارسی",
  "bn": "বাংলা",
  "fil": "Filipino",
  "am": "አማርኛ",
  "bg": "Български",
  "ca": "Català",
  "et": "Eesti",
  "gu": "ગુજરાતી",
  "hr": "Hrvatski",
  "kn": "ಕನ್ನಡ",
  "lt": "Lietuvių",
  "lv": "Latviešu",
  "ml": "മലയാളം",
  "mr": "मराठी",
  "sk": "Slovenčina",
  "sl": "Slovenščina",
  "sr": "Српски",
  "sw": "Kiswahili",
  "ta": "தமிழ்",
  "te": "తెలుగు",
  "en_GB": "English (UK)",
  "en_US": "English (US)",
  "en_AU": "English (Australia)",
  "es_419": "Español (Latinoamérica)",
  "pt_PT": "Português (Portugal)"
})
export const detailed=["zh","en","es","zh_TW","ja","ko","fr","de","pt_BR","pt_PT","es_419","en_US","en_GB","en_AU"]
export const tag=id=>id==='zh'?'zh-CN':id.replace('_','-')
export function choose(saved,locale,legacy=false){
  if(Object.hasOwn(languageNames,saved))return saved
  if(legacy||!locale)return 'zh'
  const normalized=String(locale).replaceAll('_','-').toLowerCase()
  const base=normalized.split('-')[0]
  if(base==='zh')return /-(?:hant|tw|hk|mo)\b/.test(normalized)?'zh_TW':'zh'
  if(base==='pt')return normalized==='pt-pt'?'pt_PT':'pt_BR'
  if(base==='en'&&/^en-(au|us|gb)$/.test(normalized))return 'en_'+normalized.slice(3).toUpperCase()
  if(normalized==='es-419')return 'es_419'
  if(base==='iw')return 'he'
  if(base==='nb'||base==='nn')return 'no'
  return Object.hasOwn(languageNames,base)?base:'en'
}
export const isRTL=id=>['he','fa','ar'].includes(id)
export async function loadMessages(id){
  if(!Object.hasOwn(languageNames,id)||['zh','en','en_US','en_GB','en_AU'].includes(id))return null
  if(id==='es_419')id='es'
  return (await import('./i18n/'+id+'.mjs')).default
}
