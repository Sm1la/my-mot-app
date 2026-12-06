import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/Sidebar";
import { RegisterImportForm } from "@/components/RegisterImportForm";
import { getProjectDirectory } from "@/lib/data/projects";
import { getWorkspace } from "@/lib/data/workspace";
import { getProjectBlocks, getPropertyTypes, projectQuery } from "@/lib/project-blocks";
import { getRegisterScope } from "@/lib/register-workbook";

export const maxDuration = 60;

export default async function RegisterImportPage({ searchParams }: {
  searchParams: Promise<{ project?: string; block?: string; property?: string }>;
}) {
  const [params, directory, workspace] = await Promise.all([searchParams, getProjectDirectory(), getWorkspace()]);
  const scope = getRegisterScope(directory.projects, params.project, params.block, params.property);
  if (!scope) notFound();
  const query = projectQuery(scope.project.id, scope.block, scope.property);
  const location = [scope.project.name, getProjectBlocks(scope.project).find((item) => item.id === scope.block)?.name,
    getPropertyTypes(scope.block).find((item) => item.id === scope.property)?.name].filter(Boolean).join(" / ");
  return <AppShell mode={workspace.mode} directory={directory} activeCompanyId={scope.project.company_id} activeProjectId={scope.project.id} activeBlockId={scope.block} activePropertyType={scope.property}>
    <div className="page-wrap">
      <Link className="back-link" href={`/${query}#mot-register`}>← Back to MOT register</Link>
      <div className="page-heading">
        <div><h1>Import Excel register</h1><p className="page-subtitle">{location}</p></div>
        <a className="button button-secondary" href={`/files/export${query}&report=template`}>Download template</a>
      </div>
      <RegisterImportForm projectId={scope.project.id} block={scope.block} property={scope.property} />
    </div>
  </AppShell>;
}
