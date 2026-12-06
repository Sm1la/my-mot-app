import Link from "next/link";
import { RegistrationToggle } from "@/components/RegistrationToggle";
import { formatDate } from "@/lib/dates";
import { getNextMilestone } from "@/lib/milestones";
import { countSignedPurchasers } from "@/lib/signing";
import type { FileWithPurchasers } from "@/lib/types";

const columns = ["No.", "Unit No.", "Purchaser Name", "Signing progress", "Follow-ups", "Next milestone", "SPA Date", "Title No", "MOT Lawyer", "MOT Received Date", "Date Released Title", "Registered", "Remarks"];

function RegisterDate({ value }: { value: string | null }) {
  return value ? <time dateTime={value}>{formatDate(value)}</time> : "—";
}

export function ProjectRegister({ files, hasFiles, registerQuery }: { files: FileWithPurchasers[]; hasFiles: boolean; registerQuery: string }) {
  const detailQuery = new URLSearchParams({ register: registerQuery });

  return (
    <div className="table-card register-scroll" role="region" aria-label="Project register" tabIndex={0}>
      <table className="project-register" aria-label="MOT project register">
        <thead><tr>{columns.map((column) => <th key={column} scope="col" className={column === "Unit No." ? "register-unit" : undefined}>{column}</th>)}</tr></thead>
        <tbody>
          {files.length === 0 && <tr><td className="register-empty" colSpan={columns.length}>{hasFiles ? "No files match these filters." : "No units recorded. Add a file to get started."}</td></tr>}
          {files.map((file, index) => {
            const total = file.purchasers.length;
            const signed = countSignedPurchasers(file);
            const followUps = file.purchasers.filter((purchaser) => purchaser.follow_up_needed).length;
            const nextMilestone = getNextMilestone(file);

            return <tr key={file.id}>
              <td>{index + 1}</td>
              <th scope="row" className="register-unit">
                <Link href={`/files/${file.id}?${detailQuery}`}>{file.unit_no || file.file_ref || "Set unit number"}</Link>
              </th>
              <td>{file.purchasers.length ? <ul>{file.purchasers.map((purchaser) => <li key={purchaser.id}>{purchaser.name}</li>)}</ul> : "—"}</td>
              <td className="register-stage">{total ? `${signed} of ${total} signed` : "No purchasers"}</td>
              <td className="register-stage">{followUps > 0
                ? <span className="status-pill status-pending">{followUps} need{followUps === 1 ? "s" : ""} follow-up</span>
                : "None"}</td>
              <td className="register-stage">{nextMilestone
                ? file.status === "closed" ? "File closed" : nextMilestone.nextLabel
                : "Title registered"}</td>
              <td className="register-date"><RegisterDate value={file.spa_date} /></td>
              <td>{file.title_no || "—"}</td>
              <td>{file.lawyer_name || "—"}</td>
              <td className="register-date"><RegisterDate value={file.mot_received_on} /></td>
              <td className="register-date"><RegisterDate value={file.title_released_on} /></td>
              <td><RegistrationToggle fileId={file.id} label={file.unit_no || file.file_ref || "Unnumbered unit"} date={file.title_registered_on} /></td>
              <td className="register-remarks">{file.notes || "—"}</td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>
  );
}
