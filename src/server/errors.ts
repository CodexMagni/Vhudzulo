/** The one error type services throw. Routes turn it into the standard error format. */
const STATUS = {
  VALIDATION: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  TOO_MANY: 429,
} as const;

export type ErrorCode = keyof typeof STATUS;

export class AppError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.status = STATUS[code];
  }
}

export const notFound = () => new AppError("NOT_FOUND", "Not found.");
export const signedOut = () => new AppError("UNAUTHENTICATED", "Log in to continue.");
export const conflict = (message: string) => new AppError("CONFLICT", message);
export const tooMany = () => new AppError("TOO_MANY", "You have sent a lot of messages. Wait an hour, then try again.");
export const forbidden = (message = "You are not allowed to do that.") => new AppError("FORBIDDEN", message);
