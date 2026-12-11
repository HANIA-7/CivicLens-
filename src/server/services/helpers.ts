import { forbidden } from "../errors";
import type { SessionUserLike } from "./types";

export function isAdminUser(viewer: SessionUserLike | null | undefined): boolean {
  return viewer?.role === "admin";
}

export function assertOwnerOrAdmin(viewer: SessionUserLike, ownerId: string) {
  if (viewer.role === "admin") return;
  if (viewer.id !== ownerId) throw forbidden("You can only see your own reports");
}

export function assertOwner(viewer: SessionUserLike, ownerId: string) {
  if (viewer.id !== ownerId) throw forbidden("Only the reporter can change this report");
}

export function canView(viewer: SessionUserLike, ownerId: string): boolean {
  return viewer.role === "admin" || viewer.id === ownerId;
}
