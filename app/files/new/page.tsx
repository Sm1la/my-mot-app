import Link from "next/link";
import { AppShell } from "@/components/Sidebar";
import { FileForm } from "@/components/Forms";
import { notFound } from "next/navigation";
import { getProjectDirectory } from "@/lib/data/projects";
import { getDemoWorkspace, getWorkspace } from "@/lib/data/workspace";
import { getProjectBlocks, getPropertyTypes, projectQuery } from "@/lib/project-blocks";
import { movementCompanies, movementToday } from "@/lib/file-movements";

export default async function NewFilePage({ searchParams }: {
  searchParams: Promise<{ project?: string; block?: string; property?: string; company?: string; from?: string }>;
}) {
  const params = await searchParams;
  const movementEntry = params.from === "movements";
  const [workspace, directory] = await Promise.all([
    movementEntry ? getDemoWorkspace() : getWorkspace(),
    getProjectDirectory(movementEntry ? "movements" : undefined),
  ]);
  const project = directory.projects.find((item) => item.id === params.project);
  const block = getProjectBlocks(project).find((item) => item.id === params.block);
  const propertyType = getPropertyTypes(block?.id).find((item) => item.id === params.property);
  if ((params.project && !project) || (params.block && !block) || (params.property && !propertyType)) notFound();
  if (movementEntry && project && !movementCompanies.has(project.company_id)) notFound();
  const companyId = movementEntry ? project?.company_id ?? directory.companies.find((item) =>
    item.id === params.company && movementCompanies.has(item.id))?.id : undefined;
  const backHref = movementEntry
    ? `/file-movements?${new URLSearchParams({ view: "units", ...(companyId && { company: companyId }) })}`
    : project ? `/${projectQuery(project.id, block?.id, propertyType?.id)}` : "/";
  const locationLabel = project ? [project.name, block?.name, propertyType?.name].filter(Boolean).join(" / ") : undefined;

  return <AppShell mode={workspace.mode} directory={directory} activeCompanyId={movementEntry ? undefined : project?.company_id} activeProjectId={movementEntry ? undefined : project?.id} activeBlockId={block?.id} activePropertyType={propertyType?.id}><div className="page-wrap narrow-page">
    <Link href={backHref} className="back-link">← Back to {movementEntry ? "file movements" : "files"}</Link>
    <div className="page-heading page-heading-simple"><div>
      {!movementEntry && <span className="eyebrow">NEW PROPERTY FILE</span>}
      <h1>{movementEntry ? "Add unit" : "Create a file"}</h1>
      <p className="page-subtitle">{movementEntry ? "Create a physical file record for check-ins and checkouts." : "Start a checklist for this transfer."}</p>
    </div></div>
    <section className="form-card"><FileForm directory={directory} projectId={project?.id} blockId={block?.id} propertyType={propertyType?.id}
      locationLabel={movementEntry ? undefined : locationLabel} movementEntry={movementEntry} companyId={companyId}
      movementDate={movementEntry ? movementToday() : undefined} /></section>
  </div></AppShell>;
}
