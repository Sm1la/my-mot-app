import { isCalendarDate } from "@/lib/dates";
import { getProjectBlocks, getPropertyTypes } from "@/lib/project-blocks";
import { countSignedPurchasers, isMotSigned } from "@/lib/signing";
import type { FileWithPurchasers, Project, ProjectDirectory } from "@/lib/types";

export const signingLists = [
  { id: "not-signed", label: "Not signed", purchaserColumn: "Purchasers still to sign" },
  { id: "signed", label: "Signed", purchaserColumn: "Purchasers" },
] as const;

export const signingDateFields = [
  { id: "mot_received_on", label: "MOT Received Date" },
  { id: "title_released_on", label: "Date Released Title" },
] as const;

export function readSigningReportFilters(params: Record<string, unknown>, directory: ProjectDirectory) {
  const value = (key: string) => typeof params[key] === "string" ? params[key] : "";
  const companyId = value("company");
  const projectId = value("project");
  const company = directory.companies.find((item) => item.id === companyId);
  const project = directory.projects.find((item) => item.id === projectId);
  const dateField = signingDateFields.find((item) => item.id === value("date")) ?? signingDateFields[0];
  const from = value("from");
  const to = value("to");

  let error: string | undefined;
  if ((companyId && !company) || (projectId && !project) || (company && project && project.company_id !== company.id)) {
    error = "Choose a project that belongs to the selected company.";
  } else if ((from && !isCalendarDate(from)) || (to && !isCalendarDate(to))) {
    error = "Enter valid From and To dates.";
  } else if (from && to && from > to) {
    error = "The From date must be on or before the To date.";
  }
  return { company, project, dateField, from, to, error };
}

export type SigningReportFilters = ReturnType<typeof readSigningReportFilters>;

export function signingReportEntries(files: FileWithPurchasers[], projects: Project[], filters: SigningReportFilters) {
  const projectsById = new Map(projects.map((project) => [project.id, project]));
  if (filters.error) return [];
  return files.flatMap((file) => {
    const project = file.project_id ? projectsById.get(file.project_id) : undefined;
    if (filters.company && project?.company_id !== filters.company.id) return [];
    if (filters.project && file.project_id !== filters.project.id) return [];
    const date = file[filters.dateField.id];
    if ((filters.from || filters.to) && (!date || (filters.from && date < filters.from) || (filters.to && date > filters.to))) return [];

    const signed = isMotSigned(file);
    const block = getProjectBlocks(project).find((item) => item.id === file.block_id);
    const kind = getPropertyTypes(block?.id).find((item) => item.id === file.property_type);

    return [{
      id: file.id,
      status: signed ? "signed" as const : "not-signed" as const,
      unit: file.unit_no || file.file_ref || "Unnumbered unit",
      project: [project?.name, block?.name, kind?.name].filter(Boolean).join(" / "),
      purchasers: signed ? file.purchasers : file.purchasers.filter((item) => item.signing_status !== "signed"),
      progress: file.purchasers.length ? `${countSignedPurchasers(file)} / ${file.purchasers.length} signed` : "No purchasers recorded",
      releasedOn: file.title_released_on,
      receivedOn: file.mot_received_on,
    }];
  });
}
