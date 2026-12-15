import { z } from 'zod';
import { page } from '$app/state';
import { t } from './i18n';
import { toastError } from './toast.svelte';

const errorAnswer = z.object({ error: z.string().min(1), code: z.string().optional() });

// The last failed calls, newest first. Feedback sends them along.
export const recentErrors: string[] = [];

function noteError(method: string, path: string, status: number | string) {
  recentErrors.unshift(`${method} /api/v1${path.split('?')[0]} → ${status}`);
  recentErrors.length = Math.min(recentErrors.length, 5);
}

// code: the API's failure code, retryAfter: seconds from the Retry-After header
export class ApiError extends Error {
  constructor(message: string, readonly code: string | undefined = undefined, readonly retryAfter: number | undefined = undefined) { super(message); }
}

async function call<T>(method: 'GET' | 'POST', path: string, body: unknown, signal: AbortSignal | null = null, quiet = false): Promise<T> {
  try {
    // The API answers errors in the language sent here, the one chosen in the footer
    const language = { 'accept-language': page.data.locale };
    const response = await fetch(`/api/v1${path}`, method === 'GET' ? { headers: language, signal } : {
      method, headers: { ...language, 'content-type': 'application/json' },
      body: JSON.stringify(body), signal,
    });
    if (!response.ok) {
      const body = errorAnswer.safeParse(await response.json().catch(() => null)).data;
      if (body?.code !== 'PLAYLIST') noteError(method, path, response.status);
      throw new ApiError(body?.error || t().serviceDown, body?.code, Number(response.headers.get('retry-after')) || undefined);
    }
    return response.json();
  } catch (error) {
    if (signal?.aborted) throw error;
    if (error instanceof TypeError) noteError(method, path, 'offline');
    const failure = error instanceof ApiError ? error : new ApiError(error instanceof TypeError ? t().offline : error instanceof Error ? error.message : t().requestFailed);
    // A playlist link is no failure: the caller reads it as a playlist. Quiet calls report themselves.
    if (!quiet && failure.code !== 'PLAYLIST') toastError(failure.message);
    throw failure;
  }
}

export const api = {
  post: <T>(path: string, body: unknown, signal?: AbortSignal, quiet?: boolean) => call<T>('POST', path, body, signal, quiet),
  get: <T>(path: string, signal?: AbortSignal) => call<T>('GET', path, undefined, signal, true),
};
