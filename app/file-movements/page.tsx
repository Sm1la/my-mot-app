import Link from "next/link";
import { AppShell } from "@/components/Sidebar";
import { FileMovementHistory, MovementBadge } from "@/components/FileMovementHistory";
import { getFileMovements, getMovementUnits } from "@/lib/data/file-movements";
import { getProjectDirectory } from "@/lib/data/projects";
import { formatDate } from "@/lib/dates";
import { movementCompanies, movementStatus, movementToday, type FileMovement } from "@/lib/file-movements";
import { getProjectBlocks, getPropertyTypes } from "@/lib/project-blocks";

const views = [
  { id: "out", label: "Currently out" },
  { id: "in", label: "Files in office" },
  { id: "overdue", label: "Overdue" },
  { id: "history", label: "Movement history" },
  { id: "units", label: "All units" },
] as const;

export default async function FileMovementsPage({ searchParams }: {
  searchParams: Promise<{ company?: string; q?: string; view?: string; recorded?: string }>;
}) {
  const [params, directory, history] = await Promise.all([searchParams, getProjectDirectory("movements"), getFileMovements()]);
  const companies = directory.companies.filter((company) => movementCompanies.has(company.id));
  const companyIds = new Set(companies.map((company) => company.id));
  const company = companyIds.has(params.company ?? "") ? params.company : undefined;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const unitQuery = search.toLocaleLowerCase();
  const view = views.find((item) => item.id === params.view)?.id ?? "out";
  const recorded = (view === "units" || view === "in") && params.recorded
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
    const label = unit.unit_no;
    if (!project || (company && project.company_id !== company) || !label.toLocaleLowerCase().includes(unitQuery)) return [];
    const block = getProjectBlocks(project).find((item) => item.id === unit.block_id);
    const kind = getPropertyTypes(block?.id).find((item) => item.id === unit.property_type);
    const location = [project.name, block?.name, kind?.name].filter(Boolean).join(" / ");
    return [{ unit, label, project, location, movement: latestByUnit.get(unit.id) }];
  });
  const inOffice = matchingUnits.filter(({ movement }) => movement?.in_on);
  const counts = { out: currentlyOut.length, in: inOffice.length, overdue: overdue.length, history: matchingHistory.length, units: matchingUnits.length };
  const emptyMessages = { out: "No files are currently out", in: "No files are recorded in office", overdue: "No files are overdue", history: "No movements recorded", units: "No units match these filters" };
  const visibleCompanies = company ? companies.filter((item) => item.id === company) : companies;
  const showUnitRows = view === "units" || view === "in";
  const activeUnits = view === "in" ? inOffice : matchingUnits;
  const activeMovements = view === "history" ? matchingHistory : view === "overdue" ? overdue : currentlyOut;
  const filters = { ...(company && { company }), ...(search && { q: search }) };

  return (
    <AppShell mode="demo" directory={directory}>
      <div className="page-wrap movements-page">
        <div className="page-heading movements-heading">
          <div><h1>Purchasers File Movement</h1><p className="page-subtitle">Track when each physical file goes out and comes back.</p></div>
          <Link className="button button-primary"
            href={`/files/new?${new URLSearchParams({ from: "movements", ...(company && { company }) })}`}>+ Add unit</Link>
        </div>
        {recorded && <p className="movement-save-confirmation" role="status">
          Unit <strong>{recorded.unit_label}</strong> recorded in.
        </p>}
        <div className="movement-toolbar">
          <nav className="movement-views" aria-label="File movement views">
            {views.map(({ id, label }) => (
              <Link key={id} className="movement-view"
                href={`/file-movements?${new URLSearchParams({ view: id, ...filters })}`}
                aria-current={id === view ? "page" : undefined}>
                {label} <span className="movement-view-count">{counts[id]}</span>
              </Link>
            ))}
          </nav>
          <form key={`${view}:${company ?? ""}:${search}`} className="movement-filters" method="get" aria-label="Filter file movements">
            <input type="hidden" name="view" value={view} />
            <label className="field">
              <span>Company</span>
              <select name="company" defaultValue={company ?? ""}>
                <option value="">All companies</option>
                {companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Unit No.</span>
              <input type="search" name="q" defaultValue={search} maxLength={80} />
            </label>
            <div className="movement-filter-actions">
              <button className="button button-secondary">Apply filters</button>
              {(company || search) && <Link className="button movement-clear-filters"
                href={`/file-movements?${new URLSearchParams({ view })}`}>Clear filters</Link>}
            </div>
          </form>
        </div>
        {!counts[view] ? (
          <div className="empty-state movement-empty-state">
            <h2>{company || search ? "No results match these filters" : emptyMessages[view]}</h2>
            {view === "out" && !company && !search && <p>Open All units to record a checkout.</p>}
          </div>
        ) : visibleCompanies.map((item) => {
          const companyUnits = showUnitRows ? activeUnits.filter(({ project }) => project.company_id === item.id) : [];
          const companyMovements = showUnitRows ? [] : activeMovements.filter((movement) => movement.company_id === item.id);
          if (!companyUnits.length && !companyMovements.length) return null;
          const headingId = `movement-company-${item.id}`;
          return (
            <section key={item.id} className="movement-company-section" aria-labelledby={headingId}>
              <h2 id={headingId}>{item.name}</h2>
              {showUnitRows ? (
                <div className="table-card register-scroll" role="region" aria-label={`Units for ${item.name}`} tabIndex={0}>
                  <table className="project-summary-table movement-table">
                    <thead><tr><th scope="col">Unit No.</th><th scope="col">Project</th><th scope="col">{view === "in" ? "Date in" : "File status"}</th><th scope="col">Action</th></tr></thead>
                    <tbody>{companyUnits.map(({ unit, label, location, movement }) => {
                      const href = `/file-movements/${unit.id}`;
                      return <tr key={unit.id}>
                        <th scope="row"><Link className="project-detail-link" href={href}>{label}</Link></th>
                        <td>{location}</td>
                        <td>{view === "in" && movement?.in_on
                          ? <time className="register-date" dateTime={movement.in_on}>{formatDate(movement.in_on)}</time>
                          : <MovementBadge status={movementStatus(movement, today)} />}</td>
                        <td><Link className="project-detail-link" href={href}>{view === "in" ? "Record out" : movement && !movement.in_on ? "Record in" : "Record movement"}</Link></td>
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
