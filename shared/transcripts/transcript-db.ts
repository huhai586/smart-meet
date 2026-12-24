import dayjs, { type Dayjs } from 'dayjs';
import type { Transcript, TranscriptStore } from './types';

const DB_NAME = 'chatRecords';
const DB_VERSION = 1;
const STORE = 'transcripts';
const TIMESTAMP_INDEX = 'timestamp';

const rangeOf = (from: Dayjs, to: Dayjs): IDBKeyRange =>
  IDBKeyRange.bound(from.startOf('day').valueOf(), to.endOf('day').valueOf());

/**
 * The transcripts in IndexedDB, which every page of the extension shares.
 *
 * It keeps no copy in memory: the service worker can be stopped at any time and each page has its own
 * memory, so a cache would lose lines and disagree between pages. A write takes well under a millisecond.
 */
export class TranscriptDb implements TranscriptStore {
  private connection: Promise<IDBDatabase> | undefined;

  constructor(private readonly name: string = DB_NAME) {}

  getDay(date: Dayjs): Promise<Transcript[]> {
    return this.getRange(date, date);
  }

  getRange(from: Dayjs, to: Dayjs): Promise<Transcript[]> {
    return this.run('readonly', (store, done) => {
      const request = store.index(TIMESTAMP_INDEX).getAll(rangeOf(from, to));
      request.onsuccess = () => done(request.result);
    });
  }

  getDays(): Promise<string[]> {
    return this.run('readonly', (store, done) => {
      const days: string[] = [];
      done(days);
      // Jumps from the first line of a day to the next day, instead of reading every line ever recorded.
      // The bound keeps to numeric timestamps, the only ones a day can be looked up by.
      const request = store.index(TIMESTAMP_INDEX).openKeyCursor(IDBKeyRange.upperBound(Infinity));
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        const day = dayjs(cursor.key as number);
        days.push(day.format('YYYY-MM-DD'));
        cursor.continue(day.add(1, 'day').startOf('day').valueOf());
      };
    });
  }

  put(record: Transcript): Promise<void> {
    return this.putMany([record]);
  }

  putMany(records: Transcript[]): Promise<void> {
    return this.run('readwrite', (store) => {
      records.forEach((record) => store.put(record));
    });
  }

  replaceDay(date: Dayjs, records: Transcript[]): Promise<void> {
    const ofThatDay = records.filter((record) => dayjs(record.timestamp).isSame(date, 'day'));
    // One transaction: if writing fails, the day keeps the lines it had.
    return this.run('readwrite', (store) => {
      this.deleteRange(store, rangeOf(date, date), () => ofThatDay.forEach((record) => store.put(record)));
    });
  }

  replaceAll(records: Transcript[]): Promise<void> {
    return this.run('readwrite', (store) => {
      store.clear();
      records.forEach((record) => store.put(record));
    });
  }

  deleteDay(date: Dayjs): Promise<void> {
    return this.run('readwrite', (store) => this.deleteRange(store, rangeOf(date, date)));
  }

  clear(): Promise<void> {
    return this.run('readwrite', (store) => {
      store.clear();
    });
  }

  private deleteRange(store: IDBObjectStore, range: IDBKeyRange, then?: () => void): void {
    const request = store.index(TIMESTAMP_INDEX).getAllKeys(range);
    request.onsuccess = () => {
      request.result.forEach((session) => store.delete(session));
      then?.();
    };
  }

  /** Runs `work` in one transaction; resolves with what it passed to `done` once everything is committed. */
  private async run<T = void>(
    mode: IDBTransactionMode,
    work: (store: IDBObjectStore, done: (result: T) => void) => void,
  ): Promise<T> {
    const db = await this.open();
    return new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      let result: T;
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(transaction.error);
      try {
        work(transaction.objectStore(STORE), (value) => { result = value; });
      } catch (error) {
        // e.g. a record without a session: undo what the transaction did so far
        transaction.abort();
        reject(error);
      }
    });
  }

  private open(): Promise<IDBDatabase> {
    this.connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(this.name, DB_VERSION);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(STORE, { keyPath: 'session' }).createIndex(TIMESTAMP_INDEX, 'timestamp');
      };
      request.onsuccess = () => {
        // The browser can close it (e.g. site data cleared): open it again on the next call
        request.result.onclose = () => { this.connection = undefined; };
        resolve(request.result);
      };
      request.onerror = () => {
        this.connection = undefined;
        reject(request.error);
      };
    });
    return this.connection;
  }
}
