import type { View } from "../types/ui";

export const PATHS: Record<View, string> = {
  landing: "/",
  login: "/login",
  board: "/app",
  create: "/app/create",
  agent: "/app/agent",
  workers: "/app/workers",
};

/** Who may open a route: anyone, anyone with a session, or a wallet-backed member. */
export type Access = "public" | "session" | "member";

export const ACCESS: Record<View, Access> = {
  landing: "public",
  login: "public",
  board: "session",
  create: "member",
  agent: "session",
  workers: "session",
};

export function pathForView(view: View): string {
  return PATHS[view];
}

export function viewFromPath(pathname: string): View {
  if (pathname.startsWith("/app/create")) return "create";
  if (pathname.startsWith("/app/agent")) return "agent";
  if (pathname.startsWith("/app/workers")) return "workers";
  if (pathname.startsWith("/app")) return "board";
  if (pathname.startsWith("/login")) return "login";
  return "landing";
}

export type Role = "member" | "guest" | null;

export function canAccess(view: View, role: Role): boolean {
  const need = ACCESS[view];
  if (need === "public") return true;
  if (need === "session") return role !== null;
  return role === "member";
}

/** Where to go when a guard rejects the current route. */
export function fallbackFor(view: View): View {
  return ACCESS[view] === "member" ? "board" : "login";
}
