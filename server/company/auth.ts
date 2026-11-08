/**
 * People and signing in. The owner adds people and gives each a username and password; they sign in
 * once on a device and stay signed in. A personal link still signs someone in too. A new password
 * (or link) signs them out everywhere. Until the first person is made, nothing is asked.
 *
 *   GET  /auth/me                     { setup, user }   setup: no one is made yet
 *   POST /auth/setup  { name, login, password }   the first person, the owner
 *   POST /auth/signin { login, password }
 *   POST /auth/login  { token }       from a sign-in link
 *   POST /auth/logout
 *   POST /auth/password { old, password }   anyone: their own password
 *   GET  /auth/users                  the owner: everyone
 *   POST /auth/users  { name, role, title?, projects, login?, password? }
 *   POST /auth/users/:id  { name?, role?, title?, projects?, active?, renew?, login?, password? }
 */
import type http from 'node:http';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { CompanyStore, Role, User } from './store';

const COOKIE = 'pl_s';
const secret = () => randomBytes(24).toString('base64url');
const pub = (u: User) => ({ id: u.id, name: u.name, role: u.role, title: u.title, login: u.login, projects: u.projects });

export const hashPass = (p: string) => {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(p, salt, 32).toString('hex')}`;
};
export const passOk = (p: string, hash: string | null) => {
  if (!hash) return false;
  const [salt, h] = hash.split(':');
  const want = Buffer.from(h ?? '', 'hex');
  const got = scryptSync(p, salt ?? '', 32);
  return want.length === got.length && timingSafeEqual(want, got);
};

/** Wrong passwords per username: after 10 in 15 minutes, wait. */
const misses = new Map<string, { n: number; at: number }>();
const blocked = (login: string) => {
  const m = misses.get(login.toLowerCase());
  return !!m && m.n >= 10 && Date.now() - m.at < 15 * 60_000;
};
const miss = (login: string) => {
  const k = login.toLowerCase();
  const m = misses.get(k);
  misses.set(k, m && Date.now() - m.at < 15 * 60_000 ? { n: m.n + 1, at: m.at } : { n: 1, at: Date.now() });
};

/** Claude works with the permissions of the person talking to it: its doors carry a key for them. */
const doorKeys = new Map<string, User>();
export function doorKey(u: User): { key: string; drop: () => void } {
  const key = secret();
  doorKeys.set(key, u);
  return { key, drop: () => doorKeys.delete(key) };
}

const cookieOf = (req: http.IncomingMessage) => {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return decodeURIComponent(v.join('='));
  }
  return null;
};

/** The signed-in person, or the person Claude works for. */
export function userOf(store: CompanyStore, req: http.IncomingMessage): User | null {
  const key = req.headers['x-pourline-key'];
  if (typeof key === 'string' && doorKeys.has(key)) {
    const u = doorKeys.get(key)!;
    return store.user(u.id)?.active ? store.user(u.id) : null;
  }
  const t = cookieOf(req);
  return t ? store.sessionUser(t) : null;
}

const send = (res: http.ServerResponse, status: number, body: unknown, cookie?: string) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', ...(cookie ? { 'set-cookie': cookie } : {}) });
  res.end(JSON.stringify(body));
};

function signIn(store: CompanyStore, req: http.IncomingMessage, u: User): string {
  const t = secret();
  store.addSession(t, u.id);
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `${COOKIE}=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 400}${secure}`;
}

async function body(req: http.IncomingMessage): Promise<unknown> {
  let b = '';
  for await (const c of req) {
    b += c;
    if (b.length > 20_000) throw new Error('too large');
  }
  return b ? JSON.parse(b) : {};
}

const role = z.enum(['factory', 'site', 'ceo']);
const name = z.string().trim().min(1).max(80);
const title = z.string().trim().max(80);
const projects = z.array(z.string().max(60)).max(200);
const login = z.string().trim().min(2).max(40).regex(/^[\p{L}\p{N}._-]+$/u);
const password = z.string().min(6).max(200);

/** Handles /auth/*. */
export async function handleAuth(store: CompanyStore, req: http.IncomingMessage, res: http.ServerResponse, path: string, user: User | null): Promise<void> {
  try {
    const route = `${req.method} ${path.replace(/^\/auth\/users\/[\w-]+$/, '/auth/users/:id')}`;
    if (route === 'GET /auth/me') return send(res, 200, { setup: !store.hasUsers(), user: user ? pub(user) : null });
    if (route === 'POST /auth/setup') {
      if (store.hasUsers()) return send(res, 403, { error: 'უკვე შექმნილია' });
      const b = z.object({ name, login, password }).parse(await body(req));
      const u: User = { id: secret().slice(0, 10), name: b.name, role: 'ceo', title: '', projects: [], token: secret(), login: b.login, active: true, at: new Date().toISOString() };
      store.saveUser(u);
      store.setPass(u.id, hashPass(b.password));
      return send(res, 200, { user: pub(u) }, signIn(store, req, u));
    }
    if (route === 'POST /auth/signin') {
      const b = z.object({ login: z.string().trim().max(40), password: z.string().max(200) }).parse(await body(req));
      if (blocked(b.login)) return send(res, 429, { error: 'ბევრი მცდელობა. სცადეთ 15 წუთში.' });
      const f = store.userByLogin(b.login);
      if (!f || !passOk(b.password, f.pass)) {
        miss(b.login);
        return send(res, 401, { error: 'მომხმარებელი ან პაროლი არასწორია' });
      }
      misses.delete(b.login.toLowerCase());
      return send(res, 200, { user: pub(f.user) }, signIn(store, req, f.user));
    }
    if (route === 'POST /auth/login') {
      const b = z.object({ token: z.string().max(100) }).parse(await body(req));
      const u = store.userByToken(b.token);
      if (!u) return send(res, 401, { error: 'ბმული აღარ მუშაობს. სთხოვეთ ახალი.' });
      return send(res, 200, { user: pub(u) }, signIn(store, req, u));
    }
    if (route === 'POST /auth/logout') {
      const t = cookieOf(req);
      if (t) store.dropSession(t);
      return send(res, 200, { ok: true }, `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
    }
    if (route === 'POST /auth/password') {
      if (!user) return send(res, 401, { error: 'შედით სისტემაში' });
      const b = z.object({ old: z.string().max(200), password }).parse(await body(req));
      const f = user.login ? store.userByLogin(user.login) : null;
      // Someone who came by a link and never had a password may set one.
      if (f?.pass && !passOk(b.old, f.pass)) return send(res, 400, { error: 'ძველი პაროლი არასწორია' });
      store.setPass(user.id, hashPass(b.password), true);
      return send(res, 200, { ok: true });
    }
    if (!user || user.role !== 'ceo') return send(res, 403, { error: 'მხოლოდ ხელმძღვანელობისთვის' });
    if (route === 'GET /auth/users') return send(res, 200, { users: store.users() });
    if (route === 'POST /auth/users') {
      const b = z.object({ name, role, title: title.default(''), projects: projects.default([]), login: login.optional(), password: password.optional() }).parse(await body(req));
      const id = secret().slice(0, 10);
      if (b.login && store.loginTaken(b.login, id)) return send(res, 400, { error: 'ეს მომხმარებლის სახელი დაკავებულია' });
      const u: User = { id, name: b.name, role: b.role as Role, title: b.title, projects: b.role === 'site' ? b.projects : [], token: secret(), login: b.login ?? '', active: true, at: new Date().toISOString() };
      store.saveUser(u);
      if (b.password) store.setPass(u.id, hashPass(b.password));
      return send(res, 200, { user: u });
    }
    if (route === 'POST /auth/users/:id') {
      const was = store.user(path.split('/').pop()!);
      if (!was) return send(res, 404, { error: 'Not found' });
      const b = z.object({ name: name.optional(), role: role.optional(), title: title.optional(), projects: projects.optional(), active: z.boolean().optional(), renew: z.boolean().optional(), login: login.optional(), password: password.optional() }).parse(await body(req));
      if (was.id === user.id && (b.active === false || (b.role && b.role !== 'ceo'))) return send(res, 400, { error: 'საკუთარ თავს ვერ გამორთავთ' });
      if (b.login && store.loginTaken(b.login, was.id)) return send(res, 400, { error: 'ეს მომხმარებლის სახელი დაკავებულია' });
      const r = b.role ?? was.role;
      const u: User = { ...was, name: b.name ?? was.name, role: r, title: b.title ?? was.title, login: b.login ?? was.login, projects: r === 'site' ? (b.projects ?? was.projects) : [], active: b.active ?? was.active, token: b.renew ? secret() : was.token };
      store.saveUser(u);
      if (b.renew || b.role) store.dropSessions(u.id);
      if (b.password) store.setPass(u.id, hashPass(b.password), u.id === user.id);
      return send(res, 200, { user: u });
    }
    send(res, 404, { error: 'Not found' });
  } catch (err) {
    const bad = err instanceof z.ZodError ? err.issues[0]?.path[0] : null;
    send(res, 400, { error: bad === 'login' ? 'მომხმარებლის სახელი: მინიმუმ 2 ასო ან ციფრი, გამოტოვების გარეშე' : bad === 'password' ? 'პაროლი: მინიმუმ 6 სიმბოლო' : err instanceof z.ZodError ? 'Bad input' : 'Bad request' });
  }
}
