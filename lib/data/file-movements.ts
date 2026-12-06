import { getDemoWorkspace } from "@/lib/data/workspace";
import type { FileMovement } from "@/lib/file-movements";
import type { FileWithPurchasers } from "@/lib/types";

const movementColumns = "id, file_id, company_id, project_name, unit_label, out_on, holder, purpose, due_on, in_on, received_by, return_note, created_at";
const pageSize = 500;

export async function getFileMovements(fileId?: string) {
  const { supabase } = await getDemoWorkspace();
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

const unitColumns = "id, unit_no, project_id, block_id, property_type";
type MovementUnit = Pick<FileWithPurchasers, "id" | "block_id" | "property_type"> & { unit_no: string; project_id: string };

export async function getMovementUnit(id: string): Promise<MovementUnit | null> {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) return null;
  const { supabase } = await getDemoWorkspace();
  const { data, error } = await supabase.from("demo_physical_files").select(unitColumns).eq("id", id).maybeSingle();
  if (error) throw new Error("Could not load the physical file. Please refresh and try again.");
  return data;
}

export async function getMovementUnits(projectIds: string[]) {
  if (!projectIds.length) return [];
  const { supabase } = await getDemoWorkspace();
  const units: MovementUnit[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("demo_physical_files")
      .select(unitColumns)
      .in("project_id", projectIds).order("unit_no").order("id")
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error("Could not load units for file movements. Please refresh and try again.");
    units.push(...data);
    if (data.length < pageSize) return units;
  }
}
