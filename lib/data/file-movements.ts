import { getWorkspace } from "@/lib/data/workspace";
import type { FileMovement } from "@/lib/file-movements";
import type { FileWithPurchasers } from "@/lib/types";

const movementColumns = "id, file_id, company_id, project_name, unit_label, out_on, holder, purpose, due_on, in_on, received_by, return_note, created_at";
const pageSize = 500;

export async function getFileMovements(fileId?: string) {
  const { supabase } = await getWorkspace();
  const records: FileMovement[] = [];
  for (let offset = 0; ; offset += pageSize) {
    let query = supabase.from("demo_file_movements").select(movementColumns);
    if (fileId) query = query.eq("file_id", fileId);
    const { data, error } = await query.order("created_at", { ascending: false })
      .order("id", { ascending: false }).range(offset, offset + pageSize - 1);
    if (error) throw new Error("Could not load file movements. Please refresh and try again.");
    records.push(...data);
    if (data.length < pageSize) return records;
  }
}

type MovementUnit = Pick<FileWithPurchasers, "id" | "file_ref" | "unit_no" | "project_id" | "block_id" | "property_type">;

export async function getMovementUnits(projectIds: string[]) {
  if (!projectIds.length) return [];
  const { supabase, files } = await getWorkspace();
  const units: MovementUnit[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from(files)
      .select("id, file_ref, unit_no, project_id, block_id, property_type")
      .in("project_id", projectIds).order("unit_no").order("id")
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error("Could not load units for file movements. Please refresh and try again.");
    units.push(...data);
    if (data.length < pageSize) return units;
  }
}
