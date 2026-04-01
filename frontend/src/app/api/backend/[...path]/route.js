import { NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_API_URL || "http://127.0.0.1:8001";
const API_KEY = process.env.NEXT_PUBLIC_API_KEY || "";

async function resolvePathSegments(paramsPromiseOrObject) {
  const params =
    typeof paramsPromiseOrObject?.then === "function"
      ? await paramsPromiseOrObject
      : paramsPromiseOrObject;

  return Array.isArray(params?.path) ? params.path : [];
}

async function proxyRequest(request, paramsPromiseOrObject, method) {
  const pathSegments = await resolvePathSegments(paramsPromiseOrObject);
  const incomingUrl = new URL(request.url);
  const backendPath = pathSegments.join("/");
  const targetUrl = `${BACKEND_URL}/${backendPath}${incomingUrl.search}`;

  const headers = {};
  if (API_KEY) headers["x-api-key"] = API_KEY;
  const contentType = request.headers.get("content-type");
  if (contentType) {
    headers["content-type"] = contentType;
  }


  const init = {
    method,
    headers,
    cache: "no-store",
  };

  if (method !== "GET" && method !== "HEAD") {
    init.body = await request.text();
  }

  try {
    const backendResponse = await fetch(targetUrl, init);
    const responseText = await backendResponse.text();
    const responseType = backendResponse.headers.get("content-type") || "";

    if (responseType.includes("application/json")) {
      const payload = responseText ? JSON.parse(responseText) : null;
      return NextResponse.json(payload, { status: backendResponse.status });
    }

    return new NextResponse(responseText, {
      status: backendResponse.status,
      headers: { "content-type": responseType || "text/plain" },
    });
  } catch (error) {
    const detail =
      error instanceof Error ? error.message : "Unknown error while contacting backend API.";

    return NextResponse.json({ detail }, { status: 502 });
  }
}

export async function GET(request, context) {
  return proxyRequest(request, context.params, "GET");
}

export async function POST(request, context) {
  return proxyRequest(request, context.params, "POST");
}
