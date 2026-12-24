// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Captions } from '~shared/transcripts/types';
import { startCapture, stopCapture } from './capture';

const POLL_MS = 500;
let area: HTMLElement;
let received: Captions[];
const receive = (line: Captions) => { received.push(line); };

const addArea = (label = 'Captions') => {
  const element = document.createElement('div');
  element.setAttribute('role', 'region');
  element.setAttribute('aria-label', label);
  document.body.append(element);
  return element;
};
const row = (speaker: string, text: string) => {
  const element = document.createElement('div');
  const name = document.createElement('div');
  name.append(document.createElement('img'), speaker);
  const words = document.createElement('div');
  words.append(text);
  element.append(name, words);
  return element;
};
const say = (element: Element, text: string) => { (element.lastChild!.firstChild as Text).data = text; };
/** Lets the mutation observer report */
const settle = () => vi.advanceTimersByTimeAsync(20);
const texts = () => received.map((line) => line.talkContent);

beforeEach(() => {
  vi.useFakeTimers();
  document.documentElement.lang = 'en';
  document.body.replaceChildren();
  area = addArea();
  received = [];
});

afterEach(() => {
  stopCapture();
  vi.useRealTimers();
});

it('reports a line under one session while it grows, and only when it changes', async () => {
  startCapture(receive);
  const line = row('Ann', 'We');
  area.append(line);
  await settle();
  say(line, 'We should');
  await settle();
  say(line, 'We should');
  await settle();

  expect(texts()).toEqual(['We', 'We should']);
  expect(received[0].session).toBe(received[1].session);
});

it('tells apart two people who start in the same moment, in order', async () => {
  startCapture(receive);
  area.append(row('Ann', 'hello'), row('Bob', 'hi'));
  await settle();

  expect(received.map((line) => line.activeSpeaker)).toEqual(['Ann', 'Bob']);
  expect(received[0].session < received[1].session).toBe(true);
});

it('reports what is already on screen', () => {
  area.append(row('Ann', 'said before'));
  startCapture(receive);
  expect(texts()).toEqual(['said before']);
});

it('can leave out what is on screen, but not what is said next', async () => {
  area.append(row('Ann', 'private words'));
  startCapture(receive, { skipExisting: true });
  area.append(row('Bob', 'recorded words'));
  await settle();
  expect(texts()).toEqual(['recorded words']);
});

it('reports once for many changes in one go, also when words are taken away', async () => {
  startCapture(receive);
  const line = row('Ann', 'one');
  area.append(line);
  await settle();
  const extra = [' two', ' three'].map((text) => Object.assign(document.createElement('span'), { textContent: text }));
  line.lastElementChild!.append(...extra);
  await settle();
  extra[1].remove();
  await settle();

  expect(texts()).toEqual(['one', 'one two three', 'one two']);
});

it('goes on in a new captions area without recording its lines twice', async () => {
  startCapture(receive);
  area.append(row('Eve', 'finished line'), row('Eve', 'still talk'));
  await settle();
  const session = received[1].session;
  received = [];

  area.remove();
  area = addArea();
  area.append(row('Eve', 'finished line'), row('Eve', 'still talking'), row('Dan', 'new one'));
  await vi.advanceTimersByTimeAsync(POLL_MS);

  expect(texts()).toEqual(['still talking', 'new one']);
  expect(received[0].session).toBe(session);
});

it('stops completely, also after being started twice', async () => {
  startCapture(receive);
  startCapture(receive);
  const line = row('Ann', 'a');
  area.append(line);
  await settle();
  expect(texts()).toEqual(['a']);

  stopCapture();
  say(line, 'a b');
  await settle();
  expect(texts()).toEqual(['a']);
});

it('ignores the jump to bottom button', async () => {
  startCapture(receive);
  const button = document.createElement('button');
  button.append(Object.assign(document.createElement('i'), { textContent: 'arrow_downward' }), 'Jump to bottom');
  area.append(button);
  await settle();
  expect(received).toEqual([]);
});

it('finds the captions in a language without a known label', async () => {
  document.documentElement.lang = 'nl';
  area.remove();
  addArea('Deelnemers').append('Ann');
  startCapture(receive);
  addArea('Ondertiteling').append(row('Ann', 'goedemorgen'));
  await vi.advanceTimersByTimeAsync(POLL_MS);
  expect(texts()).toEqual(['goedemorgen']);
});
