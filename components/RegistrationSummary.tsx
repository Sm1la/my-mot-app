import Link from "next/link";
import { projectQuery } from "@/lib/project-blocks";
import type { Company, FileWithPurchasers, Project } from "@/lib/types";

type Totals = { total: number; registered: number };
type FileTotals = Totals & { open: number; followUp: number };

function emptyFileTotals(): FileTotals {
  return { total: 0, registered: 0, open: 0, followUp: 0 };
}

function countFile(totals: FileTotals, file: FileWithPurchasers) {
  totals.total += 1;
  if (file.title_registered_on) totals.registered += 1;
  if (file.status === "open") totals.open += 1;
  if (file.purchasers.some((purchaser) => purchaser.follow_up_needed)) totals.followUp += 1;
}

const percentFormat = new Intl.NumberFormat("en-MY", { style: "percent", maximumFractionDigits: 1 });

function RegistrationProgress({ totals }: { totals: Totals }) {
  const rate = totals.total === 0 ? 0 : totals.registered / totals.total;
  return (
    <div className="registration-progress">
      <strong>{percentFormat.format(rate)}</strong>
      <progress value={rate} max={1} aria-label="Proportion of files registered" />
    </div>
  );
}

export function RegistrationSummary({ files }: { files: FileWithPurchasers[] }) {
  const totals = emptyFileTotals();
  for (const file of files) countFile(totals, file);

  return (
    <section className="registration-summary table-card" aria-labelledby="registration-summary-heading">
      <h2 id="registration-summary-heading">Registration summary</h2>
      <dl className="registration-summary-grid">
        <div><dt>Total files</dt><dd>{totals.total}</dd></div>
        <div><dt>Registered</dt><dd>{totals.registered}</dd></div>
        <div><dt>Outstanding</dt><dd>{totals.total - totals.registered}</dd></div>
        <div><dt>% registered</dt><dd><RegistrationProgress totals={totals} /></dd></div>
      </dl>
      <p className="registration-operational">{totals.open} open · {totals.followUp} need follow-up</p>
    </section>
  );
}

export function ProjectFileSummaries({ projects, files, companies }: {
  projects: Project[];
  files: FileWithPurchasers[];
  companies?: Company[];
}) {
  const totalsByProject = new Map(projects.map((project) => [project.id, emptyFileTotals()]));
  const unassigned = emptyFileTotals();
  for (const file of files) {
    const projectTotals = file.project_id ? totalsByProject.get(file.project_id) : undefined;
    countFile(projectTotals ?? unassigned, file);
  }

  const companyNames = new Map(companies?.map((company) => [company.id, company.name]));

  return (
    <div className="table-card register-scroll" role="region" aria-label="Project summary" tabIndex={0}>
      <table className="project-summary-table" aria-label="File totals by project">
        <thead><tr>
          <th scope="col">Project</th>{companies && <th scope="col">Company</th>}
          <th scope="col">Total files</th><th scope="col">Open files</th><th scope="col">Need follow-up</th>
          <th scope="col">Registered</th><th scope="col">Outstanding</th><th scope="col">% registered</th>
        </tr></thead>
        <tbody>
          {projects.map((project) => (
            <tr key={project.id}>
              <th scope="row"><Link href={`/${projectQuery(project.id)}`}>{project.name}</Link></th>
              {companies && <td>{companyNames.get(project.company_id) ?? "—"}</td>}
              <FileTotalCells totals={totalsByProject.get(project.id)!} project={project} />
            </tr>
          ))}
          {companies && unassigned.total > 0 && (
            <tr>
              <th scope="row">Unassigned</th><td>—</td>
              <FileTotalCells totals={unassigned} />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function FileTotalCells({ totals, project }: { totals: FileTotals; project?: Project }) {
  const registerHref = project ? `/${projectQuery(project.id)}` : "";
  const counts = [
    { label: "total files", value: totals.total, filter: "" },
    { label: "open files", value: totals.open, filter: "&status=open" },
    { label: "files needing follow-up", value: totals.followUp, filter: "&followup=yes" },
  ];

  return <>
    {counts.map(({ label, value, filter }) => (
      <td key={label}>
        {project ? (
          <Link
            className="project-count-link"
            href={`${registerHref}${filter}#mot-register`}
            prefetch={false}
            aria-label={`${project.name}: ${label} (${value})`}
          >
            {value}
          </Link>
        ) : value}
      </td>
    ))}
    <td>{totals.registered}</td><td>{totals.total - totals.registered}</td>
    <td><RegistrationProgress totals={totals} /></td>
  </>;
}
