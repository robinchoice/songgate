import { z } from 'zod';

const unset = z.literal('');
const reviewCode = z.string().regex(/^\d{6}$/).or(unset).exactOptional();
const port = z.string().regex(/^\d+$/).refine(value => Number(value) <= 65535);
const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  APP_URL: z.url(),
  PORT: port.or(unset).exactOptional(),
  SMTP_PORT: port.or(unset).exactOptional(),
  MIN_BUILD_IOS: z.string().regex(/^\d*$/).exactOptional(),
  MIN_BUILD_ANDROID: z.string().regex(/^\d*$/).exactOptional(),
  SENTRY_DSN: z.url().or(unset).exactOptional(),
  FEEDBACK_EMAIL: z.email().or(unset).exactOptional(),
  APPLE_MUSIC_TEAM_ID: z.string().regex(/^[A-Z0-9]{10}$/).or(unset).exactOptional(),
  APPLE_MUSIC_KEY_ID: z.string().regex(/^[A-Z0-9]{10}$/).or(unset).exactOptional(),
  APPLE_MUSIC_KEY_BASE64: z.base64().or(unset).exactOptional(),
  TIDAL_CLIENT_ID: z.string().exactOptional(),
  TIDAL_CLIENT_SECRET: z.string().exactOptional(),
  SPOTIFY_CLIENT_ID: z.string().exactOptional(),
  SPOTIFY_CLIENT_SECRET: z.string().exactOptional(),
  SIGNUP_ALLOWLIST: z.string().exactOptional(),
  SIGNUP_OPEN: z.enum(['true', 'false', '']).exactOptional(),
  APPLE_REVIEW_CODE: reviewCode,
  GOOGLE_REVIEW_CODE: reviewCode,
  OPRF_KEY: z.string().regex(/^([0-9a-f]{64})?$/).exactOptional(),
  SEVEN_API_KEY: z.string().exactOptional(),
});

declare module 'bun' {
  interface Env extends z.infer<typeof envSchema> {}
}

const result = envSchema.safeParse(process.env);
if (!result.success) throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
