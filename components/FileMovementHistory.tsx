import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { movementStatus, type FileMovement } from "@/lib/file-movements";
import { FileMovementForm } from "@/components/FileMovementForm";

export function MovementBadge({ status }: { status: ReturnType<typeof movementStatus> }) {
  const tone = { Out: "status-open", Overdue: "status-pending", "In office": "status-signed", Unrecorded: "status-closed" }[status];
  return <span className={`status-pill ${tone}`}>{status}</span>;
}

function MovementDate({ date }: { date: string | null }) {
  return date ? <time dateTime={date}>{formatDate(date)}</time> : "—";
}

export function FileMovementHistory({ movements, today, unitLinks, currentOnly = false }: {
  movements: FileMovement[];
  today: string;
  unitLinks?: Set<string>;
  currentOnly?: boolean;
}) {
  if (!movements.length) return <p className="movement-empty">No movements to show.</p>;
  const hasDueDates = movements.some((movement) => movement.due_on !== null);

  return (
    <div className="table-card register-scroll" role="region" aria-label="File movement records" tabIndex={0}>
      <table className="project-summary-table movement-table">
        <thead><tr>
          {unitLinks && <th scope="col">Unit / Project</th>}
          <th scope="col">Status</th>
          <th scope="col">Date out</th>
          <th scope="col">Remarks</th>
          {hasDueDates && <th scope="col">Expected return</th>}
          {!currentOnly && <><th scope="col">Date in</th><th scope="col">Return details</th></>}
        </tr></thead>
        <tbody>{movements.map((movement) => {
          const hasUnitLink = unitLinks?.has(movement.file_id);
          return (
            <tr key={movement.id}>
              {unitLinks && <th scope="row">
                {hasUnitLink
                  ? <Link className="project-detail-link" href={`/files/${movement.file_id}#file-movements`}>{movement.unit_label}</Link>
                  : <span>{movement.unit_label}</span>}
                <small>{movement.project_name}</small>
              </th>}
              <td>
                <MovementBadge status={movementStatus(movement, today)} />
                {currentOnly && !hasUnitLink && movement.out_on && (
                  <FileMovementForm fileId={movement.file_id} direction="in" today={today}
                    openMovement={{ id: movement.id, outOn: movement.out_on }} />
                )}
              </td>
              <td className="register-date"><MovementDate date={movement.out_on} /></td>
              <td>
                {movement.purpose || (movement.holder ? null : "—")}
                {movement.holder && <small>Handed to {movement.holder}</small>}
              </td>
              {hasDueDates && <td className="register-date"><MovementDate date={movement.due_on} /></td>}
              {!currentOnly && <>
                <td className="register-date"><MovementDate date={movement.in_on} /></td>
                <td>
                  {movement.return_note || (movement.received_by ? null : "—")}
                  {movement.received_by && <small>Received by {movement.received_by}</small>}
                </td>
              </>}
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

export function UnitFileMovements({ fileId, eligible, movements, today }: {
  fileId: string;
  eligible: boolean;
  movements: FileMovement[];
  today: string;
}) {
  const open = movements.find((movement) => !movement.in_on && movement.out_on);
  return (
    <section className="detail-section" id="file-movements">
      <div className="section-heading">
        <h2>File movements</h2>
        <MovementBadge status={movementStatus(open ?? movements[0], today)} />
      </div>
      {open?.out_on ? (
        <FileMovementForm key={open.id} fileId={fileId} direction="in" today={today}
          openMovement={{ id: open.id, outOn: open.out_on }} />
      ) : eligible && <>
        <FileMovementForm key={`out-${movements[0]?.id ?? "new"}`} fileId={fileId} direction="out" today={today} />
        {!movements.length && <FileMovementForm fileId={fileId} direction="in" today={today} />}
      </>}
      <FileMovementHistory movements={movements} today={today} />
    </section>
  );
}
