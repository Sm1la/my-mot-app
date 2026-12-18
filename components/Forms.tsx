"use client";

import Link from "next/link";
import { Fragment, useActionState, useState } from "react";
import { WorkspaceField } from "@/components/Sidebar";
import { SaveWarnings, submitWithWarnings } from "@/components/SaveWarnings";
import { addPurchaserAction, updatePurchaserAction } from "@/lib/actions/purchasers";
import { createFileAction, deleteFileAction, updateFileAction } from "@/lib/actions/files";
import { createMovementUnitAction } from "@/lib/actions/file-movements";
import { deletePurchaserAction } from "@/lib/actions/purchasers";
import { getProjectBlocks, getPropertyTypes, type BlockId, type PropertyType } from "@/lib/project-blocks";
import { canAddMovementUnit, movementCompanies } from "@/lib/file-movements";
import type { ActionState, ProjectDirectory, Purchaser, TransferFile } from "@/lib/types";

const initialState: ActionState = {};
const movementBlockNames: Partial<Record<BlockId, string>> = {
  mawar: "Block Mawar (A)",
  teratai: "Block Teratai (B)",
};

function PurchaserNameFields({ count, optional }: { count: number; optional?: boolean }) {
  return <div className="register-fields">
    {Array.from({ length: count }, (_, index) => (
      <label key={index} className="field">
        <span>Purchaser {index + 1} name {optional && <em>Optional</em>}</span>
        <input name="name" maxLength={180} />
      </label>
    ))}
  </div>;
}

