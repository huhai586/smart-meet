/**
 * Phonetic transcription of a clicked word, shown next to its translation when the
 * `captionWordPhoneticEnabled` setting is on. The background looks it up (see background/phonetic.ts);
 * pages only ask.
 */

export const PhoneticAction = {
  /** Page → background: the transcription of a word. */
  LOOKUP: 'phonetic:lookup',
} as const;

export interface PhoneticRequest {
  action: typeof PhoneticAction.LOOKUP;
  word: string;
}

export interface PhoneticResponse {
  /** '' when the setting is off, the meeting is not in English, or the dictionary has none. */
  phonetic: string;
}

/** The first transcription in a dictionaryapi.dev answer, between slashes; '' when there is none. */
export const pickPhonetic = (data: unknown): string => {
  if (!Array.isArray(data)) return '';
  for (const entry of data) {
    const phonetics: unknown[] = Array.isArray(entry?.phonetics) ? entry.phonetics.map((item: { text?: unknown }) => item?.text) : [];
    const text = [entry?.phonetic, ...phonetics].find((value): value is string => typeof value === 'string' && value.trim() !== '');
    if (text) {
      const trimmed = text.trim();
      return /^[/[]/.test(trimmed) ? trimmed : `/${trimmed}/`;
    }
  }
  return '';
};

/** The transcription of the word, or '' — phonetics are an extra, so nothing here is ever an error. */
export const lookupPhonetic = async (word: string): Promise<string> => {
  try {
    const request: PhoneticRequest = { action: PhoneticAction.LOOKUP, word };
    const response = (await chrome.runtime.sendMessage(request)) as PhoneticResponse | undefined;
    return typeof response?.phonetic === 'string' ? response.phonetic : '';
  } catch {
    return '';
  }
};
