import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SEND_INTERVAL_MS, createLineSender } from './line-sender';

const send = vi.fn();
const line = (session: string, text: string) => ({ session, text });

beforeEach(() => { vi.useFakeTimers(); send.mockReset(); });
afterEach(() => { vi.useRealTimers(); });

it('sends the first version at once and then only the latest one per interval', () => {
  const { push } = createLineSender(send);
  push(line('a', '1'));
  expect(send.mock.calls).toEqual([[line('a', '1')]]);

  push(line('a', '2'));
  push(line('b', '1'));
  push(line('a', '3'));
  expect(send).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(SEND_INTERVAL_MS);
  expect(send.mock.calls.slice(1)).toEqual([[line('a', '3')], [line('b', '1')]]);
});

it('sends at once again after a quiet interval', () => {
  const { push } = createLineSender(send);
  push(line('a', '1'));
  vi.advanceTimersByTime(SEND_INTERVAL_MS);
  push(line('a', '2'));
  expect(send).toHaveBeenLastCalledWith(line('a', '2'));
});

it('flush sends what is waiting, once', () => {
  const { push, flush } = createLineSender(send);
  push(line('a', '1'));
  push(line('a', '2'));
  flush();
  expect(send).toHaveBeenLastCalledWith(line('a', '2'));
  vi.advanceTimersByTime(SEND_INTERVAL_MS * 2);
  expect(send).toHaveBeenCalledTimes(2);
});
