"use client";

import Link from "next/link";
import { useState } from "react";
import { signingDateFields, signingLists, type SigningReportFilters } from "@/lib/signing-report";
import type { ProjectDirectory } from "@/lib/types";

export function SigningReportFilterForm({ directory, filters, status }: {
  directory: ProjectDirectory;
  filters: SigningReportFilters;
  status: (typeof signingLists)[number]["id"];
}) {
  const [company, setCompany] = useState(filters.company?.id ?? "");
  const [project, setProject] = useState(filters.project?.id ?? "");
  const [downloadList, setDownloadList] = useState<string>(status);
  const companies = company ? directory.companies.filter((item) => item.id === company) : directory.companies;
  return (
    <form className="history-filters signing-report-filters" method="get">
      <input type="hidden" name="status" value={status} />
      <label className="field"><span>Company</span>
        <select name="company" value={company} onChange={(event) => {
          const next = event.target.value;
          setCompany(next);
          if (next && directory.projects.find((item) => item.id === project)?.company_id !== next) setProject("");
        }}>
          <option value="">All companies</option>
          {directory.companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="field"><span>Project</span>
        <select name="project" value={project} onChange={(event) => setProject(event.target.value)}>
          <option value="">All projects</option>
          {companies.map((item) => (
            <optgroup key={item.id} label={item.name}>
              {directory.projects.filter((entry) => entry.company_id === item.id).map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="field"><span>Date type</span>
        <select name="date" defaultValue={filters.dateField.id}>
          {signingDateFields.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </label>
      <label className="field"><span>From</span><input type="date" name="from" defaultValue={filters.from} /></label>
      <label className="field"><span>To</span><input type="date" name="to" defaultValue={filters.to} /></label>
      <div className="signing-report-filter-actions">
        <button className="button button-primary">Apply filter</button>
        {(filters.company || filters.project || filters.from || filters.to || filters.error) && (
          <Link className="button button-secondary" href={`/signing-report?status=${status}`}>Clear filters</Link>
        )}
        <div className="signing-report-download">
          <label className="field"><span>Excel report</span>
            <select value={downloadList} onChange={(event) => setDownloadList(event.target.value)}>
              {signingLists.map(({ id, label }) => <option key={id} value={id}>{label} MOT</option>)}
            </select>
          </label>
          <button className="button button-secondary" formAction="/signing-report/export" name="list" value={downloadList}>
            Download
          </button>
        </div>
      </div>
    </form>
  );
}
