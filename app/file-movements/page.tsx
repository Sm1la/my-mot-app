import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/Sidebar";
import { FileMovementHistory, MovementBadge } from "@/components/FileMovementHistory";
import { BatchRecordInForm, FileMovementForm } from "@/components/FileMovementForm";
import { FileMovementFilters } from "@/components/FileMovementFilters";
import { getFileMovements, getMovementUnits } from "@/lib/data/file-movements";
import { getProjectDirectory } from "@/lib/data/projects";
import { formatDate } from "@/lib/dates";
import { movementBlockNames, movementCompanies, movementStatus, movementToday, type FileMovement } from "@/lib/file-movements";
import { getProjectBlocks, getPropertyTypes } from "@/lib/project-blocks";

const views = [
  { id: "out", label: "Currently out" },
  { id: "in", label: "Files in office" },
  { id: "overdue", label: "Overdue" },
  { id: "history", label: "Movement history" },
  { id: "units", label: "All units" },
] as const;

const compareUnit = new Intl.Collator("en", { numeric: true });

export default async function FileMovementsPage({ searchParams }: {
  searchParams: Promise<{ company?: string; block?: string; phase?: string; q?: string; view?: string; recorded?: string; unit_search?: string }>;
}) {
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  if (params.unit_search === "1") {
    const query = new URLSearchParams({ view: search || params.block || params.phase ? "units" : params.view ?? "out" });
    if (params.company && movementCompanies.has(params.company)) query.set("company", params.company);
    if (params.block) query.set("block", params.block);
    if (params.company === "keruan-jaya" && params.phase) query.set("phase", params.phase);
    if (search) query.set("q", search);
    redirect(`/file-movements?${query}`);
  }
  const [directory, history] = await Promise.all([getProjectDirectory("movements"), getFileMovements()]);
  const companies = directory.companies.filter((company) => movementCompanies.has(company.id));
  const companyIds = new Set(companies.map((company) => company.id));
  const company = companyIds.has(params.company ?? "") ? params.company : undefined;
  const projects = new Map(directory.projects.filter((project) => companyIds.has(project.company_id)).map((project) => [project.id, project]));
  const phases = directory.projects.filter((project) => project.company_id === "keruan-jaya")
    .sort((a, b) => compareUnit.compare(a.name, b.name));
  const phase = company === "keruan-jaya" ? phases.find((item) => item.id === params.phase) : undefined;
  const companyBlocks = companies.map((item) => ({
    ...item,
    blocks: directory.projects.filter((project) => project.company_id === item.id).flatMap((project) =>
      getProjectBlocks(project).map(({ id, name }) => ({ id, name: movementBlockNames[id] ?? name }))),
  }));
  const block = companyBlocks.some((item) => (!company || item.id === company) && item.blocks.some(({ id }) => id === params.block))
    ? params.block : undefined;
  const unitQuery = search.toLocaleLowerCase();
  const view = views.find((item) => item.id === params.view)?.id ?? (search || block || phase ? "units" : "out");
  const units = await getMovementUnits([...projects.keys()]);
  const unitsById = new Map(units.map((unit) => [unit.id, unit]));
  const unitLinks = new Set(unitsById.keys());
  const matchesMovementLocation = (movement: FileMovement) => {
    const unit = unitsById.get(movement.file_id);
    return (!company || movement.company_id === company)
      && (!block || unit?.block_id === block)
      && (!phase || (unit ? unit.project_id === phase.id : movement.project_name === phase.name));
  };
  const recorded = (view === "units" || view === "in") && params.recorded
    ? history.find((movement) => movement.id === params.recorded && matchesMovementLocation(movement))
    : undefined;
  const today = movementToday();

  const latestByUnit = new Map<string, FileMovement>();
  for (const movement of history) {
    if (!latestByUnit.has(movement.file_id) || !movement.in_on) latestByUnit.set(movement.file_id, movement);
  }
  const matchingHistory = history.filter((movement) =>
    matchesMovementLocation(movement) && movement.unit_label.toLocaleLowerCase().includes(unitQuery));
  const currentlyOut = matchingHistory.filter((movement) => !movement.in_on).sort((left, right) =>
    (left.due_on ?? "9999-12-31").localeCompare(right.due_on ?? "9999-12-31") ||
    (left.out_on ?? "").localeCompare(right.out_on ?? ""));
  const overdue = currentlyOut.filter((movement) => movementStatus(movement, today) === "Overdue");
  const matchingUnits = units.flatMap((unit) => {
    const project = unit.project_id ? projects.get(unit.project_id) : undefined;
    const label = unit.unit_no;
    if (!project || (company && project.company_id !== company) || (block && unit.block_id !== block) || (phase && project.id !== phase.id)
      || !label.toLocaleLowerCase().includes(unitQuery)) return [];
    const unitBlock = getProjectBlocks(project).find((item) => item.id === unit.block_id);
    const blockName = unitBlock ? movementBlockNames[unitBlock.id] ?? unitBlock.name : "";
    const kind = getPropertyTypes(unitBlock?.id).find((item) => item.id === unit.property_type);
    const location = [project.name, blockName, kind?.name].filter(Boolean).join(" / ");
    return [{ unit, label, project, location, blockName, movement: latestByUnit.get(unit.id) }];
  }).sort((a, b) => Number(!a.blockName) - Number(!b.blockName)
    || compareUnit.compare(a.blockName, b.blockName)
    || compareUnit.compare(a.project.name, b.project.name)
    || compareUnit.compare(a.label, b.label));
  const inOffice = matchingUnits.filter(({ movement }) => movement?.in_on);
  const counts = { out: currentlyOut.length, in: inOffice.length, overdue: overdue.length, history: matchingHistory.length, units: matchingUnits.length };
  const emptyMessages = { out: "No files are currently out", in: "No files are recorded in office", overdue: "No files are overdue", history: "No movements recorded", units: "No units match these filters" };
  const visibleCompanies = company ? companies.filter((item) => item.id === company) : companies;
  const showUnitRows = view === "units" || view === "in";
  const activeUnits = view === "in" ? inOffice : matchingUnits;
  const showBatch = view === "units" && matchingUnits.some(({ movement }) => !movement?.in_on);
  const activeMovements = view === "history" ? matchingHistory : view === "overdue" ? overdue : currentlyOut;
  const filters = { ...(company && { company }), ...(block && { block }), ...(phase && { phase: phase.id }), ...(search && { q: search }) };
  const filterKey = `${company ?? ""}:${block ?? ""}:${phase?.id ?? ""}:${search}`;

  return (
    <AppShell mode="demo" directory={directory}>
      <div className="page-wrap movements-page">
        <div className="page-heading movements-heading">
          <div><h1>Purchasers File Movement</h1><p className="page-subtitle">Track when each physical file goes out and comes back.</p></div>
          <Link className="button button-primary"
            href={`/files/new?${new URLSearchParams({ from: "movements", ...(company && { company }) })}`}>+ Add unit</Link>
        </div>
        {recorded && <p className="movement-save-confirmation" role="status">
          Unit <strong>{recorded.unit_label}</strong> recorded {recorded.in_on ? "in" : "out"}.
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
          <FileMovementFilters key={`${view}:${filterKey}`} companies={companyBlocks} phases={phases}
            company={company} block={block} phase={phase?.id} search={search} view={view} />
        </div>
        {view === "units" && counts.units > 0 && (
          <BatchRecordInForm key={filterKey} today={today} available={showBatch} />
        )}
        {!counts[view] ? (
          <div className="empty-state movement-empty-state">
            <h2>{company || block || phase || search ? "No results match these filters" : emptyMessages[view]}</h2>
            {view === "out" && !company && !block && !phase && !search && <p>Open All units to record a checkout.</p>}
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
                    <thead><tr>{showBatch && <th scope="col">Select</th>}<th scope="col">Unit No.</th><th scope="col">Project</th><th scope="col">{view === "in" ? "Date in" : "File status"}</th><th scope="col">Action</th></tr></thead>
                    <tbody>{companyUnits.map(({ unit, label, location, movement }) => {
                      const href = `/file-movements/${unit.id}`;
                      const checkout = movement?.out_on && !movement.in_on ? { id: movement.id, outOn: movement.out_on } : undefined;
                      const results = { company, block, phase: phase?.id, search };
                      return <tr key={unit.id}>
                        {showBatch && <td>{!movement?.in_on && <input type="checkbox" name="batch_unit" form="batch-record-in"
                          value={`${unit.id}:${checkout?.id ?? ""}`} aria-label={`Select ${label} in ${location} to record in`} />}</td>}
                        <th scope="row"><Link className="project-detail-link" href={href}>{label}</Link></th>
                        <td>{location}</td>
                        <td>{view === "in" && movement?.in_on
                          ? <time className="register-date" dateTime={movement.in_on}>{formatDate(movement.in_on)}</time>
                          : <MovementBadge status={movementStatus(movement, today)} />}</td>
                        <td>
                          {checkout || !movement ? <FileMovementForm key={checkout?.id ?? "initial-in"}
                            fileId={unit.id} direction="in" today={today} openMovement={checkout} results={results} /> : null}
                          {!checkout && <FileMovementForm key={`out-${movement?.id ?? "initial"}`}
                            fileId={unit.id} direction="out" today={today} results={results} />}
                        </td>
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
