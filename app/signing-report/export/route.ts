import ExcelJS from "exceljs";
import type { NextRequest } from "next/server";
import { getFiles } from "@/lib/data/files";
import { getProjectDirectory } from "@/lib/data/projects";
import { readSigningReportFilters, signingLists, signingReportEntries } from "@/lib/signing-report";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const list = signingLists.find((item) => item.id === params.get("list"));
  if (!list) return new Response("Choose Signed or Not signed.", { status: 400 });

  const [directory, files] = await Promise.all([getProjectDirectory(), getFiles()]);
  const filters = readSigningReportFilters(Object.fromEntries(params), directory);
  if (filters.error) return new Response(filters.error, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const entries = signingReportEntries(files, directory.projects, filters)
    .filter((entry) => entry.status === list.id);

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(`${list.label} MOT`, { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = [
    { header: "Unit No.", width: 20 },
    { header: "Project", width: 36 },
    { header: list.purchaserColumn, width: 38 },
    { header: "Signing progress", width: 26 },
    { header: "MOT Received Date", width: 21 },
    { header: "Date Released Title", width: 21 },
  ];
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF175942" } };
  sheet.getColumn(3).alignment = { wrapText: true, vertical: "top" };
  sheet.getColumn(5).numFmt = "dd/mm/yyyy";
  sheet.getColumn(6).numFmt = "dd/mm/yyyy";
  sheet.autoFilter = { from: "A1", to: "F1" };
  const excelDate = (value: string | null) => value ? new Date(`${value}T00:00:00Z`) : null;
  for (const { unit, project: location, purchasers, progress, receivedOn, releasedOn } of entries) {
    const row = sheet.addRow([unit, location, purchasers.map((item) => item.name).join("\n"), progress,
      excelDate(receivedOn), excelDate(releasedOn)]);
    if (purchasers.length > 1) row.height = Math.min(390, 15 * purchasers.length);
  }

  const scopeName = filters.project?.name ?? filters.company?.name ?? "All projects";
  const filename = scopeName.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "MOT-report";
  return new Response(new Uint8Array(await workbook.xlsx.writeBuffer()), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}-MOT-${list.id}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
