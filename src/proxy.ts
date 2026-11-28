import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  canAccessPath,
  PIN_COOKIE_NAME,
  verifyPinSession,
} from "@/lib/auth/pin-session";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(PIN_COOKIE_NAME)?.value;
  const session = await verifyPinSession(token);

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (!canAccessPath(session.role, pathname)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    loginUrl.searchParams.set("error", "forbidden");
    return NextResponse.redirect(loginUrl);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pb-staff-id", session.sub);
  requestHeaders.set("x-pb-staff-role", session.role);
  requestHeaders.set("x-pb-staff-name", session.name);

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: ["/staff/:path*", "/kitchen/:path*", "/admin/:path*"],
};
