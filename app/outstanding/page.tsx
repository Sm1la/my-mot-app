import Link from "next/link";
import { AppShell } from "@/components/Sidebar";
import { getFiles } from "@/lib/data/files";
import { getProjectDirectory } from "@/lib/data/projects";
import { getWorkspace } from "@/lib/data/workspace";
import { formatDate } from "@/lib/dates";
import { outstandingStages, outstandingWork } from "@/lib/outstanding";
import { getProjectBlocks, getPropertyTypes } from "@/lib/project-blocks";

export default async function OutstandingPage({ searchParams }: {
  searchParams: Promise<{ stage?: string; project?: string }>;
}) {
  const [params, files, directory, workspace] = await Promise.all([searchParams, getFiles(), getProjectDirectory(), getWorkspace()]);
  const project = directory.projects.find((item) => item.id === params.project);
  const stage = outstandingStages.find((item) => item.id === params.stage);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kuala_Lumpur" });
  const projects = new Map(directory.projects.map((item) => [item.id, item]));
  const entries = files.flatMap((file) => {
    if (project && file.project_id !== project.id) return [];
    const work = outstandingWork(file, today);
    if (!work || (stage && work.stage.id !== stage.id)) return [];
    const fileProject = file.project_id ? projects.get(file.project_id) : undefined;
    const block = getProjectBlocks(fileProject).find((item) => item.id === file.block_id);
    const kind = getPropertyTypes(block?.id).find((item) => item.id === file.property_type);
    const location = [fileProject?.name, block?.name, kind?.name].filter(Boolean).join(" / ");
    return [{ file, work, location }];
  }).sort((a, b) => b.work.days - a.work.days || a.work.since.localeCompare(b.work.since));

  return (
    <AppShell mode={workspace.mode} directory={directory}>
      <div className="page-wrap">
        <div className="page-heading">
          <div><h1>Outstanding work</h1><p className="page-subtitle">Open files waiting for their next milestone, longest wait first.</p></div>
        </div>
        <form className="history-filters" method="get">
          <label className="field"><span>Project</span><select name="project" defaultValue={project?.id ?? ""}>
            <option value="">All projects</option>
            {directory.companies.map((company) => (
              <optgroup key={company.id} label={company.name}>
                {directory.projects.filter((item) => item.company_id === company.id).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </optgroup>
            ))}
          </select></label>
          <label className="field"><span>Waiting for</span><select name="stage" defaultValue={stage?.id ?? ""}>
            <option value="">All milestones</option>
            {outstandingStages.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select></label>
          <button className="button button-primary">Filter</button>
        </form>
        {entries.length ? <div className="table-card register-scroll" role="region" aria-label="Outstanding files" tabIndex={0}>
          <table className="project-summary-table" aria-label="Outstanding work">
            <thead><tr><th scope="col">Unit No.</th><th scope="col">Project</th><th scope="col">Waiting for</th><th scope="col">Since</th><th scope="col">Days waiting</th></tr></thead>
            <tbody>{entries.map(({ file, work, location }) => (
              <tr key={file.id}>
                <th scope="row"><Link className="project-detail-link" href={`/files/${file.id}`}>{file.unit_no || file.file_ref || "Unnumbered unit"}</Link></th>
                <td>{location || "—"}</td>
                <td>{work.stage.label}</td>
                <td className="register-date"><time dateTime={work.since}>{formatDate(work.since)}</time></td>
                <td>{work.days}</td>
              </tr>
            ))}</tbody>
          </table>
        </div> : <div className="empty-state"><h2>No outstanding files</h2><p>No open files match these filters.</p></div>}
      </div>
    </AppShell>
  );
}
