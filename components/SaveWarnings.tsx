"use client";

import Link from "next/link";
import { startTransition, type FormEvent } from "react";
import type { ActionState } from "@/lib/types";

export function submitWithWarnings(event: FormEvent<HTMLFormElement>, submit: (data: FormData) => void) {
  event.preventDefault();
  const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
  startTransition(() => submit(data));
}

export function SaveWarnings({ state, pending }: { state: ActionState; pending: boolean }) {
  if (!state.warnings?.length) return null;
  return <div className="save-warnings">
    <ul role="alert">{state.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
    {state.existingMovementUnitIds?.map((id, index, ids) => (
      <Link className="button button-primary" key={id} href={`/file-movements/${id}`}>
        Open existing unit{ids.length > 1 ? ` ${index + 1}` : ""}
      </Link>
    ))}
    <button className="button button-secondary" name="confirm_warnings" value={state.warningKey} disabled={pending}>Save anyway</button>
  </div>;
}
