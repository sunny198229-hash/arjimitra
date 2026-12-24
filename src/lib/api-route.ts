import "server-only";
import { z } from "zod";
import { AppError } from "./errors";
import { createRateLimiter } from "./rate-limit";

/** Wraps a route: same-site only, rate limited, and errors returned as a code the browser can explain. */
export function apiRoute(handler: (request: Request) => Promise<unknown>, perMinute = 20) {
  const allow = createRateLimiter(perMinute);
  return async function POST(request: Request): Promise<Response> {
    try {
      if (request.headers.get("sec-fetch-site") === "cross-site") return Response.json({ error: "service" }, { status: 403 });
      const visitor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
      if (!allow(visitor)) throw new AppError("too_many_requests");
      const result = await handler(request);
      return result instanceof Response ? result : Response.json(result, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      if (error instanceof AppError) return Response.json({ error: error.code }, { status: error.httpStatus });
      if (error instanceof z.ZodError || error instanceof SyntaxError) return Response.json({ error: "service" }, { status: 400 });
      // The name only: messages can contain what the user said.
      console.error(JSON.stringify({ route: new URL(request.url).pathname, error: error instanceof Error ? error.name : "unknown" }));
      return Response.json({ error: "service" }, { status: 500 });
    }
  };
}
