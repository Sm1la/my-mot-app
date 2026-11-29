"use client";

import Link from "next/link";
import { useActionState, useState, type FormEvent } from "react";
import { WorkspaceField } from "@/components/Sidebar";
import { submitWithWarnings } from "@/components/SaveWarnings";
import { importRegisterAction, type ImportRegisterState } from "@/lib/actions/register-import";
import { formatDate } from "@/lib/dates";

const initialState: ImportRegisterState = {};

export function RegisterImportForm({ projectId, block, property }: { projectId: string; block?: string; property?: string }) {
  const [state, submit, pending] = useActionState(importRegisterAction, initialState);
  const [showResult, setShowResult] = useState(false);
  const preview = showResult ? state.preview : undefined;
  const results = showResult ? state.results : undefined;
  const saved = results?.filter((row) => row.id && !row.error).length ?? 0;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    setShowResult(true);
    submitWithWarnings(event, submit);
  }

  return <form className="form-stack" onSubmit={handleSubmit}>
    <WorkspaceField />
    <input type="hidden" name="project" value={projectId} />
    <input type="hidden" name="block" value={block ?? ""} />
    <input type="hidden" name="property" value={property ?? ""} />
    <div className="form-card form-stack">
      <label className="field"><span>Excel workbook</span>
        <input name="workbook" type="file" accept=".xlsx" required disabled={pending} onChange={() => setShowResult(false)} />
      </label>
      <p className="page-subtitle">Use the first row for column headings. Upload up to 100 rows per workbook. For joint purchasers, put each name on a separate line in the purchaser cell.</p>
      <div className="batch-purchaser-actions">
        <button className="button button-primary" name="step" value="preview" disabled={pending}>{pending ? "Working…" : "Preview workbook"}</button>
      </div>
      {showResult && state.error && <p className="form-error" role="alert">{state.error}</p>}
    </div>

    {preview && <section aria-labelledby="import-preview-title">
      <div className="section-heading">
        <div><h2 id="import-preview-title">Import preview <span className="result-count">{preview.length}</span></h2>
          {preview.some((row) => row.errors.length) && <p>Correct the highlighted rows in Excel and preview the workbook again.</p>}</div>
        <button className="button button-primary" name="step" value="import" disabled={pending || preview.some((row) => row.errors.length)}>Import rows</button>
      </div>
      <div className="table-card register-scroll" role="region" aria-label="Excel import preview" tabIndex={0}>
        <table className="project-summary-table" aria-label="Import preview">
          <thead><tr><th scope="col">Excel row</th><th scope="col">Unit No.</th><th scope="col">Purchasers</th><th scope="col">Title No.</th><th scope="col">Date Released Title</th><th scope="col">Review</th></tr></thead>
          <tbody>{preview.map(({ row, file, purchasers, errors, warnings }) => (
            <tr key={row}><td>{row}</td><th scope="row">{file.unit_no || "—"}</th><td>{purchasers.join(", ") || "—"}</td><td>{file.title_no || "—"}</td>
              <td>{file.title_released_on && !errors.length ? formatDate(file.title_released_on) : "—"}</td>
              <td className={errors.length ? "form-error" : warnings.length ? "followup-text-on" : undefined}>{[...errors, ...warnings].join(" ") || "Ready"}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>}

    {results && <section className="form-card" aria-labelledby="import-result-title">
      <div className="section-heading"><h2 id="import-result-title">Import results</h2></div>
      <p role="status">{saved} of {results.length} rows saved in full.</p>
      <ul>{results.filter((row) => row.error).map((row) => <li key={row.row}>Row {row.row} ({row.id ? <Link className="project-detail-link" href={`/files/${row.id}`}>{row.unit}</Link> : row.unit}) — {row.error}</li>)}</ul>
    </section>}
  </form>;
}
