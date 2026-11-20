import { ApiError } from './client';

/** True for failures on our side (the person did nothing wrong). */
export function isServerError(error: Error): boolean {
  return error instanceof ApiError && error.status >= 500;
}

/** The sentence people see. Never shows technical wording, status codes or ids. */
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return 'Something went wrong. Please try again.';
  if (error instanceof ApiError) {
    if (error.status === 0) return "Can't reach the server. Check your internet connection and try again.";
    if (error.status >= 500) return 'Something went wrong on our side. Please try again in a moment.';
    if (error.status === 429) return 'Too many attempts. Please wait a moment and try again.';
  }
  return error.message || 'Something went wrong. Please try again.';
}

/** A short code for support, only for server errors. It is for the administrator, not the member. */
export function supportCode(error: unknown): string | undefined {
  return error instanceof ApiError && error.status >= 500 ? error.traceId : undefined;
}