export function FileForm({ file, directory, projectId, blockId, propertyType, locationLabel, movementEntry = false, companyId, movementDate }: {
  file?: TransferFile;
  directory: ProjectDirectory;
  projectId?: string;
  blockId?: BlockId;
  propertyType?: PropertyType;
  locationLabel?: string;
  movementEntry?: boolean;
  companyId?: string;
  movementDate?: string;
}) {
  const action = movementEntry ? createMovementUnitAction : file ? updateFileAction : createFileAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const [purchaserCount, setPurchaserCount] = useState(3);
  const [company, setCompany] = useState(companyId ?? "");
  const [recordIn, setRecordIn] = useState(true);
  const selectedProject = file?.project_id ?? projectId;
  const selectedBlock = file?.block_id ?? blockId;
  const movementLowCost = movementEntry && company === "selayang-mulia";
  const selectedType = movementLowCost ? undefined : file?.property_type ?? propertyType;
  const selectedLocation = [selectedProject, selectedBlock, selectedType].filter(Boolean).join(":");
  const companies = movementEntry ? directory.companies.filter((item) => item.id === company) : directory.companies;
  const projects = movementEntry ? directory.projects.filter(canAddMovementUnit) : directory.projects;
  const hasProjects = !movementEntry || projects.some((item) => item.company_id === company);
  const unitField = <label className="field"><span>Unit No. <b>*</b></span>
    <input name="unit_no" defaultValue={file?.unit_no || file?.file_ref || ""} required maxLength={80} disabled={!hasProjects} />
  </label>;
  return (
    <form action={formAction} onSubmit={(event) => submitWithWarnings(event, formAction)} className="form-stack">
      <WorkspaceField />
      {file && <input type="hidden" name="id" value={file.id} />}
      {movementEntry && <>
        <label className="field"><span>Company <b>*</b></span>
          <select name="company_id" required value={company} onChange={(event) => setCompany(event.target.value)}>
            <option value="" disabled>Choose a company</option>
            {directory.companies.filter((item) => movementCompanies.has(item.id)).map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </label>
      </>}
      {!movementEntry && unitField}
      {locationLabel ? <>
        <input type="hidden" name="project_location" value={selectedLocation} />
        <label className="field"><span>Project or block</span><input value={locationLabel} readOnly /></label>
      </> : <label className="field">
        <span>{movementLowCost ? "Block" : "Project or block"} {movementEntry ? <b>*</b> : <em>Optional</em>}</span>
        <select key={company} name="project_location" defaultValue={!movementEntry || company === companyId ? selectedLocation : ""}
          required={movementEntry} disabled={!hasProjects}>
          <option value="">{movementLowCost ? "Choose a block" : movementEntry ? "Choose a project or block" : "No project"}</option>
          {movementLowCost ? projects.filter((project) => project.company_id === company).map((project) => (
            <optgroup key={project.id} label={project.name}>
              {getProjectBlocks(project).map((block) => (
                <option key={block.id} value={`${project.id}:${block.id}`}>{movementBlockNames[block.id] ?? block.name}</option>
              ))}
            </optgroup>
          )) : companies.map((company) => {
            const companyProjects = projects.filter((project) => project.company_id === company.id);
            if (!companyProjects.length) return null;
            return <optgroup key={company.id} label={company.name}>
              {companyProjects.map((project) => <Fragment key={project.id}>
                <option value={project.id}>{project.name}</option>
                {getProjectBlocks(project).map((block) => <Fragment key={block.id}>
                  <option value={`${project.id}:${block.id}`}>{project.name} / {block.name}</option>
                  {getPropertyTypes(block.id).map((kind) => <option key={kind.id} value={`${project.id}:${block.id}:${kind.id}`}>{project.name} / {block.name} / {kind.name}</option>)}
                </Fragment>)}
              </Fragment>)}
            </optgroup>;
          })}
        </select>
      </label>}
      {movementEntry && unitField}
      {movementEntry && hasProjects && <>
        <label>
          <input type="checkbox" name="record_in" checked={recordIn} onChange={(event) => setRecordIn(event.target.checked)} /> Record in when saving
        </label>
        {recordIn && <>
          <label className="field"><span>Date in <b>*</b></span>
            <input type="date" name="movement_date" defaultValue={movementDate} min="0001-01-01" max={movementDate} required />
          </label>
          <label className="field"><span>Check-in note <em>Optional</em></span>
            <textarea name="note" rows={2} maxLength={500} />
          </label>
        </>}
      </>}
      {movementEntry && company && !hasProjects && (company === "selayang-mulia" ? (
        <p className="form-error" role="alert">Low Cost Flat &amp; Shop is unavailable. Refresh the page to try again.</p>
      ) : (
        <div>
          <p className="page-subtitle">Add a project for this company first.</p>
          <Link className="button button-secondary" href={`/projects/new?${new URLSearchParams({ company, from: "movements" })}`}>Add project</Link>
        </div>
      ))}
      {!movementEntry && <>
        {!file && <>
          <PurchaserNameFields count={purchaserCount} optional />
          <div className="batch-purchaser-actions">
            <button type="button" className="button button-secondary" onClick={() => setPurchaserCount((count) => count + 1)}>+ Add another name</button>
          </div>
        </>}
        <div className="register-fields">
          <label className="field"><span>SPA Date <em>Optional</em></span><input name="spa_date" type="date" min="0001-01-01" max="9999-12-31" defaultValue={file?.spa_date ?? ""} /></label>
          <label className="field"><span>Title No. <em>Optional</em></span><input name="title_no" defaultValue={file?.title_no ?? ""} maxLength={120} /></label>
          <label className="field"><span>MOT Lawyer <em>Optional</em></span><input name="lawyer_name" defaultValue={file?.lawyer_name ?? ""} maxLength={180} /></label>
          {!file && <>
            <label className="field"><span>MOT Received Date <em>Optional</em></span><input name="mot_received_on" type="date" min="0001-01-01" max="9999-12-31" /></label>
            <label className="field"><span>Date Released Title <em>Optional</em></span><input name="title_released_on" type="date" min="0001-01-01" max="9999-12-31" /></label>
          </>}
        </div>
        <label className="field"><span>Remarks <em>Optional</em></span><textarea name="notes" defaultValue={file?.notes ?? ""} rows={4} maxLength={2000} /></label>
      </>}
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.success && <p className="form-success" role="status">Changes saved.</p>}
      <SaveWarnings state={state} pending={pending} />
      <div className="form-actions"><button className="button button-primary" disabled={pending || !hasProjects}>
        {pending ? "Saving…" : movementEntry ? (recordIn ? "Save unit and record in" : "Save unit") : file ? "Save changes" : "Create file"}
      </button></div>
    </form>
  );
}

