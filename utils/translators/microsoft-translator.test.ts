import { beforeEach, expect, it, vi } from 'vitest';

const target = vi.hoisted(() => ({ code: 'zh' }));
vi.mock('../../hooks/useTranslationLanguage', () => ({ getCurrentLanguage: async () => target }));

import { translateByMicrosoft } from './microsoft-translator';

const fetchMock = vi.fn();
const answer = (text: string) => new Response(JSON.stringify([{ translations: [{ text, to: 'x' }] }]));
const requested = () => new URL(fetchMock.mock.calls[0][0]).searchParams;

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  target.code = 'zh';
});

it('sends the text with Microsoft language codes and returns the translation', async () => {
  fetchMock.mockResolvedValue(answer('预算'));
  await expect(translateByMicrosoft('budget', 'en')).resolves.toBe('预算');
  expect(requested().get('from')).toBe('en');
  expect(requested().get('to')).toBe('zh-Hans');
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(['budget']);
});

it('lets Microsoft detect the language when it is not known', async () => {
  fetchMock.mockResolvedValue(answer('x'));
  await translateByMicrosoft('budget');
  expect(requested().get('from')).toBe('');
});

it('tells rate limiting, a refusal and a network failure apart', async () => {
  fetchMock.mockResolvedValueOnce(new Response('', { status: 429 }));
  await expect(translateByMicrosoft('a')).rejects.toMatchObject({ status: 429 });
  fetchMock.mockResolvedValueOnce(new Response('', { status: 404 }));
  await expect(translateByMicrosoft('a')).rejects.toMatchObject({ status: 404 });
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  await expect(translateByMicrosoft('a')).rejects.toMatchObject({ name: 'RequestError', status: undefined });
});
