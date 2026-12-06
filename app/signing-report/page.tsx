import Link from "next/link";
import { AppShell } from "@/components/Sidebar";
import { SigningReportFilterForm } from "@/components/SigningReportFilters";
import { getFiles } from "@/lib/data/files";
import { getProjectDirectory } from "@/lib/data/projects";
import { getWorkspace } from "@/lib/data/workspace";
import { formatDate } from "@/lib/dates";
import { readSigningReportFilters, signingLists, signingReportEntries } from "@/lib/signing-report";
import "./colour-preview.css";

export default async function SigningReportPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, files, directory, workspace] = await Promise.all([searchParams, getFiles(), getProjectDirectory(), getWorkspace()]);
  const selected = params.status === "signed" ? "signed" : "not-signed";
  const preview = params.theme === "burgundy";
  const filters = readSigningReportFilters(params, directory);
  const report = signingReportEntries(files, directory.projects, filters);
  const entries = report.filter((entry) => entry.status === selected);
  const signedCount = report.filter((entry) => entry.status === "signed").length;
  const selectedList = selected === "signed" ? signingLists[1] : signingLists[0];
  const filterQuery = {
    ...(filters.company && { company: filters.company.id }),
    ...(filters.project && { project: filters.project.id }),
    date: filters.dateField.id,
    ...(filters.from && { from: filters.from }),
    ...(filters.to && { to: filters.to }),
  };

  return (
    <AppShell mode={workspace.mode} directory={directory} className={preview ? "burgundy-report-preview" : undefined}>
      <div className="page-wrap">
        <div className="page-heading">
          <div><h1>Report</h1><p className="page-subtitle">Review Form 14A signing status by company, project, and date.</p></div>
          {preview && (
            <Link className="button button-secondary" href={`/signing-report?${new URLSearchParams({ ...filterQuery, status: selected })}`}>
              Exit colour preview
            </Link>
          )}
        </div>
        <SigningReportFilterForm key={JSON.stringify({ ...filterQuery, status: selected })} directory={directory} filters={filters} status={selected} preview={preview}>
          <nav className="signing-report-nav" aria-label="Signing status">
            {signingLists.map(({ id, label }) => (
              <Link key={id} className="button"
                href={`/signing-report?${new URLSearchParams({ ...filterQuery, status: id, ...(preview && { theme: "burgundy" }) })}`}
                aria-current={id === selected ? "page" : undefined}>
                {label} <span className="signing-report-count">{id === "signed" ? signedCount : report.length - signedCount}</span>
              </Link>
            ))}
          </nav>
        </SigningReportFilterForm>
        {entries.length > 0 ? (
          <div className="table-card register-scroll" role="region" aria-label={`${selectedList.label} MOT files`} tabIndex={0}>
            <table className="project-summary-table" aria-label={`${selectedList.label} MOT files`}>
              <thead><tr><th scope="col">Unit No.</th><th scope="col">Project</th>
                <th scope="col">{selectedList.purchaserColumn}</th>
                <th scope="col">Signing progress</th><th scope="col">MOT Received Date</th><th scope="col">Date Released Title</th>
              </tr></thead>
              <tbody>{entries.map(({ id, unit, project, purchasers, progress, receivedOn, releasedOn }) => (
                <tr key={id}>
                  <th scope="row"><Link className="project-detail-link" href={`/files/${id}`}>{unit}</Link></th>
                  <td>{project || "—"}</td>
                  <td>{purchasers.length ? <ul className="signing-report-purchasers">{purchasers.map((item) => <li key={item.id}>{item.name}</li>)}</ul> : "—"}</td>
                  <td>{progress}</td>
                  <td className="register-date">{receivedOn ? <time dateTime={receivedOn}>{formatDate(receivedOn)}</time> : "—"}</td>
                  <td className="register-date">{releasedOn ? <time dateTime={releasedOn}>{formatDate(releasedOn)}</time> : "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state signing-report-empty">
            <h2>{filters.error ? "Check your filters" : selected === "signed" ? "No signed MOT files" : "No unsigned MOT files"}</h2>
            {!filters.error && (filters.company || filters.project || filters.from || filters.to) && (
              <p>Try another project or date range, or clear the filters to see more results.</p>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
