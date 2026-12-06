import { NextResponse, type NextRequest } from "next/server";
import { createDemoToken, demoCookieName, isDemoToken } from "@/lib/demo-session";

const retiredAuthPaths = new Set(["/login", "/signup", "/forgot-password", "/reset-password", "/auth/callback"]);

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (retiredAuthPaths.has(pathname)) return NextResponse.redirect(new URL("/", request.url), 303);
  const trackerRoute = pathname === "/" || pathname === "/activity" || pathname === "/outstanding" || pathname === "/file-movements" || pathname.startsWith("/file-movements/") || pathname === "/signing-report" || pathname === "/signing-report/export" || pathname.startsWith("/files/") || pathname.startsWith("/projects/");
  const currentToken = request.cookies.get(demoCookieName)?.value;
  const newToken = trackerRoute && !isDemoToken(currentToken) ? createDemoToken() : null;
  if (newToken) request.cookies.set(demoCookieName, newToken);

  const response = NextResponse.next({ request });
  if (newToken) {
    response.cookies.set(demoCookieName, newToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  if (trackerRoute) response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
