import Link from "next/link";
import { AppShell } from "@/components/Sidebar";
import { FileMovementHistory, MovementBadge } from "@/components/FileMovementHistory";
import { getFileMovements, getMovementUnits } from "@/lib/data/file-movements";
import { getProjectDirectory } from "@/lib/data/projects";
import { movementCompanies, movementStatus, movementToday, type FileMovement } from "@/lib/file-movements";
import { getProjectBlocks, getPropertyTypes } from "@/lib/project-blocks";

const views = [
  { id: "out", label: "Currently out" },
  { id: "overdue", label: "Overdue" },
  { id: "history", label: "Movement history" },
  { id: "units", label: "All units" },
] as const;

export default async function FileMovementsPage({ searchParams }: {
  searchParams: Promise<{ company?: string; q?: string; view?: string; recorded?: string }>;
}) {
  const [params, directory, history] = await Promise.all([searchParams, getProjectDirectory(), getFileMovements()]);
  const companies = directory.companies.filter((company) => movementCompanies.has(company.id));
  const companyIds = new Set(companies.map((company) => company.id));
  const company = companyIds.has(params.company ?? "") ? params.company : undefined;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const unitQuery = search.toLocaleLowerCase();
  const view = views.find((item) => item.id === params.view)?.id ?? "out";
  const recorded = view === "units" && params.recorded
    ? history.find((movement) => movement.id === params.recorded && movement.company_id === company && movement.in_on)
    : undefined;
  const projects = new Map(directory.projects.filter((project) => companyIds.has(project.company_id)).map((project) => [project.id, project]));
  const units = await getMovementUnits([...projects.keys()]);
  const unitLinks = new Set(units.map((unit) => unit.id));
  const today = movementToday();

  const latestByUnit = new Map<string, FileMovement>();
  for (const movement of history) {
    if (!latestByUnit.has(movement.file_id) || !movement.in_on) latestByUnit.set(movement.file_id, movement);
  }
  const matchingHistory = history.filter((movement) =>
    (!company || movement.company_id === company) && movement.unit_label.toLocaleLowerCase().includes(unitQuery));
  const currentlyOut = matchingHistory.filter((movement) => !movement.in_on).sort((left, right) =>
    (left.due_on ?? "9999-12-31").localeCompare(right.due_on ?? "9999-12-31") ||
    (left.out_on ?? "").localeCompare(right.out_on ?? ""));
  const overdue = currentlyOut.filter((movement) => movementStatus(movement, today) === "Overdue");
  const matchingUnits = units.flatMap((unit) => {
    const project = unit.project_id ? projects.get(unit.project_id) : undefined;
    const label = unit.unit_no || unit.file_ref || "Unnumbered unit";
    if (!project || (company && project.company_id !== company) || !label.toLocaleLowerCase().includes(unitQuery)) return [];
    const block = getProjectBlocks(project).find((item) => item.id === unit.block_id);
    const kind = getPropertyTypes(block?.id).find((item) => item.id === unit.property_type);
    const location = [project.name, block?.name, kind?.name].filter(Boolean).join(" / ");
    return [{ unit, label, project, location }];
  });
  const counts = { out: currentlyOut.length, overdue: overdue.length, history: matchingHistory.length, units: matchingUnits.length };
  const emptyMessages = { out: "No files are currently out", overdue: "No files are overdue", history: "No movements recorded", units: "No units match these filters" };
  const visibleCompanies = company ? companies.filter((item) => item.id === company) : companies;
  const activeMovements = view === "history" ? matchingHistory : view === "overdue" ? overdue : currentlyOut;
  const query = { view, ...(search && { q: search }) };

  return (
    <AppShell mode="demo" directory={directory}>
      <div className="page-wrap">
        <div className="page-heading">
          <div><h1>File movements</h1><p className="page-subtitle">Track when each physical file goes out and comes back.</p></div>
          <Link className="button button-primary"
            href={`/files/new?${new URLSearchParams({ from: "movements", ...(company && { company }) })}`}>+ Add unit</Link>
        </div>
        <nav className="movement-company-nav" aria-label="File movement companies">
          <Link className="button button-secondary" href={`/file-movements?${new URLSearchParams(query)}`}
            aria-current={!company ? "page" : undefined}>All companies</Link>
          {companies.map((item) => (
            <Link key={item.id} className="button button-secondary"
              href={`/file-movements?${new URLSearchParams({ ...query, company: item.id })}`}
              aria-current={company === item.id ? "page" : undefined}>{item.name}</Link>
          ))}
        </nav>
        {recorded && <p className="movement-save-confirmation" role="status">
          Unit <strong>{recorded.unit_label}</strong> recorded in.
        </p>}
        <form className="history-filters" method="get">
          <input type="hidden" name="view" value={view} />
          {company && <input type="hidden" name="company" value={company} />}
          <label className="field"><span>Unit No.</span><input key={`${company ?? ""}:${view}:${search}`} name="q" type="search" defaultValue={search} maxLength={80} /></label>
          <button className="button button-primary">Search</button>
          {search && <Link className="button button-secondary"
            href={`/file-movements?${new URLSearchParams({ view, ...(company && { company }) })}`}>Clear search</Link>}
        </form>
        <nav className="movement-views" aria-label="File movement views">
          {views.map(({ id, label }) => (
            <Link key={id} className={`button ${id === view ? "button-primary" : "button-secondary"}`}
              href={`/file-movements?${new URLSearchParams({ view: id, ...(company && { company }), ...(search && { q: search }) })}`}
              aria-current={id === view ? "page" : undefined}>
              {label} <span className="signing-report-count">{counts[id]}</span>
            </Link>
          ))}
        </nav>
        {!counts[view] ? (
          <div className="empty-state">
            <h2>{emptyMessages[view]}</h2>
            {view === "out" && <p>Open All units to record a checkout.</p>}
          </div>
        ) : visibleCompanies.map((item) => {
          const companyUnits = view === "units" ? matchingUnits.filter(({ project }) => project.company_id === item.id) : [];
          const companyMovements = view === "units" ? [] : activeMovements.filter((movement) => movement.company_id === item.id);
          if (!companyUnits.length && !companyMovements.length) return null;
          const headingId = `movement-company-${item.id}`;
          return (
            <section key={item.id} className="movement-company-section" aria-labelledby={headingId}>
              <h2 id={headingId}>{item.name}</h2>
              {view === "units" ? (
                <div className="table-card register-scroll" role="region" aria-label={`Units for ${item.name}`} tabIndex={0}>
                  <table className="project-summary-table movement-table">
                    <thead><tr><th scope="col">Unit No.</th><th scope="col">Project</th><th scope="col">File status</th><th scope="col">Action</th></tr></thead>
                    <tbody>{companyUnits.map(({ unit, label, location }) => {
                      const movement = latestByUnit.get(unit.id);
                      const href = `/files/${unit.id}#file-movements`;
                      return <tr key={unit.id}>
                        <th scope="row"><Link className="project-detail-link" href={href}>{label}</Link></th>
                        <td>{location}</td>
                        <td><MovementBadge status={movementStatus(movement, today)} /></td>
                        <td><Link className="project-detail-link" href={href}>{movement && !movement.in_on ? "Record in" : "Record movement"}</Link></td>
                      </tr>;
                    })}</tbody>
                  </table>
                </div>
              ) : (
                <FileMovementHistory movements={companyMovements} today={today} unitLinks={unitLinks} currentOnly={view !== "history"} />
              )}
            </section>
          );
        })}
      </div>
    </AppShell>
  );
}
