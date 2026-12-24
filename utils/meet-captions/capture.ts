/**
 * Reads what is said from Meet's captions area and reports every line as it grows.
 */
import type { Captions } from '~shared/transcripts/types';
import { getCaptionsContainer } from './container';

type Receiver = (line: Captions) => void;

/** Meet creates the area when captions are turned on and may replace it at any time. */
const CONTAINER_POLL_MS = 500;
/** Lines remembered to recognise them in a new captions area; Meet shows far fewer. */
const MAX_RECENT_LINES = 100;
const BUTTON = 'button, [role="button"]';

// Kept across stop and start: a row that is still there goes on as the same line.
const lineOfRow = new WeakMap<Element, Captions>();
const recentLines: Captions[] = [];
let lineCount = 0;
let stopCurrent: (() => void) | undefined;

/** Unique, also between tabs and for lines that start together, and in the order the lines were started. */
const newSession = (): string =>
  [Date.now(), String(lineCount++).padStart(6, '0'), Math.random().toString(36).slice(2, 8)].join('-');

const readRow = (row: Element): Omit<Captions, 'session'> | null => {
  const [speaker, text] = row.childNodes;
  if (!speaker?.textContent || !text?.textContent) return null;
  // Meet's "jump to bottom" button sits among the rows: its icon and label are not a speaker and a text
  if (row.matches(BUTTON) || (speaker instanceof Element && speaker.matches(BUTTON))) return null;
  return { activeSpeaker: speaker.textContent, talkContent: text.textContent };
};

const updateRow = (row: Element, receiver?: Receiver): void => {
  const current = readRow(row);
  if (!current) return;

  let line = lineOfRow.get(row);
  if (line?.talkContent === current.talkContent) return;
  if (line) {
    Object.assign(line, current);
  } else {
    line = { session: newSession(), ...current };
    lineOfRow.set(row, line);
    recentLines.push(line);
    if (recentLines.length > MAX_RECENT_LINES) recentLines.shift();
  }
  receiver?.({ ...line });
};

/** When Meet replaces the area it draws the same lines again: go on with them instead of recording them twice. */
const resumeLines = (rows: Element[]): void => {
  const candidates = [...recentLines];
  for (const row of [...rows].reverse()) {
    const current = lineOfRow.has(row) ? null : readRow(row);
    if (!current) continue;
    const index = candidates.findLastIndex((line) =>
      line.activeSpeaker === current.activeSpeaker && current.talkContent.startsWith(line.talkContent));
    if (index !== -1) lineOfRow.set(row, candidates.splice(index, 1)[0]);
  }
};

/** The rows the mutations are about, each once however many mutations it had. */
const changedRows = (mutations: MutationRecord[], container: Element): Set<Element> => {
  const rows = new Set<Element>();
  for (const { target, addedNodes } of mutations) {
    if (target === container) {
      addedNodes.forEach((node) => node instanceof Element && rows.add(node));
      continue;
    }
    let node: Node | null = target;
    while (node && node.parentNode !== container) node = node.parentNode;
    if (node instanceof Element) rows.add(node);
  }
  return rows;
};

/**
 * Starts reporting lines; does nothing when already started.
 * @param skipExisting - leave out what is on screen now, unless more is said in it
 */
export const startCapture = (receiver: Receiver, { skipExisting = false } = {}): void => {
  if (stopCurrent) return;

  let container: HTMLElement | null = null;
  const observer = new MutationObserver((mutations) => {
    if (container) changedRows(mutations, container).forEach((row) => updateRow(row, receiver));
  });

  let skipRows = skipExisting;
  const watchContainer = () => {
    if (container?.isConnected) return;
    observer.disconnect();
    container = getCaptionsContainer();
    if (container) {
      observer.observe(container, { childList: true, subtree: true, characterData: true });
      const rows = [...container.children];
      resumeLines(rows);
      rows.forEach((row) => updateRow(row, skipRows ? undefined : receiver));
    }
    skipRows = false;
  };

  watchContainer();
  const poll = setInterval(watchContainer, CONTAINER_POLL_MS);
  stopCurrent = () => {
    clearInterval(poll);
    observer.disconnect();
    stopCurrent = undefined;
  };
};

export const stopCapture = (): void => stopCurrent?.();
