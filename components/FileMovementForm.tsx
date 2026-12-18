"use client";

import { useActionState } from "react";
import { WorkspaceField } from "@/components/Sidebar";
import { recordBatchIn, recordFileMovement } from "@/lib/actions/file-movements";

export function FileMovementForm({ fileId, direction, today, openMovement, results }: {
  fileId: string;
  direction: "in" | "out";
  today: string;
  openMovement?: { id: string; outOn: string };
  results?: { company?: string; block?: string; phase?: string; search: string };
}) {
  const [state, submit, pending] = useActionState(recordFileMovement, {});
  const isOut = direction === "out";
  const label = isOut ? "Record out" : "Record in";

  return (
    <details className="movement-editor">
      <summary className="project-detail-link">{label}</summary>
      <form action={submit} className="form-stack">
        <WorkspaceField />
        <input type="hidden" name="file_id" value={fileId} />
        <input type="hidden" name="direction" value={direction} />
        {results && <>
          <input type="hidden" name="from_results" value="1" />
          <input type="hidden" name="result_company" value={results.company ?? ""} />
          <input type="hidden" name="result_block" value={results.block ?? ""} />
          <input type="hidden" name="result_phase" value={results.phase ?? ""} />
          <input type="hidden" name="result_search" value={results.search} />
        </>}
        {openMovement && <input type="hidden" name="movement_id" value={openMovement.id} />}
        <fieldset disabled={pending} className="movement-fields">
          <label className="field"><span>{isOut ? "Date out" : "Date in"}</span>
            <input name="movement_date" type="date" defaultValue={today} min={openMovement?.outOn ?? "0001-01-01"} max={today} required />
          </label>
          <label className="field movement-note"><span>{isOut ? "Remarks" : "Return note"} <em>Optional</em></span>
            <textarea name="note" rows={2} maxLength={500} />
          </label>
        </fieldset>
        <div className="movement-form-actions">
          <button className="button button-primary" disabled={pending}>{pending ? "Saving…" : label}</button>
          {state.error && <p className="form-error" role="alert">{state.error}</p>}
          {state.success && <p className="form-success" role="status">Movement saved.</p>}
        </div>
      </form>
    </details>
  );
}

export function BatchRecordInForm({ today, available }: { today: string; available: boolean }) {
  const [state, submit, pending] = useActionState(recordBatchIn, {});
  if (!available && !state.count && !state.error) return null;
  return (
    <form id="batch-record-in" action={submit} className="movement-filters" aria-label="Record selected units in">
      {available && <>
        <WorkspaceField />
        <label className="field"><span>Date in for selected units</span>
          <input name="movement_date" type="date" defaultValue={today} min="0001-01-01" max={today} required />
        </label>
        <div className="movement-filter-actions">
          <button className="button button-primary" disabled={pending}>{pending ? "Saving…" : "Record selected units in"}</button>
        </div>
      </>}
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.count && <p className="form-success" role="status">{state.count} {state.count === 1 ? "unit" : "units"} recorded in.</p>}
    </form>
  );
}
