import { NextResponse } from "next/server";
import type { AuthResponse } from "@/lib/types/api";

export const AUTH_COOKIE_NAME = "ledgerflux_token";

export function getApiGatewayUrl(): string {
  return (process.env.LEDGERFLUX_API_GATEWAY_URL || "http://localhost:8080").replace(/\/+$/, "");
}

export async function handleAuthGatewayRequest(
  gatewayPath: "/api/v1/auth/login" | "/api/v1/auth/register",
  body: unknown,
  correlationId?: string | null
): Promise<NextResponse> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (correlationId) {
    headers["X-Correlation-Id"] = correlationId;
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${getApiGatewayUrl()}${gatewayPath}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      {
        timestamp: new Date().toISOString(),
        status: 503,
        error: "GATEWAY_UNAVAILABLE",
        message: "Unable to connect to LedgerFlux API Gateway.",
        path: gatewayPath,
      },
      { status: 503 }
    );
  }

  const text = await upstream.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { message: text };
    }
  }

  if (!upstream.ok) {
    return NextResponse.json(parsed ?? { message: "Authentication failed" }, {
      status: upstream.status,
    });
  }

  const auth = parsed as AuthResponse;
  const response = NextResponse.json(
    {
      userId: auth.userId,
      email: auth.email,
      fullName: auth.fullName,
    },
    { status: upstream.status }
  );

  response.cookies.set(AUTH_COOKIE_NAME, auth.accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: auth.expiresInSeconds > 0 ? auth.expiresInSeconds : 3600,
  });

  return response;
}
