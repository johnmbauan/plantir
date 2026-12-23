import { FunctionsHttpError } from "@supabase/supabase-js";
import supabase from "@/supabase";

/**
 * Holds a failed Edge Function call. Its message and `code` are the error code the function
 * answered with, or the client's own message when the function sent none (for example when the
 * network failed).
 */
export class EdgeFunctionError extends Error {
  readonly functionName: string;
  readonly code: string;
  /** Holds the HTTP status of the answer, or null when no answer arrived. */
  readonly status: number | null;

  constructor(functionName: string, code: string, status: number | null) {
    super(code);
    this.name = "EdgeFunctionError";
    this.functionName = functionName;
    this.code = code;
    this.status = status;
  }
}

/** Tells whether an answer is a function's `{ error }` body rather than its result. */
function isErrorAnswer(data: unknown): data is { error: unknown } {
  return data != null && typeof data === "object" && !Array.isArray(data) && "error" in data;
}

/** Reads the error code from the body of a failed answer, or null when the body has none. */
async function readAnsweredErrorCode(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.clone().json();
    return isErrorAnswer(body) && typeof body.error === "string" ? body.error : null;
  } catch {
    return null;
  }
}

/**
 * Calls an Edge Function with a JSON body and gives its JSON answer. A failed call, or an answer
 * that holds an `error` field, throws an EdgeFunctionError carrying the code the function sent.
 */
export async function invokeEdgeFunction<Answer>(
  functionName: string,
  body: Record<string, unknown>,
): Promise<Answer> {
  const { data, error } = await supabase.functions.invoke(functionName, { body });

  if (error) {
    if (error instanceof FunctionsHttpError && error.context instanceof Response) {
      const code = await readAnsweredErrorCode(error.context);
      throw new EdgeFunctionError(functionName, code ?? error.message, error.context.status);
    }
    throw new EdgeFunctionError(functionName, error instanceof Error ? error.message : String(error), null);
  }
  if (isErrorAnswer(data)) {
    throw new EdgeFunctionError(functionName, String(data.error), 200);
  }
  return data as Answer;
}
