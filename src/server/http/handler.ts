import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { getActor } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import type { MaybeActor } from "@/server/policies";

/** The one error format: a code, a plain message and any field errors. */
function errorResponse(error: unknown) {
  if (error instanceof ZodError) {
    const fields = Object.fromEntries(error.issues.map((i) => [i.path.join(".") || "form", i.message]));
    error = new AppError("VALIDATION", "Check the highlighted fields.", fields);
  }
  if (error instanceof AppError) {
    return NextResponse.json({ code: error.code, message: error.message, fields: error.fields }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ code: "INTERNAL", message: "Something went wrong. Try again." }, { status: 500 });
}

function checkOrigin(request: Request) {
  if (request.method === "GET" || request.method === "HEAD") return;
  const expected = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;
  if (request.headers.get("origin") !== expected) throw new AppError("FORBIDDEN", "This request came from another site.");
}

export function handler<P = object>(
  run: (args: { request: Request; actor: MaybeActor; params: P }) => Promise<unknown>,
) {
  return async (request: Request, context: { params: Promise<P> }) => {
    try {
      checkOrigin(request);
      const [actor, params] = await Promise.all([getActor(), context.params]);
      const result = await run({ request, actor, params });
      return result instanceof Response ? result : NextResponse.json(result, { headers: { "cache-control": "no-store" } });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export async function readBody<T>(request: Request, schema: ZodType<T>): Promise<T> {
  const body = await request.json().catch(() => { throw new AppError("VALIDATION", "Send valid JSON."); });
  return schema.parse(body);
}
