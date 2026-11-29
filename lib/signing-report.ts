import { getProjectBlocks, getPropertyTypes } from "@/lib/project-blocks";
import { countSignedPurchasers, isMotSigned } from "@/lib/signing";
import type { FileWithPurchasers, Project } from "@/lib/types";

export const signingLists = [
  { id: "not-signed", label: "Not signed", purchaserColumn: "Purchasers still to sign" },
  { id: "signed", label: "Signed", purchaserColumn: "Purchasers" },
] as const;

export function signingReportEntries(files: FileWithPurchasers[], projects: Project[], projectId?: string) {
  const projectsById = new Map(projects.map((project) => [project.id, project]));
  return files.filter((file) => !projectId || file.project_id === projectId).map((file) => {
    const signed = isMotSigned(file);
    const project = file.project_id ? projectsById.get(file.project_id) : undefined;
    const block = getProjectBlocks(project).find((item) => item.id === file.block_id);
    const kind = getPropertyTypes(block?.id).find((item) => item.id === file.property_type);

    return {
      id: file.id,
      status: signed ? "signed" as const : "not-signed" as const,
      unit: file.unit_no || file.file_ref || "Unnumbered unit",
      project: [project?.name, block?.name, kind?.name].filter(Boolean).join(" / "),
      purchasers: (signed ? file.purchasers : file.purchasers.filter((item) => item.signing_status !== "signed")),
      progress: file.purchasers.length ? `${countSignedPurchasers(file)} / ${file.purchasers.length} signed` : "No purchasers recorded",
      releasedOn: file.title_released_on,
    };
  });
}
