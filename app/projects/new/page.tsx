import Link from "next/link";
import { ProjectForm } from "@/components/ProjectForm";
import { AppShell } from "@/components/Sidebar";
import { getProjectDirectory } from "@/lib/data/projects";
import { getWorkspace } from "@/lib/data/workspace";
import { movementCompanies } from "@/lib/file-movements";

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ company?: string; from?: string }> }) {
  const [params, workspace, directory] = await Promise.all([searchParams, getWorkspace(), getProjectDirectory()]);
  const movementEntry = params.from === "movements";
  const companies = movementEntry ? directory.companies.filter((item) => movementCompanies.has(item.id)) : directory.companies;
  const company = companies.find((item) => item.id === params.company);
  const backHref = movementEntry
    ? `/files/new?${new URLSearchParams({ from: "movements", ...(company && { company: company.id }) })}`
    : company ? `/?company=${company.id}` : "/";
  return (
    <AppShell mode={workspace.mode} directory={directory} activeCompanyId={company?.id}>
      <div className="page-wrap narrow-page">
        <Link href={backHref} className="back-link">← Back to {movementEntry ? "add unit" : company ? "company" : "files"}</Link>
        <div className="page-heading page-heading-simple"><h1>Add a project</h1></div>
        <ProjectForm companies={companies} companyId={company?.id} movementEntry={movementEntry} />
      </div>
    </AppShell>
  );
}
