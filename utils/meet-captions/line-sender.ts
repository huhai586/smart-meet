/** Meet changes a line several times a second, each time all of its text is sent, stored and drawn. */
export const SEND_INTERVAL_MS = 200;

/**
 * Sends lines at most once per interval, each in its latest version. The first one goes out at once.
 */
export const createLineSender = <T extends { session: string }>(send: (line: T) => void) => {
  const pending = new Map<string, T>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Sends what is waiting now, e.g. because the page is about to go away. */
  const flush = () => {
    const lines = [...pending.values()];
    pending.clear();
    lines.forEach((line) => send(line));
  };

  const sendAndWait = () => {
    timer = undefined;
    if (pending.size === 0) return;
    flush();
    timer = setTimeout(sendAndWait, SEND_INTERVAL_MS);
  };

  const push = (line: T) => {
    pending.set(line.session, line);
    if (timer === undefined) sendAndWait();
  };

  return { push, flush };
};
