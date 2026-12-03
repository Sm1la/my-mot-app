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
  searchParams: Promise<{ company?: string; q?: string; view?: string }>;
}) {
  const [params, directory, history] = await Promise.all([searchParams, getProjectDirectory(), getFileMovements()]);
  const companies = directory.companies.filter((company) => movementCompanies.has(company.id));
  const companyNames = new Map(companies.map((company) => [company.id, company.name]));
  const company = companyNames.has(params.company ?? "") ? params.company : undefined;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const unitQuery = search.toLocaleLowerCase();
  const view = views.find((item) => item.id === params.view)?.id ?? "out";
  const projects = new Map(directory.projects.filter((project) => companyNames.has(project.company_id)).map((project) => [project.id, project]));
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

  return (
    <AppShell mode="demo" directory={directory}>
      <div className="page-wrap">
        <div className="page-heading">
          <div><h1>File movements</h1><p className="page-subtitle">Track who has each physical file, when it is due back, and when it was returned.</p></div>
        </div>
        <form className="history-filters" method="get">
          <input type="hidden" name="view" value={view} />
          <label className="field"><span>Company</span>
            <select name="company" defaultValue={company ?? ""}>
              <option value="">All participating companies</option>
              {companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="field"><span>Unit No.</span><input name="q" type="search" defaultValue={search} maxLength={80} /></label>
          <button className="button button-primary">Apply filters</button>
          {(company || search) && <Link className="button button-secondary" href={`/file-movements?view=${view}`}>Clear filters</Link>}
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
        ) : view === "units" ? (
          <div className="table-card register-scroll" role="region" aria-label="Units for file movements" tabIndex={0}>
            <table className="project-summary-table movement-table">
              <thead><tr><th scope="col">Unit No.</th><th scope="col">Company</th><th scope="col">Project</th><th scope="col">File status</th><th scope="col">Action</th></tr></thead>
              <tbody>{matchingUnits.map(({ unit, label, project, location }) => {
                const movement = latestByUnit.get(unit.id);
                const href = `/files/${unit.id}#file-movements`;
                return <tr key={unit.id}>
                  <th scope="row"><Link className="project-detail-link" href={href}>{label}</Link></th>
                  <td>{companyNames.get(project.company_id)}</td>
                  <td>{location}</td>
                  <td><MovementBadge status={movementStatus(movement, today)} /></td>
                  <td><Link className="project-detail-link" href={href}>{movement && !movement.in_on ? "Record in" : "Record movement"}</Link></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        ) : (
          <FileMovementHistory movements={view === "history" ? matchingHistory : view === "overdue" ? overdue : currentlyOut}
            today={today} companyNames={companyNames} unitLinks={unitLinks} currentOnly={view !== "history"} />
        )}
      </div>
    </AppShell>
  );
}
