import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME } from "@/lib/server/gateway";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/wallets",
  "/deposit",
  "/withdraw",
  "/transfer",
  "/scheduled-payments",
  "/recurring-payments",
  "/execution-history",
  "/transactions",
  "/profile",
];

const AUTH_ROUTES = ["/login", "/register"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasToken = Boolean(request.cookies.get(AUTH_COOKIE_NAME)?.value);

  if (pathname === "/") {
    return NextResponse.redirect(
      new URL(hasToken ? "/dashboard" : "/login", request.url)
    );
  }

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (isProtected && !hasToken) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const isAuthPage = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
  if (isAuthPage && hasToken) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/register",
    "/dashboard/:path*",
    "/wallets/:path*",
    "/deposit/:path*",
    "/withdraw/:path*",
    "/transfer/:path*",
    "/scheduled-payments/:path*",
    "/recurring-payments/:path*",
    "/execution-history/:path*",
    "/transactions/:path*",
    "/profile/:path*",
  ],
};
