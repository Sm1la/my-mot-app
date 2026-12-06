import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/Sidebar";
import { FileCard, FileListControls } from "@/components/FileList";
import { ProjectRegister } from "@/components/ProjectRegister";
import { ProjectFileSummaries, RegistrationSummary } from "@/components/RegistrationSummary";
import { TitleReleaseSummary } from "@/components/TitleReleaseSummary";
import { getFiles } from "@/lib/data/files";
import { getProjectDirectory } from "@/lib/data/projects";
import { getWorkspace } from "@/lib/data/workspace";
import { signInToTowerB } from "@/lib/actions/private-tower-b";
import { formatMonth } from "@/lib/dates";
import { getProjectBlocks, getPropertyTypes, projectQuery } from "@/lib/project-blocks";
import { applyRegisterFilters, readRegisterFilters } from "@/lib/register-filters";
import type { FileWithPurchasers, ProjectDirectory } from "@/lib/types";

type SearchParams = Promise<{ status?: string; followup?: string; registration?: string; sort?: string; company?: string; project?: string; block?: string; property?: string; release?: string; q?: string; error?: string }>;

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  let allFiles: FileWithPurchasers[];
  let directory: ProjectDirectory;
  let mode: Awaited<ReturnType<typeof getWorkspace>>["mode"];
  try {
    const [files, projects, workspace] = await Promise.all([getFiles(), getProjectDirectory(), getWorkspace()]);
    allFiles = files;
    directory = projects;
    mode = workspace.mode;
  } catch (error) {
    return <AppShell mode="demo"><div className="page-wrap"><div className="page-heading"><div><h1>Property files</h1></div><Link href="/files/new" className="button button-primary">+ New file</Link></div><div className="error-panel"><strong>We couldn’t load your files.</strong><p>{error instanceof Error ? error.message : "Please try again."}</p><Link className="button button-secondary" href="/">Try again</Link></div></div></AppShell>;
  }

  const towerBShortcut = !params.project && params.company === "selangor-properties" && params.block === "tower-b";
  const project = directory.projects.find((item) => towerBShortcut
    ? item.company_id === params.company && getProjectBlocks(item).some((block) => block.id === "tower-b")
    : item.id === params.project);
  const filters = readRegisterFilters(params, Boolean(project));
  const { status, followUp, registration, sort, search, releaseMonth } = filters;
  const company = directory.companies.find((item) => item.id === (project?.company_id ?? params.company));
  const blocks = getProjectBlocks(project);
  const block = blocks.find((item) => item.id === params.block);
  const propertyTypes = getPropertyTypes(block?.id);
  const propertyType = propertyTypes.find((item) => item.id === params.property);
  if ((params.project && !project) || (params.company && !company) || (params.block && !block) || (params.property && !propertyType)) notFound();

  const projectsById = new Map(directory.projects.map((item) => [item.id, item]));
  const files = allFiles.filter((file) => {
    if (project) return file.project_id === project.id && (!block || file.block_id === block.id) && (!propertyType || file.property_type === propertyType.id);
    if (company) return !!file.project_id && projectsById.get(file.project_id)?.company_id === company.id;
    return true;
  });
  const heading = propertyType?.name ?? block?.name ?? project?.name ?? company?.name ?? "Property files";
  const parent = block && project
    ? { name: propertyType ? block.name : project.name, href: `/${projectQuery(project.id, propertyType ? block.id : undefined)}` }
    : project && company ? { name: company.name, href: `/?company=${company.id}` } : null;
  const companyProjects = company && !project ? directory.projects.filter((item) => item.company_id === company.id) : [];
  const newFileHref = project ? `/files/new${projectQuery(project.id, block?.id, propertyType?.id)}` : "/files/new";
  const projectRegisterQuery = project ? projectQuery(project.id, block?.id, propertyType?.id) : null;
  const isCompanyOverview = !!company && !project;
  const registerView = new URLSearchParams(projectRegisterQuery ?? "");
  if (status !== "all") registerView.set("status", status);
  if (followUp !== "all") registerView.set("followup", followUp);
  if (registration !== "all") registerView.set("registration", registration);
  if (sort !== "recent") registerView.set("sort", sort);
  if (search) registerView.set("q", search);
  const scopeHref = project ? `/?${registerView}` : "/";
  if (releaseMonth) registerView.set("release", releaseMonth);

  const hasCustomView = Boolean(search || releaseMonth || status !== "all" || followUp !== "all"
    || registration !== "all" || sort !== "recent");
  const filtered = applyRegisterFilters(files, filters);
  return <AppShell mode={mode} directory={directory} activeCompanyId={company?.id} activeProjectId={project?.id} activeBlockId={block?.id} activePropertyType={propertyType?.id}><div className="page-wrap dashboard-page">
    <div className={`page-heading workspace-heading${company || project ? " workspace-heading-compact" : ""}`}>
      <div className="workspace-heading-content">
        {parent ? <Link className="back-link" href={parent.href}>← {parent.name}</Link> : null}
        <h1>{heading}</h1>
        {!company && <p className="page-subtitle">Track Form 14A (MOT) from receipt to title registration.</p>}
        {!company && !project && <Link href={newFileHref} className="button button-primary"><span className="plus-sign" aria-hidden="true">+</span> New file</Link>}
      </div>
      <div className="workspace-plan" aria-hidden="true"><span /><span /><span /><span /></div>
    </div>
    {block?.id === "tower-b" && mode === "demo" && <details className="form-card" open={params.error === "sign-in"}>
      <summary>Staff sign-in</summary>
      <form className="form-stack" action={signInToTowerB}>
        <label className="field"><span>Email</span><input name="email" type="email" autoComplete="username" required /></label>
        <label className="field"><span>Password</span><input name="password" type="password" autoComplete="current-password" required /></label>
        {params.error === "sign-in" && <p className="form-error" role="alert">Sign-in failed. Check your email and password.</p>}
        <div><button className="button button-primary" type="submit">Sign in</button></div>
      </form>
    </details>}
    {params.error === "sign-out" && <p className="form-error" role="alert">Sign-out failed. Please try again.</p>}
    {isCompanyOverview && (
      <section className="company-projects" aria-labelledby="company-projects-heading">
        <div className="projects-heading">
          <h2 id="company-projects-heading">Projects</h2>
          <Link href={`/projects/new?company=${company.id}`} className="button button-primary"><span className="plus-sign" aria-hidden="true">+</span> Add project</Link>
        </div>
        {companyProjects.length ? (
          <ProjectFileSummaries projects={companyProjects} files={files} />
        ) : <p>No projects yet. Add a project to organize this company’s files.</p>}
      </section>
    )}
    {!company && !project && (
      <section className="company-projects" aria-labelledby="project-file-totals-heading">
        <h2 id="project-file-totals-heading">File totals by project</h2>
        <ProjectFileSummaries projects={directory.projects} files={files} companies={directory.companies} />
      </section>
    )}
    {project && !block && blocks.length > 0 && (
      <section className="company-projects" aria-labelledby="project-blocks-heading">
        <h2 id="project-blocks-heading">Blocks</h2>
        <ul>{blocks.map((item) => <li key={item.id}><Link href={`/${projectQuery(project.id, item.id)}`}>{item.name}</Link></li>)}</ul>
      </section>
    )}
    {project && block && !propertyType && propertyTypes.length > 0 && (
      <section className="company-projects" aria-labelledby="property-types-heading">
        <h2 id="property-types-heading">Property types</h2>
        <ul>{propertyTypes.map((item) => <li key={item.id}><Link href={`/${projectQuery(project.id, block.id, item.id)}`}>{item.name}</Link></li>)}</ul>
      </section>
    )}
    {project && <div className="project-overview">
      <RegistrationSummary files={files} registerHref={`/${projectRegisterQuery}`} />
      <TitleReleaseSummary files={files} scopeHref={scopeHref} selectedMonth={releaseMonth} exportHref={`/files/export${projectRegisterQuery}&report=releases${releaseMonth ? `&month=${releaseMonth}` : ""}`} />
    </div>}
    <div className={project ? "section-heading register-heading" : "section-heading"} id={project ? "mot-register" : undefined}>
      <div>
        <h2>{project ? "MOT register" : company ? "Property files" : "All files"} <span className="result-count">{filtered.length}</span></h2>
        {!project && <p>Review MOT milestones and purchaser signatures.</p>}
        {releaseMonth && <p>Released in <time dateTime={releaseMonth}>{formatMonth(releaseMonth)}</time> · <Link className="project-detail-link" href={`${scopeHref}#mot-register`}>Show all months</Link></p>}
      </div>
      {project && <div className="register-actions">
        <Link href={`/files/import${projectRegisterQuery}`} className="button button-secondary">Import Excel</Link>
        <a href={`/files/export${projectRegisterQuery}`} className="button button-secondary">Export full register</a>
        {hasCustomView && <a href={`/files/export?${registerView}&report=filtered`} className="button button-secondary">Export filtered results</a>}
        <Link href={newFileHref} className="button button-primary"><span className="plus-sign" aria-hidden="true">+</span> New file</Link>
      </div>}
      <FileListControls key={JSON.stringify([status, followUp, registration, sort, search])} status={status} followUp={followUp} registration={registration} sort={sort} search={search} companyId={project ? undefined : company?.id} projectId={project?.id} blockId={block?.id} propertyType={propertyType?.id} releaseMonth={releaseMonth} />
    </div>
    {project ? <ProjectRegister files={filtered} hasFiles={files.length > 0} registerQuery={registerView.toString()} /> : filtered.length ? <div className="file-grid">{filtered.map((file) => {
      const fileProject = file.project_id ? projectsById.get(file.project_id) : undefined;
      const fileBlock = getProjectBlocks(fileProject).find((item) => item.id === file.block_id);
      const filePropertyType = getPropertyTypes(fileBlock?.id).find((item) => item.id === file.property_type);
      return <FileCard key={file.id} file={file} projectName={[fileProject?.name, fileBlock?.name, filePropertyType?.name].filter(Boolean).join(" / ")} />;
    })}</div> : <div className="empty-state"><div className="empty-icon">▦</div><h2>{files.length === 0 ? "No files yet" : "No files match these filters"}</h2><p>{files.length ? "Try changing a filter." : isCompanyOverview ? "Files appear here after they’re assigned to a project." : "Create a property file to start tracking it."}</p>{!company && <Link href={newFileHref} className="button button-primary">+ Create a file</Link>}</div>}
  </div></AppShell>;
}
