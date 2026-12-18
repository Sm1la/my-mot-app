"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getActionWorkspace } from "@/lib/data/workspace";
import { getProjectDirectory } from "@/lib/data/projects";
import { isCalendarDate } from "@/lib/dates";
import { canAddMovementUnit, movementCompanies, movementToday } from "@/lib/file-movements";
import { getProjectBlocks, getPropertyTypes } from "@/lib/project-blocks";
import type { ActionState } from "@/lib/types";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function createMovementUnitAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const unit = String(formData.get("unit_no") ?? "").trim();
  const company = String(formData.get("company_id") ?? "");
  const [projectId, blockId, propertyType] = String(formData.get("project_location") ?? "").split(":");
  const recordIn = formData.get("record_in") === "on";
  const dateIn = recordIn ? String(formData.get("movement_date") ?? "") : null;
  const note = recordIn ? String(formData.get("note") ?? "").trim() : "";
  if (!unit || unit.length > 80) return { error: "Enter a unit number of 1 to 80 characters." };
  if (!uuid.test(projectId)) return { error: "Choose a project or block for the selected company." };
  if (dateIn !== null && (!isCalendarDate(dateIn) || dateIn > movementToday())) {
    return { error: "Enter a date in on or before today." };
  }
  if (note.length > 500) return { error: "Keep the check-in note to 500 characters or fewer." };

  const [{ supabase }, directory] = await Promise.all([getActionWorkspace(formData, "movements"), getProjectDirectory("movements")]);
  const project = directory.projects.find((item) => item.id === projectId && item.company_id === company);
  if (!project || !canAddMovementUnit(project)) return { error: "Choose a participating project." };
  const block = getProjectBlocks(project).find((item) => item.id === blockId);
  const property = getPropertyTypes(block?.id).find((item) => item.id === propertyType);
  if ((blockId && !block) || (propertyType && !property)) return { error: "Choose a valid block or property type." };

  const warningKey = createHash("sha256").update(JSON.stringify([unit, projectId, blockId, propertyType, dateIn, note])).digest("hex");
  const { data, error } = await supabase.rpc("create_movement_unit", {
    p_project_id: projectId,
    p_block_id: block?.id ?? null,
    p_property_type: property?.id ?? null,
    p_unit_no: unit,
    p_in_on: dateIn,
    p_note: note || null,
    p_allow_duplicate: formData.get("confirm_warnings") === warningKey,
  }).single<{ file_id: string; movement_id: string | null }>();
  if (error?.code === "23505") {
    const matches = supabase.from("demo_physical_files").select("id").eq("project_id", projectId)
      .ilike("unit_no", unit.replace(/[\\%_]/g, "\\$&")).order("id");
    const existing = await (block ? matches.eq("block_id", block.id) : matches.is("block_id", null));
    return {
      warnings: ["This physical unit number already exists in this project or block."],
      warningKey,
      existingMovementUnitIds: existing.data?.map(({ id }) => id),
    };
  }
  if (error || !data) return { error: "Could not save the physical file. Please try again." };

  revalidatePath("/file-movements");
  if (data.movement_id) {
    const params = new URLSearchParams({ view: "in", company: project.company_id, recorded: data.movement_id });
    redirect(`/file-movements?${params}`);
  }
  redirect(`/file-movements/${data.file_id}`);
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

  let recorded: { id: string; company_id: string };
  try {
    const { supabase } = await getActionWorkspace(formData, "movements");
    const intake = { in_on: date, return_note: note || null };
    const table = supabase.from("demo_file_movements");
    const result = direction === "out"
      ? await table.insert({ file_id: fileId, out_on: date, purpose: note || null }).select("id, company_id").single()
      : movementId
        ? await table.update(intake).eq("id", movementId).eq("file_id", fileId).is("in_on", null).select("id, company_id").maybeSingle()
        : await table.insert({ file_id: fileId, ...intake }).select("id, company_id").single();
    if (result.error) {
      if (result.error.code === "23505") return { error: "This file is already out. Refresh to see its current status." };
      if (result.error.code === "23514" && movementId) return { error: "The date in cannot be earlier than the date out." };
      if (result.error.code === "P0001") return { error: result.error.message };
      return { error: "Could not save the movement. Please try again." };
    }
    if (!result.data) return { error: "This checkout is no longer open. Refresh to see its current status." };
    recorded = result.data;
  } catch {
    return { error: "Could not save the movement. Please refresh and try again." };
  }

  revalidatePath(`/file-movements/${fileId}`);
  revalidatePath("/file-movements");
  if (formData.get("from_results") === "1") {
    const company = value("result_company");
    const block = value("result_block").slice(0, 20);
    const phase = value("result_phase");
    const search = value("result_search").slice(0, 80);
    const params = new URLSearchParams({ view: "units", recorded: recorded.id });
    if (movementCompanies.has(company)) params.set("company", company);
    if (block) params.set("block", block);
    if (company === "keruan-jaya" && uuid.test(phase)) params.set("phase", phase);
    if (search) params.set("q", search);
    redirect(`/file-movements?${params}`);
  }
  if (direction === "in") {
    const params = new URLSearchParams({ view: "units", company: recorded.company_id, recorded: recorded.id });
    redirect(`/file-movements?${params}`);
  }
  return { success: true };
}

export async function recordBatchIn(_: { error?: string; count?: number }, formData: FormData): Promise<{ error?: string; count?: number }> {
  const selected = formData.getAll("batch_unit").map((value) => String(value).split(":"));
  if (!selected.length || selected.length > 100) return { error: "Select between 1 and 100 units to record in." };
  if (selected.some(([file, movement, extra]) => !uuid.test(file) || (movement && !uuid.test(movement)) || extra !== undefined)
    || new Set(selected.map(([file]) => file)).size !== selected.length) {
    return { error: "The selection changed. Select the units again." };
  }
  const date = String(formData.get("movement_date") ?? "");
  if (!isCalendarDate(date) || date > movementToday()) return { error: "Enter a date in on or before today." };

  try {
    const { supabase } = await getActionWorkspace(formData, "movements");
    const { data, error } = await supabase.rpc("record_movement_batch_in", {
      p_units: selected.map(([file, movement]) => ({ file_id: file, movement_id: movement || null })),
      p_in_on: date,
    });
    if (error?.code === "P0001") return { error: error.message };
    if (error || data !== selected.length) return { error: "Could not record the selected units in. Please try again." };
    for (const [file] of selected) revalidatePath(`/file-movements/${file}`);
    revalidatePath("/file-movements");
    return { count: data as number };
  } catch {
    return { error: "Could not record the selected units in. Please refresh and try again." };
  }
}