export function AddPurchaserForm({ fileId, multiple = false }: { fileId: string; multiple?: boolean }) {
  const [state, formAction, pending] = useActionState(addPurchaserAction, initialState);
  const [extraFields, setExtraFields] = useState(0);
  return (
    <form action={formAction} className={multiple ? "form-stack batch-purchaser-form" : "add-purchaser-form"}>
      <WorkspaceField />
      <input type="hidden" name="file_id" value={fileId} />
      {multiple ? <PurchaserNameFields count={3 + extraFields} /> : <>
        <label className="sr-only" htmlFor="purchaser-name">Purchaser full name</label>
        <input id="purchaser-name" name="name" placeholder="Enter purchaser’s full name" required maxLength={180} />
      </>}
      <div className={multiple ? "batch-purchaser-actions" : undefined}>
        <button className="button button-primary" disabled={pending}>{pending ? "Adding…" : multiple ? "Add purchasers" : "+ Add purchaser"}</button>
        {multiple && <button type="button" className="button button-secondary" onClick={() => setExtraFields((count) => count + 1)}>+ Add another name</button>}
      </div>
      {state.error && <p className="form-error form-error-wide" role="alert">{state.error}</p>}
    </form>
  );
}

export function DeleteFileButton({ id, purchaserCount }: { id: string; purchaserCount: number }) {
  return <form action={deleteFileAction} onSubmit={(event) => {
    if (!window.confirm(`Delete this file and its ${purchaserCount} purchaser${purchaserCount === 1 ? "" : "s"}? This can’t be undone.`)) event.preventDefault();
  }}><WorkspaceField /><input type="hidden" name="id" value={id} /><button className="button button-danger-quiet">Delete file</button></form>;
}

export function DeletePurchaserButton({ id, fileId, name }: { id: string; fileId: string; name: string }) {
  return <form action={deletePurchaserAction} onSubmit={(event) => {
    if (!window.confirm(`Remove ${name} from this file?`)) event.preventDefault();
  }}><WorkspaceField /><input type="hidden" name="id" value={id} /><input type="hidden" name="file_id" value={fileId} /><button className="icon-action danger-text" aria-label={`Delete ${name}`} title="Delete purchaser">×</button></form>;
}

export function EditFileDetails({ file, directory }: { file: TransferFile; directory: ProjectDirectory }) {
  const [isOpen, setIsOpen] = useState(false);
  return <>
    <button className="button button-secondary" onClick={() => setIsOpen(!isOpen)}>{isOpen ? "Close edit" : "Edit file"}</button>
    {isOpen && <div className="inline-editor"><h3>Edit file details</h3><FileForm file={file} directory={directory} /></div>}
  </>;
}

export function EditPurchaserForm({ purchaser, fileId }: { purchaser: Purchaser; fileId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [state, formAction, pending] = useActionState(updatePurchaserAction, initialState);
  return <>
    <button className="icon-action" aria-label={`Edit ${purchaser.name}`} title="Edit purchaser" onClick={() => setIsOpen(!isOpen)}>✎</button>
    {isOpen && <div className="purchaser-editor"><form action={formAction} className="form-stack">
      <WorkspaceField />
      <input type="hidden" name="id" value={purchaser.id} /><input type="hidden" name="file_id" value={fileId} />
      <label className="field"><span>Purchaser name</span><input name="name" defaultValue={purchaser.name} required maxLength={180} /></label>
      <label className="field"><span>Follow-up note <em>Optional</em></span><textarea name="follow_up_notes" defaultValue={purchaser.follow_up_notes ?? ""} rows={2} maxLength={1000} /></label>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}{state.success && <p className="form-success" role="status">Changes saved.</p>}
      <button className="button button-primary button-small" disabled={pending}>{pending ? "Saving…" : "Save purchaser"}</button>
    </form></div>}
  </>;
}
