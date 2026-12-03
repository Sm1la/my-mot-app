"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getActionWorkspace } from "@/lib/data/workspace";
import { getProjectDirectory } from "@/lib/data/projects";
import { canAddMovementUnit, movementCompanies } from "@/lib/file-movements";
import { isCalendarDate } from "@/lib/dates";
import { motMilestones, type MotMilestoneDates } from "@/lib/milestones";
import { readPurchaserNames } from "@/lib/purchaser-names";
import { dateOrderWarnings } from "@/lib/file-entry";
import type { ActionState } from "@/lib/types";

function readProjectLocation(formData: FormData) {
  const value = formData.get("project_location") ?? formData.get("project_id");
  if (typeof value !== "string") return {};
  const [projectId, blockId, propertyType] = value.split(":", 3);
  return { project_id: projectId || null, block_id: blockId || null, property_type: propertyType || null };
}

function warningState(formData: FormData, warnings: string[], details: unknown): ActionState | null {
  if (!warnings.length) return null;
  const warningKey = createHash("sha256").update(JSON.stringify([warnings, details])).digest("hex");
  return formData.get("confirm_warnings") === warningKey ? null : { warnings, warningKey };
}

async function duplicateUnitWarning(
  { supabase, files }: Awaited<ReturnType<typeof getActionWorkspace>>,
  unit: string,
  location: ReturnType<typeof readProjectLocation>,
  excludeId?: string,
) {
  const { project_id, block_id } = location;
  let query = supabase.from(files).select("id").ilike("unit_no", unit.replace(/[\\%_]/g, "\\$&")).limit(1);
  query = project_id ? query.eq("project_id", project_id) : query.is("project_id", null);
  query = block_id ? query.eq("block_id", block_id) : query.is("block_id", null);
  if (excludeId) query = query.neq("id", excludeId);
  const { data, error } = await query;
  if (error) return { error: "We couldn’t check for duplicate units. Please try again." };
  return { duplicate: data.length > 0 };
}

function readRegisterDetails(formData: FormData) {
  const fields = [
    { key: "title_no", label: "title number", maxLength: 120 },
    { key: "spa_date", label: "SPA date" },
    { key: "mot_received_on", label: "MOT received date" },
    { key: "title_released_on", label: "date released title" },
  ] as const;
  const values: Partial<Record<(typeof fields)[number]["key"], string | null>> = {};
  for (const field of fields) {
    const entry = formData.get(field.key);
    if (typeof entry !== "string") continue;
    const value = entry.trim();
    if ("maxLength" in field && value.length > field.maxLength) {
      return { error: `Enter a ${field.label} of ${field.maxLength} characters or fewer.` };
    }
    if (!("maxLength" in field) && value && !isCalendarDate(value)) {
      return { error: `Enter a valid ${field.label}.` };
    }
    values[field.key] = value || null;
  }
  return { values };
}

export async function createFileAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const unit_no = String(formData.get("unit_no") ?? "").trim();
  const lawyer_name = String(formData.get("lawyer_name") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  if (!unit_no || unit_no.length > 80) return { error: "Enter a unit number of 1 to 80 characters." };
  if (lawyer_name.length > 180) return { error: "Enter a lawyer name of 180 characters or fewer." };
  const register = readRegisterDetails(formData);
  if (register.error) return { error: register.error };

  const { names, error: validationError } = readPurchaserNames(formData);
  if (validationError) return { error: validationError };

  const workspace = await getActionWorkspace(formData);
  const location = readProjectLocation(formData);
  const movementEntry = formData.get("from") === "movements";
  if (movementEntry) {
    const company = String(formData.get("company_id") ?? "");
    if (!movementCompanies.has(company)) return { error: "Choose a participating company." };
    const directory = await getProjectDirectory();
    const project = directory.projects.find((item) => item.id === location.project_id && item.company_id === company);
    if (!project) {
      return { error: "Choose a project or block for the selected company." };
    }
    if (!canAddMovementUnit(project)) return { error: "Choose Low Cost Flat & Shop for Selayang Mulia." };
  }
  const duplicate = await duplicateUnitWarning(workspace, unit_no, location);
  if (duplicate.error) return { error: duplicate.error };
  const warnings = dateOrderWarnings(register.values ?? {});
  if (duplicate.duplicate) warnings.unshift("This unit number already exists in the same project or block.");
  const confirmation = warningState(formData, warnings, { unit_no, location, dates: register.values });
  if (confirmation) return confirmation;

  const { supabase } = workspace;
  const { data: fileId, error } = await supabase.rpc("create_file_with_purchasers", {
    file_details: { unit_no, ...location, ...register.values, lawyer_name: lawyer_name || null, notes: notes || null },
    purchaser_names: names,
  });

  if (error?.code === "23503") return { error: "Choose a project from this workspace." };
  if (error?.code === "23514" && error.message.includes("chosen block")) return { error: "Choose a block that belongs to the selected project." };
  if (error?.code === "23514" && error.message.includes("property_type")) return { error: "Choose Flat or Shop under one of the low-cost blocks." };
  if (error || !fileId) return { error: "We couldn’t save this file. Check your connection and try again." };
  revalidatePath("/");
  revalidatePath("/file-movements");
  redirect(`/files/${fileId}${movementEntry ? "#file-movements" : ""}`);
}

