import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/Sidebar";
import { UnitFileMovements } from "@/components/FileMovementHistory";
import { getFileMovements, getMovementUnit } from "@/lib/data/file-movements";
import { getProjectDirectory } from "@/lib/data/projects";
import { movementToday } from "@/lib/file-movements";
import { getProjectBlocks, getPropertyTypes } from "@/lib/project-blocks";

export default async function PhysicalFilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [unit, directory] = await Promise.all([getMovementUnit(id), getProjectDirectory("movements")]);
  if (!unit) notFound();

  const project = directory.projects.find((item) => item.id === unit.project_id);
  const company = directory.companies.find((item) => item.id === project?.company_id);
  const block = getProjectBlocks(project).find((item) => item.id === unit.block_id);
  const property = getPropertyTypes(block?.id).find((item) => item.id === unit.property_type);
  const location = [company?.name, project?.name, block?.name, property?.name].filter(Boolean).join(" / ");
  const movements = await getFileMovements(unit.id);
  const backQuery = new URLSearchParams({ view: "units", ...(company && { company: company.id }) });

  return <AppShell mode="demo" directory={directory}>
    <div className="page-wrap">
      <Link href={`/file-movements?${backQuery}`} className="back-link">← Back to file movements</Link>
      <div className="page-heading"><div>
        <h1>{unit.unit_no}</h1>
        {location && <p className="page-subtitle">{location}</p>}
      </div></div>
      <UnitFileMovements fileId={unit.id} movements={movements} today={movementToday()} />
    </div>
  </AppShell>;
}
