"use server";

import { revalidatePath } from "next/cache";
import { getActionWorkspace } from "@/lib/data/workspace";
import { getFiles } from "@/lib/data/files";
import { getProjectDirectory } from "@/lib/data/projects";
import { getRegisterScope, readRegisterWorkbook } from "@/lib/register-workbook";

export async function importRegisterAction(_state: ImportRegisterState, data: FormData): Promise<ImportRegisterState> {
  const upload = data.get("workbook");
  if (!(upload instanceof File) || upload.size === 0) return { error: "Choose an Excel workbook." };

  const [workspace, directory, files] = await Promise.all([getActionWorkspace(data), getProjectDirectory(), getFiles()]);
  const scope = getRegisterScope(directory.projects, data.get("project"), data.get("block"), data.get("property"));
  if (!scope) return { error: "Open the project register again before importing." };

  let rows: Awaited<ReturnType<typeof readRegisterWorkbook>>;
  try {
    rows = await readRegisterWorkbook(upload, scope, files);
  } catch (error) {
    return { error: error instanceof Error && /^(Choose|The workbook must|The first row|There are no)/.test(error.message)
      ? error.message : "We couldn’t read the workbook. Use the Excel template and try again." };
  }
  if (data.get("step") !== "import" || rows.some((row) => row.errors.length)) return { preview: rows };

  const results: ImportRegisterState["results"] = [];
  const { supabase } = workspace;
  for (let index = 0; index < rows.length; index += 5) {
    const batch = rows.slice(index, index + 5);
    results.push(...await Promise.all(batch.map(async ({ row, file, purchasers }) => {
      const { data: id, error } = await supabase.rpc("create_file_with_purchasers", {
        file_details: file, purchaser_names: purchasers,
      });
      if (error || typeof id !== "string") return { row, unit: file.unit_no, error: "This row could not be saved." };

      const { mot_executed_on, title_registered_on } = file;
      if (mot_executed_on || title_registered_on) {
        const { data: updated, error: datesError } = await supabase.from(workspace.files)
          .update({ mot_executed_on, title_registered_on }).eq("id", id).select("id").maybeSingle();
        if (datesError || !updated) return { row, unit: file.unit_no, id, error: "File saved. Check the execution and registration dates in this file." };
      }
      return { row, unit: file.unit_no, id };
    })));
  }
  revalidatePath("/");
  revalidatePath("/outstanding");
  return { results };
}

type PreviewRow = Awaited<ReturnType<typeof readRegisterWorkbook>>[number];
export type ImportRegisterState = {
  error?: string;
  preview?: PreviewRow[];
  results?: { row: number; unit: string; id?: string; error?: string }[];
};
