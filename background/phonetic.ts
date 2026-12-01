import { getConfigValue } from '../utils/appConfig';
import { MEETING_LANGUAGE_AUTO } from '../utils/meeting-language';
import { PhoneticAction, pickPhonetic, type PhoneticRequest, type PhoneticResponse } from '../utils/phonetic';
import { RESOLVED_MEETING_LANGUAGE_KEY, type ResolvedMeetingLanguage } from '../utils/translation-center';
import { wordCandidates } from '../utils/vocab-core';

/** Free English dictionary, already used for the word detail card. It only knows English. */
const DICTIONARY_URL = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
const TIMEOUT_MS = 3000;

/** Word (normalized) → transcription; '' when the dictionary has none, so it is not asked again. */
const cache = new Map<string, string>();

/** False only when the meeting is known to be in another language; the dictionary only knows English. */
const isEnglishMeeting = async (): Promise<boolean> => {
  const setting = await getConfigValue('meetingLanguage');
  const resolved = setting === MEETING_LANGUAGE_AUTO
    ? ((await chrome.storage.session.get(RESOLVED_MEETING_LANGUAGE_KEY))[RESOLVED_MEETING_LANGUAGE_KEY] as ResolvedMeetingLanguage | undefined)?.language
    : setting;
  return !resolved || resolved.toLowerCase().split('-')[0] === 'en';
};

/** Throws on a network error or timeout, which must not be cached as "no transcription". */
const fetchPhonetic = async (word: string): Promise<string> => {
  const response = await fetch(DICTIONARY_URL + encodeURIComponent(word), { signal: AbortSignal.timeout(TIMEOUT_MS) });
  return response.ok ? pickPhonetic(await response.json()) : '';
};

const lookup = async (word: string): Promise<string> => {
  if (!(await getConfigValue('captionWordPhoneticEnabled')) || !(await isEnglishMeeting())) return '';

  const [base, ...stems] = wordCandidates(word);
  if (!base) return '';
  const cached = cache.get(base);
  if (cached !== undefined) return cached;

  try {
    // The word as heard first; an inflected form often has no transcription of its own ("shipped"),
    // so then its possible base forms, all at once.
    let phonetic = await fetchPhonetic(base);
    if (!phonetic && stems.length > 0) phonetic = (await Promise.all(stems.map(fetchPhonetic))).find(Boolean) ?? '';
    cache.set(base, phonetic);
    return phonetic;
  } catch {
    return '';
  }
};

export function initPhoneticLookup() {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.action !== PhoneticAction.LOOKUP) return false;
    lookup((message as PhoneticRequest).word).then((phonetic) => sendResponse({ phonetic } satisfies PhoneticResponse));
    return true; // keeps the channel open for the async response
  });
}
