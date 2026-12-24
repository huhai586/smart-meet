/** A request that failed. No `status` means that no answer came back at all: no network, or nothing listening. */
export class RequestError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'RequestError';
  }
}

/** What the service says went wrong, for the usual shapes of a JSON error body. */
const messageFrom = async (response: Response): Promise<string> => {
  const body = await response.json().catch(() => null);
  return body?.error?.message || body?.message || `HTTP ${response.status}`;
};

/** Posts JSON and returns the JSON answer; anything else is a RequestError. */
export const postJson = async <T>(url: string, body: unknown, headers: Record<string, string> = {}): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  } catch (error) {
    throw new RequestError((error as Error).message);
  }
  if (!response.ok) throw new RequestError(await messageFrom(response), response.status);
  return response.json();
};
