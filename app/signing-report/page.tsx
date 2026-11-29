import Link from "next/link";
import { AppShell } from "@/components/Sidebar";
import { getFiles } from "@/lib/data/files";
import { getProjectDirectory } from "@/lib/data/projects";
import { formatDate } from "@/lib/dates";
import { getProjectBlocks, getPropertyTypes } from "@/lib/project-blocks";
import { countSignedPurchasers, isMotSigned } from "@/lib/signing";

const lists = [
  { id: "not-signed", label: "Not signed" },
  { id: "signed", label: "Signed" },
] as const;

export default async function SigningReportPage({ searchParams }: {
  searchParams: Promise<{ status?: string; project?: string }>;
}) {
  const [params, files, directory] = await Promise.all([searchParams, getFiles(), getProjectDirectory()]);
  const selected = params.status === "signed" ? "signed" : "not-signed";
  const project = directory.projects.find((item) => item.id === params.project);
  const projectsById = new Map(directory.projects.map((item) => [item.id, item]));
  const entries = { "not-signed": [] as typeof files, signed: [] as typeof files };
  for (const file of files) {
    if (project && file.project_id !== project.id) continue;
    entries[isMotSigned(file) ? "signed" : "not-signed"].push(file);
  }
  const selectedLabel = selected === "signed" ? "Signed" : "Not signed";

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
        </form>
        <nav className="signing-report-nav" aria-label="Signing status">
          {lists.map(({ id, label }) => (
            <Link key={id} className={`button ${id === selected ? "button-primary" : "button-secondary"}`}
              href={`/signing-report?${new URLSearchParams({ status: id, ...(project && { project: project.id }) })}`}
              aria-current={id === selected ? "page" : undefined}>
              {label} <span className="signing-report-count">{entries[id].length}</span>
            </Link>
          ))}
        </nav>
        {entries[selected].length > 0 ? (
          <div className="table-card register-scroll" role="region" aria-label={`${selectedLabel} MOT files`} tabIndex={0}>
            <table className="project-summary-table" aria-label={`${selectedLabel} MOT files`}>
              <thead><tr><th scope="col">Unit No.</th><th scope="col">Project</th>
                <th scope="col">{selected === "signed" ? "Purchasers" : "Purchasers still to sign"}</th>
                <th scope="col">Signing progress</th><th scope="col">Date Released Title</th>
              </tr></thead>
              <tbody>{entries[selected].map((file) => {
                const location = file.project_id ? projectsById.get(file.project_id) : undefined;
                const block = getProjectBlocks(location).find((item) => item.id === file.block_id);
                const kind = getPropertyTypes(block?.id).find((item) => item.id === file.property_type);
                const names = selected === "signed" ? file.purchasers : file.purchasers.filter((item) => item.signing_status !== "signed");
                return <tr key={file.id}>
                  <th scope="row"><Link className="project-detail-link" href={`/files/${file.id}`}>{file.unit_no || file.file_ref || "Unnumbered unit"}</Link></th>
                  <td>{[location?.name, block?.name, kind?.name].filter(Boolean).join(" / ") || "—"}</td>
                  <td>{names.length ? <ul className="signing-report-purchasers">{names.map((item) => <li key={item.id}>{item.name}</li>)}</ul> : "—"}</td>
                  <td>{file.purchasers.length ? `${countSignedPurchasers(file)} / ${file.purchasers.length} signed` : "No purchasers recorded"}</td>
                  <td className="register-date">{file.title_released_on ? <time dateTime={file.title_released_on}>{formatDate(file.title_released_on)}</time> : "—"}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        ) : <div className="empty-state"><h2>{selected === "signed" ? "No signed MOT files" : "No unsigned MOT files"}</h2></div>}
      </div>
    </AppShell>
  );
}
