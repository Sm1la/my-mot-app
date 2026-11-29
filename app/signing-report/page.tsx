import Link from "next/link";
import { AppShell } from "@/components/Sidebar";
import { getFiles } from "@/lib/data/files";
import { getProjectDirectory } from "@/lib/data/projects";
import { formatDate } from "@/lib/dates";
import { signingLists, signingReportEntries } from "@/lib/signing-report";

export default async function SigningReportPage({ searchParams }: {
  searchParams: Promise<{ status?: string; project?: string }>;
}) {
  const [params, files, directory] = await Promise.all([searchParams, getFiles(), getProjectDirectory()]);
  const selected = params.status === "signed" ? "signed" : "not-signed";
  const project = directory.projects.find((item) => item.id === params.project);
  const report = signingReportEntries(files, directory.projects, project?.id);
  const entries = report.filter((entry) => entry.status === selected);
  const signedCount = report.filter((entry) => entry.status === "signed").length;
  const selectedList = selected === "signed" ? signingLists[1] : signingLists[0];

  return (
    <AppShell mode="demo" directory={directory}>
      <div className="page-wrap">
        <div className="page-heading">
          <div><h1>MOT signing report</h1><p className="page-subtitle">Check which units still need Form 14A signatures.</p></div>
        </div>
        <form className="history-filters" method="get">
          <input type="hidden" name="status" value={selected} />
          <label className="field"><span>Project</span><select name="project" defaultValue={project?.id ?? ""}>
            <option value="">All projects</option>
            {directory.companies.map((company) => (
              <optgroup key={company.id} label={company.name}>
                {directory.projects.filter((item) => item.company_id === company.id).map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </optgroup>
            ))}
          </select></label>
          <button className="button button-secondary">Apply filter</button>
          {signingLists.map(({ id, label }) => (
            <button key={id} className="button button-secondary" formAction="/signing-report/export" name="list" value={id}>
              Download {label.toLowerCase()} Excel
            </button>
          ))}
        </form>
        <nav className="signing-report-nav" aria-label="Signing status">
          {signingLists.map(({ id, label }) => (
            <Link key={id} className={`button ${id === selected ? "button-primary" : "button-secondary"}`}
              href={`/signing-report?${new URLSearchParams({ status: id, ...(project && { project: project.id }) })}`}
              aria-current={id === selected ? "page" : undefined}>
              {label} <span className="signing-report-count">{id === "signed" ? signedCount : report.length - signedCount}</span>
            </Link>
          ))}
        </nav>
        {entries.length > 0 ? (
          <div className="table-card register-scroll" role="region" aria-label={`${selectedList.label} MOT files`} tabIndex={0}>
            <table className="project-summary-table" aria-label={`${selectedList.label} MOT files`}>
              <thead><tr><th scope="col">Unit No.</th><th scope="col">Project</th>
                <th scope="col">{selectedList.purchaserColumn}</th>
                <th scope="col">Signing progress</th><th scope="col">Date Released Title</th>
              </tr></thead>
              <tbody>{entries.map(({ id, unit, project, purchasers, progress, releasedOn }) => (
                <tr key={id}>
                  <th scope="row"><Link className="project-detail-link" href={`/files/${id}`}>{unit}</Link></th>
                  <td>{project || "—"}</td>
                  <td>{purchasers.length ? <ul className="signing-report-purchasers">{purchasers.map((item) => <li key={item.id}>{item.name}</li>)}</ul> : "—"}</td>
                  <td>{progress}</td>
                  <td className="register-date">{releasedOn ? <time dateTime={releasedOn}>{formatDate(releasedOn)}</time> : "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <div className="empty-state"><h2>{selected === "signed" ? "No signed MOT files" : "No unsigned MOT files"}</h2></div>}
      </div>
    </AppShell>
  );
}
