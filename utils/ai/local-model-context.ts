import type { Captions } from '~node_modules/google-meeting-captions-resolver';

/**
 * What Chrome's built-in model reads of a meeting: one caption per line, "speaker: words". Far fewer
 * tokens than the captions as JSON, which matters with a context window of a few thousand tokens.
 */
export const transcriptText = (captions: Pick<Captions, 'activeSpeaker' | 'talkContent'>[]): string =>
  captions
    .filter((caption) => caption.talkContent?.trim())
    .map((caption) => `${caption.activeSpeaker?.trim() || '?'}: ${caption.talkContent.trim()}`)
    .join('\n');

/**
 * The end of the transcript, at most `maxChars` long and starting at a line, so no caption is cut in
 * half. A long meeting does not fit the model, and the latest part is what questions are usually about.
 */
export const latestPart = (text: string, maxChars: number): string => {
  if (text.length <= maxChars) return text;
  if (maxChars <= 0) return '';
  const tail = text.slice(text.length - maxChars);
  const lineStart = tail.indexOf('\n');
  return lineStart === -1 ? '' : tail.slice(lineStart + 1);
};
