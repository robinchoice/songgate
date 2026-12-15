import { timingSafeEqual } from 'node:crypto';
import { type Database, sessions, users } from '@app/db';
import { and, eq, gt } from 'drizzle-orm';
import type { Context } from 'hono';

export const MINUTE = 60 * 1000;
export const DAY = 24 * 60 * MINUTE;
// Sessions in use slide on, only a year without opening the app logs out
const SESSION_DAYS = 365;

export const generateToken = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex');

// Only hashes are stored, so a leaked database holds no usable tokens or codes
export const hashToken = (token: string) => new Bun.CryptoHasher('sha256').update(token).digest('hex');

export const sessionExpiry = (email: string) => new Date(Date.now() + (isReview(email) ? 1 : SESSION_DAYS) * DAY);

// Codes sent by mail or SMS: six digits, valid for 15 minutes, CODE_ATTEMPTS guesses
export const CODE_ATTEMPTS = 5;
export const sixDigitCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000).padStart(6, '0');
export const codeExpiry = () => new Date(Date.now() + 15 * MINUTE);

export const userColumns = { id: users.id, email: users.email, name: users.name, platform: users.platform, phoneKey: users.phoneKey };

type UserRow = { id: string; email: string; name: string | null; platform: string | null; phoneKey: string | null };
// What the app gets about its own account: the phone key stays in the API
export const toUser = ({ id, email, name, platform, phoneKey }: UserRow) => ({ id, email, name, platform, discoverable: phoneKey !== null });

function bearerToken(c: Context) {
  const header = c.req.header('authorization');
  return header?.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() || undefined : undefined;
}

export async function currentUser(db: Database, c: Context) {
  const token = bearerToken(c);
  if (!token) return null;
  const [row] = await db
    .select({ ...userColumns, sessionId: sessions.id, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  if (!row || (isReview(row.email) && !reviewCode(row.email))) return null;
  // At most once a day the session runs SESSION_DAYS from now again
  if (!isReview(row.email) && row.expiresAt.getTime() - Date.now() < (SESSION_DAYS - 1) * DAY) {
    await db.update(sessions).set({ expiresAt: sessionExpiry(row.email) }).where(eq(sessions.id, row.sessionId));
  }
  const { expiresAt: _, ...user } = row;
  return user;
}

const envList = (name: string) => (process.env[name] ?? '').split(',').map(entry => entry.trim().toLowerCase()).filter(Boolean);

// Only reserved, non-deliverable identities can use a store password. Removing
// the address also revokes access for existing accounts and active sessions.
export const isReview = (email: string) => email.endsWith('@review.invalid');

function reviewCode(email: string) {
  const store = /^(apple|google)-[a-f0-9]{32}@review\.invalid$/.exec(email)?.[1];
  if (!store || !envList('SIGNUP_ALLOWLIST').includes(email)) return null;
  return store === 'apple' ? process.env.APPLE_REVIEW_CODE : process.env.GOOGLE_REVIEW_CODE;
}

// Reviewers still need a fresh, attempt-limited challenge. Its random code
// is discarded, so no reusable password or its hash goes into the database.
export function matchesCode(email: string, input: string, codeHash: string) {
  if (!isReview(email)) return codeHash === hashToken(input);
  const code = reviewCode(email);
  return !!code && timingSafeEqual(Buffer.from(input), Buffer.from(code));
}

// Sign-up stays closed until Robin opens it (SIGNUP_OPEN=true): existing accounts
// log in, new ones only for the addresses in SIGNUP_ALLOWLIST.
export async function mayLogIn(db: Database, email: string) {
  if (isReview(email)) return !!reviewCode(email);
  if (process.env.SIGNUP_OPEN === 'true' || envList('SIGNUP_ALLOWLIST').includes(email)) return true;
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  return !!user;
}
