import type { View } from "../types/ui";

export const PATHS: Record<View, string> = {
  landing: "/",
  board: "/app",
  job: "/app/job",
  create: "/app/create",
  agent: "/app/agent",
  workers: "/app/workers",
};

/** Who may open a route: anyone, or a wallet-backed member. There is no login wall:
 * signed-out visitors browse as observers and connect only to sign. */
export type Access = "public" | "member";

export const ACCESS: Record<View, Access> = {
  landing: "public",
  board: "public",
  job: "public",
  create: "member",
  agent: "public",
  workers: "public",
};

export function pathForView(view: View): string {
  return PATHS[view];
}

export function pathForJob(id: number): string {
  return `/app/job/${id}`;
}

/** The job id in `/app/job/123`, or null on any other path. */
export function jobIdFromPath(pathname: string): number | null {
  const match = pathname.match(/^\/app\/job\/(\d+)/);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function viewFromPath(pathname: string): View {
  if (pathname.startsWith("/app/create")) return "create";
  if (pathname.startsWith("/app/agent")) return "agent";
  if (pathname.startsWith("/app/workers")) return "workers";
  if (pathname.startsWith("/app/job")) return "job";
  if (pathname.startsWith("/app")) return "board";
  if (pathname.startsWith("/login")) return "board"; // retired: old links land on the board
  return "landing";
}

export type Role = "member" | null;

export function canAccess(view: View, role: Role): boolean {
  return ACCESS[view] === "public" || role === "member";
}

/** Where to go when a guard rejects the current route. */
export function fallbackFor(_view: View): View {
  return "board";
}
