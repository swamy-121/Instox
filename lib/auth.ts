import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getUserById, User } from "./store";

const COOKIE = "instox_session";
const SECRET = process.env.SESSION_SECRET || "instox-sandbox-dev-secret-change-me";

type Payload = { uid: string; exp: number };

function sign(data: string): string {
  return crypto.createHmac("sha256", SECRET).update(data).digest("base64url");
}

export function createToken(userId: string, days = 7): string {
  const payload: Payload = { uid: userId, exp: Date.now() + days * 86400000 };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

function verifyToken(token?: string): Payload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as Payload;
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<User | null> {
  const jar = await cookies();
  const payload = verifyToken(jar.get(COOKIE)?.value);
  if (!payload) return null;
  const user = await getUserById(payload.uid);
  if (!user || user.status !== "active") return null;
  return user;
}

export async function setSessionCookie(userId: string) {
  const jar = await cookies();
  jar.set(COOKIE, createToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 86400,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export function hashCode(code: string): string {
  return crypto.createHash("sha256").update(code + SECRET).digest("hex");
}

export function makeOtp(): string {
  return String(crypto.randomInt(100000, 999999));
}

export function makeRefCode(name: string): string {
  const base = name.replace(/[^a-zA-Z]/g, "").slice(0, 5).toUpperCase() || "INSTOX";
  return `${base}${String(crypto.randomInt(10, 99))}`;
}
