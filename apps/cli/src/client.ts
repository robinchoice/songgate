import { z } from 'zod';
import { EXIT, Failure } from './command';
import type { Locale, Messages } from '@app/shared';

// A missing match brings the search on the target service along
const errorSchema = z.object({ error: z.string(), code: z.string().optional(), searchUrl: z.string().optional() });

// A failure the API answered, with what callers react to: its code and how long to wait
export class ApiFailure extends Failure {
  constructor(
    message: string,
    readonly code: string | undefined,
    readonly retryAfter: number | undefined,
  ) {
    super(message, EXIT.error);
  }
}

// The same HTTP API as web and app, without login: the converter is public
export function createClient(url: string, locale: Locale, m: Messages) {
  async function request<T extends z.ZodType>(method: string, path: string, schema: T, body?: object) {
    let res: Response;
    try {
      res = await fetch(`${url}/api/v1${path}`, {
        method,
        headers: { 'accept-language': locale, ...(body && { 'content-type': 'application/json' }) },
        body: body ? JSON.stringify(body) : null,
      });
    } catch {
      throw new Failure(m.cliUnreachable(url), EXIT.error);
    }
    const json: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const error = errorSchema.safeParse(json).data;
      // A missing header must stay missing, Number(null) would be 0 and retry without a pause
      const seconds = Number(res.headers.get('retry-after') ?? Number.NaN);
      if (!error) throw new Failure(m.cliBadAnswer, EXIT.error);
      throw new ApiFailure([error.error, error.searchUrl].filter(Boolean).join('\n'), error.code, res.status === 429 && Number.isFinite(seconds) ? seconds : undefined);
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) throw new Failure(m.cliBadAnswer, EXIT.error);
    return parsed.data;
  }

  return {
    get: <T extends z.ZodType>(path: string, schema: T) => request('GET', path, schema),
    post: <T extends z.ZodType>(path: string, schema: T, body: object) => request('POST', path, schema, body),
  };
}

export type Client = ReturnType<typeof createClient>;