export async function updateFileAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const id = String(formData.get("id") ?? "");
  const unit_no = String(formData.get("unit_no") ?? "").trim();
  const lawyerName = formData.get("lawyer_name");
  const lawyer_name = typeof lawyerName === "string" ? lawyerName.trim() : undefined;
  const notes = String(formData.get("notes") ?? "").trim();

  if (!id) return { error: "This file could not be identified." };
  if (!unit_no || unit_no.length > 80) return { error: "Enter a unit number of 1 to 80 characters." };
  if (lawyer_name && lawyer_name.length > 180) return { error: "Enter a lawyer name of 180 characters or fewer." };
  const register = readRegisterDetails(formData);
  if (register.error) return { error: register.error };

  const workspace = await getActionWorkspace(formData);
  const { supabase, files } = workspace;
  const { data: existing, error: loadError } = await supabase.from(files)
    .select("unit_no, project_id, block_id, spa_date, mot_received_on, mot_executed_on, title_released_on, title_registered_on")
    .eq("id", id).maybeSingle();
  if (loadError || !existing) return { error: "We couldn’t load this file. Reload the page and try again." };
  const location = readProjectLocation(formData);
  const nextLocation = { project_id: existing.project_id, block_id: existing.block_id, ...location };
  const warnings = register.values?.spa_date !== undefined && register.values.spa_date !== existing.spa_date
    ? dateOrderWarnings({ ...existing, ...register.values }) : [];
  if (unit_no !== existing.unit_no || nextLocation.project_id !== existing.project_id || nextLocation.block_id !== existing.block_id) {
    const duplicate = await duplicateUnitWarning(workspace, unit_no, nextLocation, id);
    if (duplicate.error) return { error: duplicate.error };
    if (duplicate.duplicate) warnings.unshift("This unit number already exists in the same project or block.");
  }
  const confirmation = warningState(formData, warnings, { id, unit_no, location, dates: register.values });
  if (confirmation) return confirmation;
  const updates = {
    unit_no,
    notes: notes || null,
    ...location,
    ...register.values,
    ...(lawyer_name === undefined ? {} : { lawyer_name: lawyer_name || null }),
  };
  const { error } = await supabase.from(files).update(updates).eq("id", id);
  if (error?.code === "23503") return { error: "Choose a project from this workspace." };
  if (error?.code === "23514" && error.message.includes("chosen block")) return { error: "Choose a block that belongs to the selected project." };
  if (error?.code === "23514" && error.message.includes("property_type")) return { error: "Choose Flat or Shop under one of the low-cost blocks." };
  if (error) return { error: "We couldn’t update this file. Check your connection and try again." };
  revalidatePath("/");
  revalidatePath(`/files/${id}`);
  return { success: true };
}

export async function updateMilestonesAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "This file could not be identified." };

  const dates: Partial<MotMilestoneDates> = {};
  for (const { key, label } of motMilestones) {
    const value = formData.get(key);
    if (value === null || value === formData.get(`previous_${key}`)) continue;
    if (value === "") {
      dates[key] = null;
      continue;
    }
    if (typeof value !== "string" || !isCalendarDate(value)) {
      return { error: `Enter a valid date for ${label}.` };
    }
    dates[key] = value;
  }
  if (Object.keys(dates).length === 0) return { success: true };

  const { supabase, files } = await getActionWorkspace(formData);
  const { data: existing, error: loadError } = await supabase.from(files)
    .select("spa_date, mot_received_on, mot_executed_on, title_released_on, title_registered_on")
    .eq("id", id).maybeSingle();
  if (loadError || !existing) return { error: "We couldn’t load the milestone dates. Please try again." };
  const next = { ...existing, ...dates };
  const confirmation = warningState(formData, dateOrderWarnings(next), { id, dates: next });
  if (confirmation) return confirmation;
  const { data, error } = await supabase.from(files).update(dates).eq("id", id).select("id").maybeSingle();
  if (error || !data) return { error: "We couldn’t save the milestone dates. Please try again." };

  revalidatePath("/");
  revalidatePath(`/files/${id}`);
  return { success: true };
}

export async function toggleRegistrationAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const id = String(formData.get("id") ?? "");
  const previousDate = formData.get("previous_registration_date");
  if (!id || typeof previousDate !== "string" || (previousDate && !isCalendarDate(previousDate))) {
    return { error: "Reload the page and try again." };
  }

  const { supabase, files } = await getActionWorkspace(formData);
  const nextDate = previousDate ? null : new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kuala_Lumpur" });
  const update = supabase.from(files).update({ title_registered_on: nextDate }).eq("id", id);
  const guardedUpdate = previousDate ? update.eq("title_registered_on", previousDate) : update.is("title_registered_on", null);
  const { data, error } = await guardedUpdate.select("id").maybeSingle();
  if (error) return { error: "Could not save registration. Try again." };

  revalidatePath("/");
  revalidatePath(`/files/${id}`);
  return data ? { success: true } : { error: "Registration changed. Check the current date and try again." };
}

export async function toggleFileStatus(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || (status !== "open" && status !== "closed")) return;
  const { supabase, files } = await getActionWorkspace(formData);
  const { error } = await supabase.from(files).update({ status }).eq("id", id);
  if (error) throw new Error("Could not update file status.");
  revalidatePath("/");
  revalidatePath(`/files/${id}`);
}

export async function deleteFileAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const { supabase, files } = await getActionWorkspace(formData);
  const { error } = await supabase.from(files).delete().eq("id", id);
  if (error) throw new Error("File could not be deleted. Please try again.");
  revalidatePath("/");
  redirect("/");
}
