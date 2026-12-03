"use client";

import { useActionState } from "react";
import { WorkspaceField } from "@/components/Sidebar";
import { recordFileMovement } from "@/lib/actions/file-movements";

export function FileMovementForm({ fileId, direction, today, openMovement }: {
  fileId: string;
  direction: "in" | "out";
  today: string;
  openMovement?: { id: string; outOn: string };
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
        {openMovement && <input type="hidden" name="movement_id" value={openMovement.id} />}
        <fieldset disabled={pending} className="movement-fields">
          <label className="field"><span>{isOut ? "Handed to" : "Received by"}</span>
            <input name="person" type="text" maxLength={180} required />
          </label>
          <label className="field"><span>{isOut ? "Date out" : "Date in"}</span>
            <input name="movement_date" type="date" defaultValue={today} min={openMovement?.outOn ?? "0001-01-01"} max={today} required />
          </label>
          {isOut && <label className="field"><span>Expected return <em>Optional</em></span>
            <input name="due_on" type="date" min="0001-01-01" max="9999-12-31" />
          </label>}
          <label className="field movement-note"><span>{isOut ? "Purpose" : "Return note"} <em>Optional</em></span>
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
