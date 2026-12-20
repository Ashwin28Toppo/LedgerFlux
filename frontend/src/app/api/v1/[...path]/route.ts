import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, getApiGatewayUrl } from "@/lib/server/gateway";

const FORWARDED_HEADERS = ["idempotency-key", "x-correlation-id", "content-type"];

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;
  const targetPath = `/api/v1/${path.join("/")}`;
  const search = request.nextUrl.search;
  const targetUrl = `${getApiGatewayUrl()}${targetPath}${search}`;

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json(
      {
        timestamp: new Date().toISOString(),
        status: 401,
        error: "UNAUTHORIZED",
        message: "Authentication required",
        path: targetPath,
      },
      { status: 401 }
    );
  }

  const headers = new Headers();
  headers.set("Authorization", `Bearer ${token}`);
  for (const name of FORWARDED_HEADERS) {
    const val = request.headers.get(name);
    if (val) headers.set(name, val);
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? await request.text() : undefined;

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, {
      method: request.method,
      headers,
      body: body || undefined,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      {
        timestamp: new Date().toISOString(),
        status: 503,
        error: "GATEWAY_UNAVAILABLE",
        message: "Unable to connect to LedgerFlux API Gateway.",
        path: targetPath,
      },
      { status: 503 }
    );
  }

  const text = await upstream.text();
  const responseHeaders = new Headers();
  const contentType = upstream.headers.get("content-type");
  if (contentType) responseHeaders.set("Content-Type", contentType);
  const replayed = upstream.headers.get("x-idempotent-replayed");
  if (replayed) responseHeaders.set("X-Idempotent-Replayed", replayed);
  const corrId = upstream.headers.get("x-correlation-id");
  if (corrId) responseHeaders.set("X-Correlation-Id", corrId);

  const response = new NextResponse(text || null, {
    status: upstream.status,
    headers: responseHeaders,
  });

  if (upstream.status === 401) {
    response.cookies.set(AUTH_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
  }

  return response;
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
