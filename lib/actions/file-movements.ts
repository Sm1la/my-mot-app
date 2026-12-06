"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getActionWorkspace } from "@/lib/data/workspace";
import { getProjectDirectory } from "@/lib/data/projects";
import { isCalendarDate } from "@/lib/dates";
import { canAddMovementUnit, movementToday } from "@/lib/file-movements";
import { getProjectBlocks, getPropertyTypes } from "@/lib/project-blocks";
import type { ActionState } from "@/lib/types";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function createMovementUnitAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const unit = String(formData.get("unit_no") ?? "").trim();
  const company = String(formData.get("company_id") ?? "");
  const [projectId, blockId, propertyType] = String(formData.get("project_location") ?? "").split(":");
  if (!unit || unit.length > 80) return { error: "Enter a unit number of 1 to 80 characters." };
  if (!uuid.test(projectId)) return { error: "Choose a project or block for the selected company." };

  const [{ supabase }, directory] = await Promise.all([getActionWorkspace(formData, "movements"), getProjectDirectory("movements")]);
  const project = directory.projects.find((item) => item.id === projectId && item.company_id === company);
  if (!project || !canAddMovementUnit(project)) return { error: "Choose a participating project." };
  const block = getProjectBlocks(project).find((item) => item.id === blockId);
  const property = getPropertyTypes(block?.id).find((item) => item.id === propertyType);
  if ((blockId && !block) || (propertyType && !property)) return { error: "Choose a valid block or property type." };

  const files = supabase.from("demo_physical_files");
  const duplicates = files.select("id").eq("project_id", projectId).ilike("unit_no", unit.replace(/[\\%_]/g, "\\$&")).limit(1);
  const existing = await (block ? duplicates.eq("block_id", block.id) : duplicates.is("block_id", null));
  if (existing.error) return { error: "Could not check for duplicate physical files. Please try again." };
  if (existing.data.length) {
    const warningKey = createHash("sha256").update(JSON.stringify([unit, projectId, blockId, propertyType])).digest("hex");
    if (formData.get("confirm_warnings") !== warningKey) {
      return { warnings: ["This physical unit number already exists in this project or block."], warningKey };
    }
  }

  const { data, error } = await supabase.from("demo_physical_files")
    .insert({ unit_no: unit, project_id: projectId, block_id: block?.id ?? null, property_type: property?.id ?? null })
    .select("id").single();
  if (error || !data) return { error: "Could not save the physical file. Please try again." };

  revalidatePath("/file-movements");
  redirect(`/file-movements/${data.id}`);
}

export async function recordFileMovement(_: ActionState, formData: FormData): Promise<ActionState> {
  const value = (key: string) => {
    const input = formData.get(key);
    return typeof input === "string" ? input.trim() : "";
  };
  const fileId = value("file_id");
  const movementId = value("movement_id");
  const direction = value("direction");
  const date = value("movement_date");
  const note = value("note");
  if (!uuid.test(fileId) || (movementId && !uuid.test(movementId)) || !["in", "out"].includes(direction)) {
    return { error: "Choose a valid file and movement." };
  }
  if (!isCalendarDate(date) || date > movementToday()) return { error: "Enter a movement date on or before today." };
  if (note.length > 500) return { error: "Keep remarks or return notes to 500 characters or fewer." };

  let recordedIn: { id: string; company_id: string } | null = null;
  try {
    const { supabase } = await getActionWorkspace(formData, "movements");
    const intake = { in_on: date, return_note: note || null };
    const table = supabase.from("demo_file_movements");
    const result = direction === "out"
      ? await table.insert({ file_id: fileId, out_on: date, purpose: note || null })
      : movementId
        ? await table.update(intake).eq("id", movementId).eq("file_id", fileId).is("in_on", null).select("id, company_id").maybeSingle()
        : await table.insert({ file_id: fileId, ...intake }).select("id, company_id").single();
    if (result.error) {
      if (result.error.code === "23505") return { error: "This file is already out. Refresh to see its current status." };
      if (result.error.code === "23514" && movementId) return { error: "The date in cannot be earlier than the date out." };
      if (result.error.code === "P0001") return { error: result.error.message };
      return { error: "Could not save the movement. Please try again." };
    }
    if (direction === "in") {
      if (!result.data) return { error: "This checkout is no longer open. Refresh to see its current status." };
      recordedIn = result.data;
    }
  } catch {
    return { error: "Could not save the movement. Please refresh and try again." };
  }

  revalidatePath(`/file-movements/${fileId}`);
  revalidatePath("/file-movements");
  if (recordedIn) {
    const params = new URLSearchParams({ view: "units", company: recordedIn.company_id, recorded: recordedIn.id });
    redirect(`/file-movements?${params}`);
  }
  return { success: true };
}
