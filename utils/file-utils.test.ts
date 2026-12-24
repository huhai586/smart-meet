import { expect, it } from 'vitest';
import { createJsonFile, isSameJsonSize } from './file-utils';

const lines = [{ session: 'a', talkContent: '我们下周再讨论预算' }];

it('recognises a backup in both layouts, also with Chinese text', () => {
  expect(isSameJsonSize(lines, createJsonFile(lines, 'x.json').size)).toBe(true);
  expect(isSameJsonSize(lines, createJsonFile(lines, 'x.json', { pretty: true }).size)).toBe(true);
});

it('notices one more short line', () => {
  const size = createJsonFile(lines, 'x.json').size;
  expect(isSameJsonSize([...lines, { session: 'b', talkContent: '好' }], size)).toBe(false);
});
