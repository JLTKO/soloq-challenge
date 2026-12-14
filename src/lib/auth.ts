import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "soloq_admin";
const MAX_AGE_S = 7 * 86400;

function key(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  return pw ? createHmac("sha256", "soloq-admin-session").update(pw).digest("hex") : null;
}
const sign = (payload: string, k: string) => createHmac("sha256", k).update(payload).digest("base64url");

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function checkPassword(given: string): boolean {
  const pw = process.env.ADMIN_PASSWORD;
  return !!pw && safeEqual(createHmac("sha256", "cmp").update(given).digest("hex"), createHmac("sha256", "cmp").update(pw).digest("hex"));
}

/** Session admin : cookie httpOnly signé (expiration + HMAC dérivé du mot de passe). */
export async function openSession() {
  const k = key();
  if (!k) throw new Error("ADMIN_PASSWORD n'est pas défini.");
  const exp = String(Date.now() + MAX_AGE_S * 1000);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp, k)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: MAX_AGE_S,
  });
}

export async function closeSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const k = key();
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!k || !raw) return false;
  const [exp, sig] = raw.split(".");
  return !!exp && !!sig && Number(exp) > Date.now() && safeEqual(sig, sign(exp, k));
}

export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("Session admin expirée : reconnecte-toi.");
}
