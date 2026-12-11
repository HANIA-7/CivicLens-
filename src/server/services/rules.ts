import type { Status } from "./types";

/** Reports are editable only while they are still "submitted". */
export function editWindowOpen(status: Status): boolean {
  return status === "submitted";
}
