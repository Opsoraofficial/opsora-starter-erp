// Maps backend errors to safe, user-friendly messages.
// Never surface raw Supabase/PostgREST messages to users.
export function friendlyError(err: unknown, fallback = "Something went wrong. Please try again."): string {
  // Log full detail for debugging only
  // eslint-disable-next-line no-console
  console.error(err);

  const e = err as { message?: string; code?: string; status?: number } | null;
  const msg = (e?.message || "").toLowerCase();
  const code = e?.code;

  if (code === "23505" || msg.includes("duplicate key") || msg.includes("unique constraint")) {
    return "This record already exists.";
  }
  if (code === "23503" || msg.includes("foreign key")) {
    return "This item is referenced elsewhere and cannot be changed.";
  }
  if (code === "23514" || msg.includes("check constraint") || msg.includes("violates check")) {
    return "Some values are invalid. Please review and try again.";
  }
  if (msg.includes("insufficient stock")) {
    return "Insufficient stock for one or more products.";
  }
  if (msg.includes("row-level security") || msg.includes("permission denied") || e?.status === 403) {
    return "You don't have permission to perform this action.";
  }
  if (msg.includes("invalid login credentials") || msg.includes("invalid_grant")) {
    return "Invalid email or password.";
  }
  if (msg.includes("email not confirmed")) {
    return "Please confirm your email before signing in.";
  }
  if (msg.includes("network") || msg.includes("fetch")) {
    return "Network error. Please check your connection.";
  }
  return fallback;
}
