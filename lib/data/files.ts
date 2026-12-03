import { getWorkspace } from "@/lib/data/workspace";
import type { FileWithPurchasers } from "@/lib/types";

const demoSampleReferences = ["DEMO-001", "DEMO-002", "DEMO-003"];
const fileColumns = "id, file_ref, unit_no, spa_date, title_no, project_id, block_id, property_type, lawyer_name, status, notes, created_at, mot_received_on, mot_executed_on, title_released_on, title_registered_on";

function visibleFile(file: Pick<FileWithPurchasers, "unit_no" | "project_id" | "file_ref">) {
  return !!(file.unit_no || file.project_id || !demoSampleReferences.includes(file.file_ref ?? ""));
}

async function getFilePurchasers({ supabase, purchasers }: Awaited<ReturnType<typeof getWorkspace>>, fileIds: string[]) {
  const { data, error } = await supabase.from(purchasers)
    .select("id, file_id, name, signing_status, signing_date, follow_up_needed, follow_up_notes, created_at")
    .in("file_id", fileIds)
    .order("created_at", { ascending: true });
  if (error) throw new Error("Could not load purchaser details. Please refresh and try again.");
  return data;
}

export async function getFiles(): Promise<FileWithPurchasers[]> {
  const workspace = await getWorkspace();
  const { supabase } = workspace;
  const { data, error } = await supabase
    .from(workspace.files)
    .select(fileColumns)
    .order("created_at", { ascending: false });

  if (error) throw new Error("Could not load files. Please refresh and try again.");
  const files = (data ?? []).filter(visibleFile);
  if (!files.length) return [];

  const purchasers = await getFilePurchasers(workspace, files.map((file) => file.id));

  return files.map((file) => ({
    ...file,
    purchasers: purchasers.filter((purchaser) => purchaser.file_id === file.id),
  })) as FileWithPurchasers[];
}

export async function getFile(id: string): Promise<FileWithPurchasers | null> {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) return null;
  const workspace = await getWorkspace();
  const { data, error } = await workspace.supabase.from(workspace.files).select(fileColumns).eq("id", id).maybeSingle();
  if (error) throw new Error("Could not load this file. Please refresh and try again.");
  if (!data || !visibleFile(data)) return null;
  return { ...data, purchasers: await getFilePurchasers(workspace, [id]) } as FileWithPurchasers;
}
