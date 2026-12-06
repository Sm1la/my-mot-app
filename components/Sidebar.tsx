"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { signOutOfTowerB } from "@/lib/actions/private-tower-b";
import { getProjectBlocks, getPropertyTypes, projectQuery, type BlockId, type PropertyType } from "@/lib/project-blocks";
import type { ProjectDirectory } from "@/lib/types";

type WorkspaceMode = "demo" | "staff";
const WorkspaceContext = createContext<WorkspaceMode | undefined>(undefined);

export function WorkspaceField() {
  return <input type="hidden" name="workspace" value={useContext(WorkspaceContext)} />;
}

type NavigationProps = {
  mode?: WorkspaceMode;
  directory?: ProjectDirectory;
  activeCompanyId?: string;
  activeProjectId?: string;
  activeBlockId?: BlockId;
  activePropertyType?: PropertyType;
};

export function Sidebar({ mode, directory, activeCompanyId, activeProjectId, activeBlockId, activePropertyType }: NavigationProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const onFileMovements = pathname === "/file-movements" || pathname.startsWith("/file-movements/");
  const brandLabel = <span><strong>Master Tracker</strong><small>MOT register and physical file movements</small></span>;

  return (
    <>
      <header className="mobile-header">
        <Link href="/" className="brand"><BrandMark />{brandLabel}</Link>
        <button className="menu-toggle" aria-label="Open navigation" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "×" : "☰"}</button>
      </header>
      {open && <button className="nav-scrim" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <Link href="/" className="brand desktop-brand" onClick={() => setOpen(false)}>
          <BrandMark />{brandLabel}
        </Link>
        <div className="sidebar-navigation">
          <nav aria-labelledby="physical-files-nav">
            <div className="nav-label" id="physical-files-nav">PHYSICAL FILES</div>
            <Link href="/file-movements" onClick={() => setOpen(false)}
              aria-current={onFileMovements ? "page" : undefined}
              className={`nav-link ${onFileMovements ? "nav-active" : ""}`}>
              <span className="nav-icon" aria-hidden="true">⇄</span> Purchasers File Movement
            </Link>
          </nav>
          <nav className="mot-navigation" aria-label="MOT Register">
            <div className="nav-label">MOT REGISTER</div>
            <Link href="/" onClick={() => setOpen(false)} className={`nav-link ${pathname === "/" && !activeCompanyId ? "nav-active" : ""}`}>
              <span className="nav-icon">▦</span> All files
            </Link>
            <Link href="/activity" onClick={() => setOpen(false)} className={`nav-link ${pathname === "/activity" ? "nav-active" : ""}`}>
              <span className="nav-icon" aria-hidden="true">◷</span> Activity history
            </Link>
            <Link href="/outstanding" onClick={() => setOpen(false)} className={`nav-link ${pathname === "/outstanding" ? "nav-active" : ""}`}>
              <span className="nav-icon" aria-hidden="true">◈</span> Outstanding work
            </Link>
            <Link href="/signing-report" onClick={() => setOpen(false)} className={`nav-link ${pathname === "/signing-report" ? "nav-active" : ""}`}>
              <span className="nav-icon" aria-hidden="true">✓</span> Report
            </Link>
            {directory && <details className="company-nav" open={Boolean(activeCompanyId)}>
              <summary className="nav-label company-nav-label">COMPANY</summary>
              {directory.companies.map((company) => (
                <div key={company.id}>
                  <Link
                    href={`/?company=${company.id}`}
                    onClick={() => setOpen(false)}
                    className={`nav-link company-nav-link ${company.id === activeCompanyId && !activeProjectId ? "nav-active" : ""}`}
                  >{company.name}</Link>
                  {company.id === activeCompanyId && (
                    <div className="project-nav">
                      {directory.projects.filter((project) => project.company_id === company.id).map((project) => (
                        <div key={project.id}>
                          <Link href={`/${projectQuery(project.id)}`} onClick={() => setOpen(false)} className={`nav-link project-nav-link ${project.id === activeProjectId && !activeBlockId ? "nav-active" : ""}`}>
                            {project.name}
                          </Link>
                          {getProjectBlocks(project).map((block) => (
                            <div key={block.id}>
                              <Link href={`/${projectQuery(project.id, block.id)}`} onClick={() => setOpen(false)} className={`nav-link project-nav-link block-nav-link ${project.id === activeProjectId && block.id === activeBlockId && !activePropertyType ? "nav-active" : ""}`}>
                                {block.name}
                              </Link>
                              {project.id === activeProjectId && block.id === activeBlockId && getPropertyTypes(block.id).map((kind) => (
                                <Link key={kind.id} href={`/${projectQuery(project.id, block.id, kind.id)}`} onClick={() => setOpen(false)} className={`nav-link project-nav-link property-nav-link ${kind.id === activePropertyType ? "nav-active" : ""}`}>
                                  {kind.name}
                                </Link>
                              ))}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </details>}
          </nav>
        </div>
        <div className="sidebar-footer">
          {mode === "staff" && <form action={signOutOfTowerB}><button type="submit" className="signout-button">Sign out</button></form>}
          <span>Form 14A · Conveyancing</span>
        </div>
      </aside>
    </>
  );
}

export function AppShell({ children, className = "", ...navigation }: NavigationProps & {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <WorkspaceContext.Provider value={navigation.mode}>
      <div className={`app-shell ${className}`}>
        <Sidebar {...navigation} />
        <main className="main-area">
          {navigation.mode === "demo" && <div className="demo-notice"><strong>Demo workspace</strong><span>Use sample data only. Changes are saved for this browser.</span></div>}
          {children}
        </main>
      </div>
    </WorkspaceContext.Provider>
  );
}
