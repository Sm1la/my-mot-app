import { isLowCostFlatAndShop, type BlockId } from "@/lib/project-blocks";
import type { Project } from "@/lib/types";

export const movementCompanies = new Set(["selangor-properties", "selayang-mulia", "keruan-jaya"]);
export const movementBlockNames: Partial<Record<BlockId, string>> = {
  mawar: "Block Mawar (A)",
  teratai: "Block Teratai (B)",
};
const selayangMovementPhases = new Set(["phase 1", "phase 1b", "phase 1c"]);

export function canAddMovementUnit(project: Project) {
  return movementCompanies.has(project.company_id) &&
    (project.company_id !== "selayang-mulia" || isLowCostFlatAndShop(project)
      || selayangMovementPhases.has(project.name.trim().toLowerCase()));
}

export type FileMovement = {
  id: string;
  file_id: string;
  company_id: string;
  project_name: string;
  unit_label: string;
  out_on: string | null;
  holder: string | null;
  purpose: string | null;
  due_on: string | null;
  in_on: string | null;
  received_by: string | null;
  return_note: string | null;
  created_at: string;
};

export function movementToday() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kuala_Lumpur" });
}

export function movementStatus(movement: FileMovement | undefined, today: string) {
  if (!movement) return "Unrecorded";
  if (movement.in_on) return "In office";
  return movement.due_on && movement.due_on < today ? "Overdue" : "Out";
}
