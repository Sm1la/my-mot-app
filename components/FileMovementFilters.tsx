"use client";

import Link from "next/link";
import { useState } from "react";
import type { Company } from "@/lib/types";

type CompanyBlocks = Company & { blocks: { id: string; name: string }[] };

export function FileMovementFilters({ companies, phases, company, block, phase, search, view }: {
  companies: CompanyBlocks[];
  phases: { id: string; name: string }[];
  company?: string;
  block?: string;
  phase?: string;
  search: string;
  view: string;
}) {
  const [selectedCompany, setSelectedCompany] = useState(company ?? "");
  const [selectedBlock, setSelectedBlock] = useState(block ?? "");
  const [selectedPhase, setSelectedPhase] = useState(phase ?? "");
  const showPhases = selectedCompany === "keruan-jaya";
  const showTowers = selectedCompany === "selangor-properties";
  const blockGroups = companies.filter((item) => (!selectedCompany || item.id === selectedCompany) && item.blocks.length);

  return (
    <form className="movement-filters movement-filters-with-block" method="get" aria-label="Filter file movements">
      <input type="hidden" name="view" value={view} />
      <label className="field">
        <span>Company</span>
        <select name="company" value={selectedCompany} onChange={(event) => {
          const nextCompany = event.target.value;
          setSelectedCompany(nextCompany);
          if (nextCompany !== "keruan-jaya") setSelectedPhase("");
          if (nextCompany && !companies.find((item) => item.id === nextCompany)?.blocks.some((item) => item.id === selectedBlock)) {
            setSelectedBlock("");
          }
        }}>
          <option value="">All companies</option>
          {companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      {showPhases ? <label className="field">
        <span>Phase</span>
        <select name="phase" value={selectedPhase} onChange={(event) => setSelectedPhase(event.target.value)}>
          <option value="">All phases</option>
          {phases.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label> : <label className="field">
        <span>{showTowers ? "Tower" : "Block"}</span>
        <select name="block" value={selectedBlock} onChange={(event) => setSelectedBlock(event.target.value)}>
          <option value="">{showTowers ? "All towers" : "All blocks"}</option>
          {blockGroups.map((group) => (
            <optgroup key={group.id} label={group.name}>
              {group.blocks.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </optgroup>
          ))}
        </select>
      </label>}
      <label className="field">
        <span>Unit No.</span>
        <input type="search" name="q" defaultValue={search} maxLength={80} />
      </label>
      <div className="movement-filter-actions">
        <button className="button button-secondary" name="unit_search" value="1">Search</button>
        {(company || block || phase || search) && <Link className="button movement-clear-filters"
          href={`/file-movements?${new URLSearchParams({ view })}`}>Clear filters</Link>}
      </div>
    </form>
  );
}
