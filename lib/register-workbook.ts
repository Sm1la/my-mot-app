import ExcelJS from "exceljs";
import JSZip from "jszip";
import { isCalendarDate } from "@/lib/dates";
import { dateOrderWarnings, unitKey } from "@/lib/file-entry";
import { getProjectBlocks, getPropertyTypes, type BlockId, type PropertyType } from "@/lib/project-blocks";
import type { FileWithPurchasers, Project } from "@/lib/types";

export type RegisterScope = { project: Project; block?: BlockId; property?: PropertyType };

export function getRegisterScope(projects: Project[], projectId: unknown, blockId: unknown, property: unknown): RegisterScope | null {
  const project = projects.find((item) => item.id === projectId);
  if (!project) return null;
  const block = getProjectBlocks(project).find((item) => item.id === blockId)?.id;
  const kind = getPropertyTypes(block).find((item) => item.id === property)?.id;
  return (blockId && !block) || (property && !kind) ? null : { project, block, property: kind };
}

export function inRegisterScope(file: FileWithPurchasers, scope: RegisterScope) {
  return file.project_id === scope.project.id && (!scope.block || file.block_id === scope.block)
    && (!scope.property || file.property_type === scope.property);
}

const dateColumns = {
  spa_date: ["SPA Date"],
  mot_received_on: ["MOT Received Date", "MOT received"],
  mot_executed_on: ["MOT Executed Date", "MOT executed"],
  title_released_on: ["Date Released Title", "Title release date"],
  title_registered_on: ["Date Registered", "Title registered date", "Registration date"],
} as const;

type DateKey = keyof typeof dateColumns;
type ImportRow = {
  row: number;
  file: Record<DateKey, string | null> & {
    unit_no: string; title_no: string | null; lawyer_name: string | null; notes: string | null;
    project_id: string; block_id: BlockId | null; property_type: PropertyType | null;
  };
  purchasers: string[];
  errors: string[];
  warnings: string[];
};

const headers = ["Unit No.", "Purchaser Name", "SPA Date", "Title No.", "MOT Lawyer", "MOT Received Date",
  "MOT Executed Date", "Date Released Title", "Date Registered", "Remarks", "Block", "Property Type"];
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const keyForUnit = (unit: string, block: BlockId | null) => `${block ?? ""}:${unitKey(unit)}`;

function readWorkbookDate(cell: ExcelJS.Cell | undefined) {
  if (!cell || cell.value == null || !cell.text.trim()) return null;
  const value = cell.value;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = cell.text.trim();
  const parts = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text);
  return parts ? `${parts[3]}-${parts[2].padStart(2, "0")}-${parts[1].padStart(2, "0")}` : text;
}

