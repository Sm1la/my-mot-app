export const movementCompanies = new Set(["selangor-properties", "selayang-mulia", "keruan-jaya"]);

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
