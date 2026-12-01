/**
 * Answers AI summary questions with Chrome's built-in model (Gemini Nano, the Prompt API), on this
 * computer: no API key, and the meeting never leaves it. A Labs feature, off until the user turns it on.
 *
 * The model has a small context window (about 9k tokens in Chrome 158), so each question gets the
 * latest part of the day's captions that fits, read again for every question, plus the last few
 * questions and answers. A base session holding only the instructions is prepared as soon as the user
 * picks the built-in model, and each question works on a clone of it, so the model is not loaded anew. It officially supports only a few output languages; it is asked to answer in
 * the UI language anyway, and the Labs page says the quality of the others is not guaranteed.
 */
import type { Dayjs } from 'dayjs';
import { getConfigValue } from '../appConfig';
import getMeetingCaptions from '../getCaptions';
import { getLanguageByCode } from '../languages';
import { getCurrentUILanguage } from '../../hooks/useUILanguage';
import { latestPart, transcriptText } from './local-model-context';

// Minimal ambient type declarations for Chrome's built-in Prompt API
declare global {
  type LanguageModelAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available';

  interface LanguageModelMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
  }

  interface LanguageModelSession {
    prompt(input: string, options?: { signal?: AbortSignal }): Promise<string>;
    /** Adds messages to the session's context without asking for an answer. */
    append(messages: LanguageModelMessage[]): Promise<void>;
    clone(): Promise<LanguageModelSession>;
    /** Chrome 139+; earlier versions call it measureInputUsage. */
    measureContextUsage?(input: string): Promise<number>;
    measureInputUsage?(input: string): Promise<number>;
    readonly contextWindow?: number;
    readonly contextUsage?: number;
    readonly inputQuota?: number;
    readonly inputUsage?: number;
    destroy(): void;
  }

  interface LanguageModelCreateOptions {
    initialPrompts?: LanguageModelMessage[];
    signal?: AbortSignal;
    monitor?(monitor: EventTarget): void;
  }

  interface LanguageModelConstructor {
    availability(): Promise<LanguageModelAvailability>;
    create(options?: LanguageModelCreateOptions): Promise<LanguageModelSession>;
  }

  // eslint-disable-next-line no-var
  var LanguageModel: LanguageModelConstructor | undefined;
}

/** Provider id of the answers that come from the built-in model; it is not an API provider in the registry. */
export const LOCAL_MODEL_PROVIDER_ID = 'chrome-built-in';

/** The model's state on this device; 'unsupported' when the browser has no Prompt API at all. */
export type LocalModelState = LanguageModelAvailability | 'unsupported';

export const LocalModelFailure = {
  /** The Labs switch is off. */
  DISABLED: 'disabled',
  /** This browser has no Prompt API. */
  UNSUPPORTED: 'unsupported',
  /** This device cannot run the model. */
  UNAVAILABLE: 'unavailable',
  /** The model is not on this device yet; it is downloaded from the Labs page. */
  NOT_DOWNLOADED: 'not_downloaded',
  /** Nothing was said on the day asked about. */
  NO_CAPTIONS: 'no_captions',
  FAILED: 'failed',
} as const;
export type LocalModelFailure = (typeof LocalModelFailure)[keyof typeof LocalModelFailure];

/** The i18n key of what to tell the user for each failure. */
export const LOCAL_MODEL_FAILURE_KEY: Record<LocalModelFailure, string> = {
  [LocalModelFailure.DISABLED]: 'summary_local_model_disabled',
  [LocalModelFailure.UNSUPPORTED]: 'summary_local_model_unsupported',
  [LocalModelFailure.UNAVAILABLE]: 'summary_local_model_unavailable',
  [LocalModelFailure.NOT_DOWNLOADED]: 'summary_local_model_not_downloaded',
  [LocalModelFailure.NO_CAPTIONS]: 'summary_local_model_no_captions',
  [LocalModelFailure.FAILED]: 'summary_local_model_failed',
};

export class LocalModelError extends Error {
  constructor(readonly reason: LocalModelFailure) {
    super(`Built-in model: ${reason}`);
  }
}

/** Tokens kept free for the answer. */
const ANSWER_RESERVE_TOKENS = 1024;
/** Earlier questions and answers sent along, so a follow-up question makes sense (three of each). */
const MAX_HISTORY_MESSAGES = 6;
/** Each trim aims a little under the budget, since token counts do not follow characters exactly. */
const TRIM_MARGIN = 0.9;
/** A guess for when the browser cannot count tokens: about this many characters per token. */
const CHARS_PER_TOKEN_GUESS = 3;

/** The Labs switch that turns the whole feature on. */
export const isLocalModelLabEnabled = async (): Promise<boolean> => (await getConfigValue('labLocalModelEnabled')) === true;

export const localModelState = async (): Promise<LocalModelState> => {
  if (!globalThis.LanguageModel) return 'unsupported';
  try {
    return await globalThis.LanguageModel.availability();
  } catch {
    return 'unavailable';
  }
};

/**
 * Downloads the model, reporting progress from 0 to 1. Chrome only starts a download from a user's click,
 * so call this from one.
 */