async function normalizeWorkbookXML(bytes: ArrayBuffer) {
  const archive = await JSZip.loadAsync(bytes);
  let changed = false;
  for (const entry of Object.values(archive.files)) {
    if (!/^xl\/(?:workbook\.xml|styles\.xml|sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(entry.name)) continue;
    const contents = await entry.async("string");
    const prefix = /<([A-Za-z_][\w.-]*):(?:workbook|worksheet|sst|styleSheet)\b/.exec(contents)?.[1];
    if (!prefix) continue;
    const tagPrefix = new RegExp(`<(/?)${prefix.replace(/\./g, "\\.")}:`, "g");
    archive.file(entry.name, contents.replace(tagPrefix, "<$1").replace(`xmlns:${prefix}=`, "xmlns="));
    changed = true;
  }
  return changed ? archive.generateAsync({ type: "arraybuffer", compression: "DEFLATE" }) : bytes;
}

export async function readRegisterWorkbook(upload: File, scope: RegisterScope, existing: FileWithPurchasers[]) {
  if (upload.size > 750_000 || !upload.name.toLowerCase().endsWith(".xlsx")) {
    throw new Error("Choose an .xlsx workbook smaller than 750 KB.");
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await normalizeWorkbookXML(await upload.arrayBuffer()));
  const sheet = workbook.getWorksheet("MOT Register") ?? workbook.worksheets[0];
  if (!sheet || sheet.rowCount > 101) throw new Error("The workbook must have a sheet with at most 100 data rows.");

  const heading = sheet.getRow(1);
  const columns = new Map<string, number>();
  heading.eachCell((cell, index) => columns.set(normalize(cell.text), index));
  const indexOf = (...labels: string[]) => labels.map(normalize).map((label) => columns.get(label)).find(Boolean);
  if (!indexOf("Unit No.", "Unit Number")) throw new Error("The first row must include a Unit No. heading.");
  const purchaserColumns = [...columns].filter(([key]) => /^(?:purchasers?|purchaser(?:name)?[0-9]*(?:name)?|purchasernames)$/.test(key)).map(([, index]) => index);
  const existingUnits = new Set(existing.filter((file) => file.project_id === scope.project.id && file.unit_no)
    .map((file) => keyForUnit(file.unit_no!, file.block_id)));
  const seen = new Set<string>();
  const rows: ImportRow[] = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const getCell = (...labels: string[]) => {
      const index = indexOf(...labels);
      return index ? row.getCell(index) : undefined;
    };
    const read = (...labels: string[]) => getCell(...labels)?.text.trim() ?? "";
    const unit = read("Unit No.", "Unit Number");
    if (["unitno", "unitnumber"].includes(normalize(unit)) && normalize(read("SPA Date")) === "spadate") return;

    const errors: string[] = [];
    if (!unit || unit.length > 80) errors.push("Enter a unit number of 1 to 80 characters.");
    const rawBlock = read("Block");
    const block = rawBlock ? getProjectBlocks(scope.project).find((item) => [item.name, item.id].some((value) => normalize(value) === normalize(rawBlock)))?.id
      : scope.block;
    if ((rawBlock && !block) || (scope.block && block !== scope.block)) errors.push("Choose a block in the current register.");
    const rawKind = read("Property Type");
    const property = rawKind ? getPropertyTypes(block).find((item) => normalize(item.name) === normalize(rawKind))?.id : scope.property;
    if ((rawKind && !property) || (scope.property && property !== scope.property)) errors.push("Choose the current property type.");
    const unitKeyInScope = keyForUnit(unit, block ?? null);
    if (unit && (existingUnits.has(unitKeyInScope) || seen.has(unitKeyInScope))) errors.push("This unit already exists in the project or block, or appears twice in the workbook.");
    seen.add(unitKeyInScope);
    const dates = Object.fromEntries(Object.entries(dateColumns).map(([key, labels]) => {
      const date = readWorkbookDate(getCell(...labels));
      if (date && !isCalendarDate(date)) errors.push(`Enter a valid ${labels[0]}.`);
      return [key, date || null];
    })) as Record<DateKey, string | null>;
    const purchasers = purchaserColumns.flatMap((index) => row.getCell(index).text.split(/[;\r\n]+/).map((name) => name.trim()).filter(Boolean));
    if (purchasers.some((name) => name.length > 180) || new Set(purchasers).size !== purchasers.length) errors.push("Each purchaser name must be unique and no longer than 180 characters.");
    const titleNo = read("Title No.", "Title Number");
    const lawyer = read("MOT Lawyer", "Lawyer");
    const notes = read("Remarks", "Notes");
    if (titleNo.length > 120 || lawyer.length > 180 || notes.length > 2000) errors.push("Title, lawyer or remarks exceed the permitted length.");
    rows.push({
      row: rowNumber,
      file: { unit_no: unit, project_id: scope.project.id, block_id: block ?? null, property_type: property ?? null,
        title_no: titleNo || null, lawyer_name: lawyer || null, notes: notes || null, ...dates },
      purchasers,
      errors,
      warnings: errors.length ? [] : dateOrderWarnings(dates),
    });
  });
  if (!rows.length) throw new Error("There are no data rows to import.");
  return rows;
}

export async function writeRegisterWorkbook(scope: RegisterScope, files: FileWithPurchasers[]) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("MOT Register", { views: [{ state: "frozen", ySplit: 1 }] });
  const widths = [19, 38, 16, 24, 29, 19, 19, 20, 17, 38, 25, 15];
  sheet.columns = headers.map((header, index) => ({ header, width: widths[index] }));
  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF175942" } };
  const date = (value: string | null) => value ? new Date(`${value}T00:00:00Z`) : null;
  for (const file of files) {
    const block = getProjectBlocks(scope.project).find((item) => item.id === file.block_id);
    const property = getPropertyTypes(block?.id).find((item) => item.id === file.property_type);
    sheet.addRow([file.unit_no || file.file_ref, file.purchasers.map((item) => item.name).join("\n"),
      date(file.spa_date), file.title_no, file.lawyer_name, date(file.mot_received_on), date(file.mot_executed_on),
      date(file.title_released_on), date(file.title_registered_on), file.notes, block?.name, property?.name]);
  }
  [3, 6, 7, 8, 9].forEach((column) => { sheet.getColumn(column).numFmt = "dd/mm/yyyy"; });
  sheet.getColumn(2).alignment = { wrapText: true, vertical: "top" };
  sheet.autoFilter = { from: "A1", to: "L1" };
  return workbook.xlsx.writeBuffer();
}
