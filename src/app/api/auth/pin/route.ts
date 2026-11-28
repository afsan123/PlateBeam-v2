import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  canAccessPath,
  PIN_COOKIE_NAME,
  PIN_SESSION_TTL_SECONDS,
  signPinSession,
  verifyPinSession,
} from "@/lib/auth/pin-session";
import { INITIAL_STAFF_USERS } from "@/lib/seed-data";
import { getServerSupabaseClient } from "@/lib/supabase-server";
import type { StaffRole } from "@/lib/types";

const RATE_LIMIT_MAP = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = RATE_LIMIT_MAP.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    RATE_LIMIT_MAP.set(clientKey, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 20) return false;
  entry.count += 1;
  return true;
}

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(PIN_COOKIE_NAME)?.value;
  const session = await verifyPinSession(token);
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null });
  }
  return NextResponse.json({
    authenticated: true,
    user: {
      id: session.sub,
      name: session.name,
      role: session.role,
      station: session.station ?? null,
    },
  });
}

export async function POST(request: Request) {
  const clientKey = request.headers.get("x-forwarded-for") || "local";
  if (!checkRateLimit(clientKey)) {
    return NextResponse.json(
      { error: "Too many PIN attempts. Wait 60 seconds." },
      { status: 429 }
    );
  }

  let body: { pin?: string; next?: string; requiredScope?: "staff" | "kitchen" | "admin" | "override" };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const pin = (body.pin || "").trim();
  if (!/^\d{4,8}$/.test(pin)) {
    return NextResponse.json({ error: "Enter a valid 4–8 digit PIN." }, { status: 400 });
  }

  let matchedUser: { id: string; name: string; role: StaffRole; station?: string | null } | null = null;
  const sb = getServerSupabaseClient();

  if (sb) {
    const { data } = await sb
      .from("staff_users")
      .select("id, name, role, station, active, pin_code")
      .eq("pin_code", pin)
      .eq("active", true)
      .limit(1)
      .maybeSingle();

    if (data) {
      matchedUser = {
        id: String(data.id),
        name: String(data.name),
        role: data.role as StaffRole,
        station: (data.station as string | null) ?? null,
      };
    }
  }

  if (!matchedUser) {
    const fallback = INITIAL_STAFF_USERS.find((u) => u.active && u.pinCode === pin);
    if (fallback) {
      matchedUser = {
        id: fallback.id,
        name: fallback.name,
        role: fallback.role,
        station: fallback.station ?? null,
      };
    }
  }

  if (!matchedUser) {
    return NextResponse.json({ error: "Invalid or inactive staff PIN." }, { status: 401 });
  }

  if (body.requiredScope === "override") {
    if (matchedUser.role !== "manager" && matchedUser.role !== "owner") {
      return NextResponse.json(
        { error: "Manager or Owner PIN required for override." },
        { status: 403 }
      );
    }
    return NextResponse.json({
      authorized: true,
      authorizedBy: matchedUser.name,
      role: matchedUser.role,
    });
  }

  const targetPath =
    body.next && body.next.startsWith("/")
      ? body.next
      : body.requiredScope === "kitchen"
        ? "/kitchen"
        : body.requiredScope === "admin"
          ? "/admin"
          : "/staff";

  if (!canAccessPath(matchedUser.role, targetPath)) {
    return NextResponse.json(
      { error: `Role "${matchedUser.role}" cannot access ${targetPath}.` },
      { status: 403 }
    );
  }

  const signedToken = await signPinSession({
    sub: matchedUser.id,
    name: matchedUser.name,
    role: matchedUser.role,
    station: matchedUser.station ?? null,
  });

  if (sb) {
    void sb.from("audit_logs").insert({
      id: crypto.randomUUID(),
      actor_name: matchedUser.name,
      actor_role: matchedUser.role,
      action_type: "STAFF_LOGIN",
      entity_type: "staff_users",
      entity_id: matchedUser.id,
      delta_amount_bdt: 0,
      note: `Signed in to ${targetPath}`,
      occurred_at: new Date().toISOString(),
    });
  }

  const response = NextResponse.json({
    authenticated: true,
    redirectTo: targetPath,
    user: matchedUser,
  });

  response.cookies.set(PIN_COOKIE_NAME, signedToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PIN_SESSION_TTL_SECONDS,
  });

  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(PIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