export const downloadLocalModel = async (onProgress: (fraction: number) => void, signal: AbortSignal): Promise<void> => {
  if (!globalThis.LanguageModel) throw new LocalModelError(LocalModelFailure.UNSUPPORTED);
  const session = await globalThis.LanguageModel.create({
    signal,
    monitor(monitor) {
      monitor.addEventListener('downloadprogress', (event) => onProgress((event as ProgressEvent).loaded));
    },
  });
  session.destroy();
};

/** The questions and answers so far, for the day they were about. */
let conversation: { day: string; messages: LanguageModelMessage[] } | null = null;

/** Forgets the earlier questions, as when another day is picked. */
export const clearLocalModelConversation = () => {
  conversation = null;
};

/** The session with only the instructions, for the language answers are in; each question clones it. */
let base: { language: string; session: Promise<LanguageModelSession> } | null = null;

const baseSession = (language: string): Promise<LanguageModelSession> => {
  if (!base || base.language !== language) {
    releaseLocalModel();
    const session = globalThis.LanguageModel!.create({ initialPrompts: [{ role: 'system', content: systemPrompt(language) }] });
    const prepared = { language, session };
    base = prepared;
    session.catch(() => {
      if (base === prepared) base = null;
    });
  }
  return base.session;
};

const answerLanguage = async (): Promise<string> => getLanguageByCode((await getCurrentUILanguage()).code).name;

/**
 * Loads the model ahead of the first question, once the user has picked it, so the question does not
 * wait for it. Does nothing unless the Labs switch is on and the model is on this device.
 */
export const prepareLocalModel = async (): Promise<void> => {
  if (!(await isLocalModelLabEnabled()) || (await localModelState()) !== 'available') return;
  await baseSession(await answerLanguage()).catch(() => undefined);
};

/** Frees the prepared session, as when the user goes back to their AI provider. */
export function releaseLocalModel() {
  const released = base;
  base = null;
  released?.session.then((session) => session.destroy(), () => undefined);
}

const measure = async (session: LanguageModelSession, text: string): Promise<number> => {
  const counter = session.measureContextUsage ?? session.measureInputUsage;
  return counter ? counter.call(session, text) : Math.ceil(text.length / CHARS_PER_TOKEN_GUESS);
};

const systemPrompt = (language: string) =>
  'You answer questions about a meeting, using its transcript. Rely only on what the transcript says; ' +
  'when it does not contain the answer, say so. ' +
  `Answer in ${language}, formatted in Markdown.`;

const questionMessage = (transcript: string, question: string, cut: boolean) =>
  `Meeting transcript${cut ? ' (only its most recent part)' : ''}, one caption per line as "speaker: words":\n` +
  `${transcript}\n\nQuestion: ${question}`;

/** Asks the built-in model about the meeting on `date`; throws a LocalModelError when it cannot. */
export const askLocalModel = async (question: string, date: Dayjs): Promise<string> => {
  if (!(await isLocalModelLabEnabled())) throw new LocalModelError(LocalModelFailure.DISABLED);
  const state = await localModelState();
  if (state === 'unsupported') throw new LocalModelError(LocalModelFailure.UNSUPPORTED);
  if (state === 'unavailable') throw new LocalModelError(LocalModelFailure.UNAVAILABLE);
  if (state !== 'available') throw new LocalModelError(LocalModelFailure.NOT_DOWNLOADED);

  const fullTranscript = transcriptText(await getMeetingCaptions(date));
  if (!fullTranscript) throw new LocalModelError(LocalModelFailure.NO_CAPTIONS);

  const day = date.format('YYYY-MM-DD');
  if (conversation?.day !== day) conversation = { day, messages: [] };
  const history = conversation.messages.slice(-MAX_HISTORY_MESSAGES);

  let session: LanguageModelSession;
  try {
    session = await (await baseSession(await answerLanguage())).clone();
    if (history.length > 0) await session.append(history);
  } catch {
    throw new LocalModelError(LocalModelFailure.FAILED);
  }

  try {
    const contextWindow = session.contextWindow ?? session.inputQuota ?? 0;
    const used = session.contextUsage ?? session.inputUsage ?? 0;
    const budget = contextWindow - used - ANSWER_RESERVE_TOKENS;

    // The latest captions that fit: trim from the start until the message is within the budget.
    let transcript = fullTranscript;
    let tokens = await measure(session, questionMessage(transcript, question, false));
    while (contextWindow > 0 && tokens > budget && transcript) {
      transcript = latestPart(transcript, Math.floor(transcript.length * (budget / tokens) * TRIM_MARGIN));
      tokens = await measure(session, questionMessage(transcript, question, true));
    }
    if (!transcript) throw new LocalModelError(LocalModelFailure.FAILED);

    const answer = await session.prompt(questionMessage(transcript, question, transcript !== fullTranscript));
    // Kept without the transcript: the next question brings the captions as they are then.
    conversation.messages.push({ role: 'user', content: question }, { role: 'assistant', content: answer });
    return answer;
  } catch (error) {
    throw error instanceof LocalModelError ? error : new LocalModelError(LocalModelFailure.FAILED);
  } finally {
    session.destroy();
  }
};
