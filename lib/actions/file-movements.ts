"use server";

import { revalidatePath } from "next/cache";
import { getActionWorkspace } from "@/lib/data/workspace";
import { isCalendarDate } from "@/lib/dates";
import { movementToday } from "@/lib/file-movements";
import type { ActionState } from "@/lib/types";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function recordFileMovement(_: ActionState, formData: FormData): Promise<ActionState> {
  const value = (key: string) => {
    const input = formData.get(key);
    return typeof input === "string" ? input.trim() : "";
  };
  const fileId = value("file_id");
  const movementId = value("movement_id");
  const direction = value("direction");
  const date = value("movement_date");
  const person = value("person");
  const note = value("note");
  const due = value("due_on");
  if (!uuid.test(fileId) || (movementId && !uuid.test(movementId)) || !["in", "out"].includes(direction)) {
    return { error: "Choose a valid file and movement." };
  }
  if (!isCalendarDate(date) || date > movementToday()) return { error: "Enter a movement date on or before today." };
  if (direction === "out" && (!person || person.length > 180)) {
    return { error: "Enter a name or department (up to 180 characters)." };
  }
  if (note.length > 500) return { error: "Keep the purpose or note to 500 characters or fewer." };
  if (direction === "out" && due && (!isCalendarDate(due) || due < date)) {
    return { error: "Expected return must be on or after the date out." };
  }

  try {
    const { supabase } = await getActionWorkspace(formData);
    const intake = { in_on: date, return_note: note || null };
    const table = supabase.from("demo_file_movements");
    const result = direction === "out"
      ? await table.insert({ file_id: fileId, out_on: date, holder: person, purpose: note || null, due_on: due || null })
      : movementId
        ? await table.update(intake).eq("id", movementId).eq("file_id", fileId).is("in_on", null).select("id").maybeSingle()
        : await table.insert({ file_id: fileId, ...intake });
    if (result.error) {
      if (result.error.code === "23505") return { error: "This file is already out. Refresh to see its current status." };
      if (result.error.code === "23514" && movementId) return { error: "The date in cannot be earlier than the date out." };
      if (result.error.code === "P0001") return { error: result.error.message };
      return { error: "Could not save the movement. Please try again." };
    }
    if (direction === "in" && movementId && !result.data) {
      return { error: "This checkout is no longer open. Refresh to see its current status." };
    }
  } catch {
    return { error: "Could not save the movement. Please refresh and try again." };
  }

  revalidatePath(`/files/${fileId}`);
  revalidatePath("/file-movements");
  return { success: true };
}
