import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.stubGlobal('chrome', { storage: { onChanged: { addListener: vi.fn() } } });

const { failureReason } = await import('./translation-center');
const { AINotConfiguredError } = await import('~utils/ai/active-service');
const { postJson } = await import('~utils/request');
const { TranslateFailure } = await import('~utils/translation-center');

const fetchMock = vi.fn();
beforeEach(() => { vi.stubGlobal('fetch', fetchMock); });
afterEach(() => { fetchMock.mockReset(); });

const reasonOfStatus = async (status: number) => {
  fetchMock.mockResolvedValueOnce(new Response('{"error":{"message":"whatever the service says"}}', { status }));
  return failureReason(await postJson('https://service', {}).catch((error) => error));
};

it('tells the reasons of a failed request apart by its status, not by its text', async () => {
  expect(await reasonOfStatus(429)).toBe(TranslateFailure.RATE_LIMITED);
  expect(await reasonOfStatus(456)).toBe(TranslateFailure.RATE_LIMITED);
  expect(await reasonOfStatus(401)).toBe(TranslateFailure.UNAUTHORIZED);
  expect(await reasonOfStatus(403)).toBe(TranslateFailure.UNAUTHORIZED);
  expect(await reasonOfStatus(500)).toBe(TranslateFailure.FAILED);
});

it('knows a missing network, a missing AI service, and an error of its own', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  expect(failureReason(await postJson('https://service', {}).catch((error) => error))).toBe(TranslateFailure.NETWORK);
  expect(failureReason(new AINotConfiguredError())).toBe(TranslateFailure.AI_NOT_CONFIGURED);
  expect(failureReason(new TypeError('x is undefined'))).toBe(TranslateFailure.FAILED);
});
