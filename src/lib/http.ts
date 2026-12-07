import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Wraps a route handler with uniform JSON error handling. */
export function handler<C = unknown>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
      if (err instanceof ZodError) {
        const first = err.issues[0];
        const path = first?.path.join(".");
        return NextResponse.json(
          { error: path ? `${path}: ${first.message}` : first?.message ?? "Invalid input" },
          { status: 422 },
        );
      }
      if (typeof err === "object" && err && "code" in err && (err as { code: number }).code === 11000) {
        return NextResponse.json({ error: "A record with this value already exists" }, { status: 409 });
      }
      console.error(err);
      return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
    }
  };
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
}

export function isObjectId(id: string) {
  return /^[a-f\d]{24}$/i.test(id);
}

export function assertObjectId(id: string) {
  if (!isObjectId(id)) throw new HttpError(404, "Not found");
}
