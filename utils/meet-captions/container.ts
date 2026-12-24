/** The accessible name of Meet's captions area, by Meet's own UI language. */
const CAPTION_LABELS: Record<string, string> = {
  en: 'Captions',
  zh: '字幕',
  ja: '字幕',
  ko: '자막',
  fr: 'Sous-titres',
  de: 'Untertitel',
  es: 'Subtítulos',
  it: 'Sottotitoli',
  pt: 'Legendas',
  ru: 'Субтитры',
  th: 'คำบรรยาย',
  vi: 'Phụ đề',
  ar: 'التعليقات التوضيحية',
  fa: 'زیرنویس‌ها',
  hi: 'कैप्शन',
};

/** A caption row: the speaker with their picture, then what they say. */
const isCaptionRow = (row: Element): boolean => {
  const [speaker, text] = row.children;
  return row.children.length === 2 && !!speaker.querySelector('img') && !!speaker.textContent && !!text.textContent;
};

/** Meet's captions area, whose children are the caption rows; null while captions are off. */
export const getCaptionsContainer = (): HTMLElement | null => {
  const language = (document.documentElement.lang || 'en').toLowerCase().split('-')[0];
  const label = CAPTION_LABELS[language];
  if (label) return document.querySelector<HTMLElement>(`div[aria-label="${label}"]`);

  // A language without a known label: tell the area by what is in it, so only once someone has spoken
  const regions = [...document.querySelectorAll<HTMLElement>('div[role="region"][aria-label]')];
  return regions.find((region) => [...region.children].some(isCaptionRow)) ?? null;
};
