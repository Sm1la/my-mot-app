import type { NextRequest } from "next/server";
import { getFiles } from "@/lib/data/files";
import { getProjectDirectory } from "@/lib/data/projects";
import { applyRegisterFilters, readRegisterFilters } from "@/lib/register-filters";
import { getRegisterScope, inRegisterScope, writeRegisterWorkbook } from "@/lib/register-workbook";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const directory = await getProjectDirectory();
  const scope = getRegisterScope(directory.projects, params.get("project"), params.get("block"), params.get("property"));
  if (!scope) return new Response("Project register not found.", { status: 404 });
  const report = params.get("report");
  const month = params.get("month");
  if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return new Response("Choose a valid release month.", { status: 400 });
  const files = report === "template" ? [] : (await getFiles()).filter((file) => inRegisterScope(file, scope)
    && (report !== "releases" || (file.title_released_on && (!month || file.title_released_on.startsWith(month)))));
  const exportedFiles = report === "filtered"
    ? applyRegisterFilters(files, readRegisterFilters(Object.fromEntries(params), true))
    : files;
  const data = await writeRegisterWorkbook(scope, exportedFiles);
  const name = scope.project.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "MOT";
  const suffix = report === "releases" ? `title-releases${month ? `-${month}` : ""}`
    : report === "template" ? "import-template" : report === "filtered" ? "filtered-register" : "register";
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}-${suffix}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
