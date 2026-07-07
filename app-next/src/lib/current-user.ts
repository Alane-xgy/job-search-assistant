// Current-user resolution for the data isolation layer.
//
// ⚠️ THIS IS NOT AUTHENTICATION. The current user is declared through the
// `x-user-id` request header, which any client can forge — anyone can claim to
// be any user. This module is purely an *isolation conduit*: it decides which
// `userId` scope a request runs under so the data layer can force `where userId`
// on every query. Real authentication (issuing trusted sessions, verifying
// identity) is a separate, later slice and is deliberately out of scope here.
//
// DEFAULT_USER_ID is the fallback identity. It is shared verbatim across three
// places that must agree exactly: this fallback, the migration backfill SQL,
// and the seed default user. The frontend sends no header today, so it always
// resolves to this default and existing behavior is unchanged.

export const DEFAULT_USER_ID = "default_user";

// Read the declared user from the `x-user-id` header. A trimmed, non-empty
// value is used as-is; anything else (missing header, blank value) falls back
// to DEFAULT_USER_ID so header-less requests keep hitting the seeded default.
export function resolveUserId(request: Request): string {
  const header = request.headers.get("x-user-id");
  if (typeof header === "string") {
    const trimmed = header.trim();
    if (trimmed) return trimmed;
  }
  return DEFAULT_USER_ID;
}
