import { motMilestones, type MotMilestoneDates } from "@/lib/milestones";

const datedSteps = [{ key: "spa_date", label: "SPA date" }, ...motMilestones] as const;

export type FileDates = Partial<MotMilestoneDates & { spa_date: string | null }>;

export function dateOrderWarnings(dates: FileDates) {
  const warnings: string[] = [];
  let previous: { date: string; label: string } | undefined;
  for (const { key, label } of datedSteps) {
    const date = dates[key];
    if (!date) continue;
    if (previous && date < previous.date) {
      warnings.push(`${label} is earlier than ${previous.label}.`);
    } else {
      previous = { date, label };
    }
  }
  return warnings;
}

export function unitKey(unit: string) {
  return unit.trim().toLowerCase();
}
