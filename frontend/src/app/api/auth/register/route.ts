import { NextRequest } from "next/server";
import { handleAuthGatewayRequest } from "@/lib/server/gateway";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  return handleAuthGatewayRequest(
    "/api/v1/auth/register",
    body,
    request.headers.get("X-Correlation-Id")
  );
}
