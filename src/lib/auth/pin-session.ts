import type { StaffRole } from "@/lib/types";

export const PIN_COOKIE_NAME = "pb_staff_session";
export const PIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12h shift

export interface PinSessionPayload {
  sub: string;
  name: string;
  role: StaffRole;
  station?: string | null;
  iat: number;
  exp: number;
}

export const ROUTE_ROLE_MATRIX: Array<{ prefix: string; roles: StaffRole[] }> = [
  {
    prefix: "/staff",
    roles: ["host", "waiter", "runner", "busser", "cashier", "manager", "owner"],
  },
  {
    prefix: "/kitchen",
    roles: ["cook", "bartender", "expo", "manager", "owner"],
  },
  {
    prefix: "/admin",
    roles: ["manager", "owner", "auditor"],
  },
];

export function canAccessPath(role: StaffRole, pathname: string): boolean {
  for (const rule of ROUTE_ROLE_MATRIX) {
    if (pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`)) {
      return rule.roles.includes(role);
    }
  }
  return true;
}

function getSecret(): string {
  return (
    process.env.PIN_SESSION_SECRET ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "platebeam-local-dev-secret-change-me"
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signPinSession(
  user: Omit<PinSessionPayload, "iat" | "exp">
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload: PinSessionPayload = {
    ...user,
    iat: now,
    exp: now + PIN_SESSION_TTL_SECONDS,
  };
  const encodedPayload = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await importHmacKey();
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(encodedPayload)
  );
  const encodedSig = toBase64Url(new Uint8Array(sigBuf));
  return `${encodedPayload}.${encodedSig}`;
}

export async function verifyPinSession(
  token: string | undefined | null
): Promise<PinSessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const [encodedPayload, encodedSig] = token.split(".");
  if (!encodedPayload || !encodedSig) return null;

  try {
    const key = await importHmacKey();
    const sigBytes = fromBase64Url(encodedSig);
    const sigArrayBuffer = new ArrayBuffer(sigBytes.byteLength);
    new Uint8Array(sigArrayBuffer).set(sigBytes);

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigArrayBuffer,
      new TextEncoder().encode(encodedPayload)
    );
    if (!valid) return null;

    const payloadBytes = fromBase64Url(encodedPayload);
    const payload = JSON.parse(new TextDecoder().decode(payloadBytes)) as PinSessionPayload;
    if (!payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
