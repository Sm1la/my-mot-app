export const motMilestones = [
  { key: "mot_received_on", label: "Form 14A (MOT) received", nextLabel: "MOT receipt" },
  { key: "mot_executed_on", label: "Form 14A (MOT) executed", nextLabel: "MOT execution" },
  { key: "title_released_on", label: "Title released to lawyer", nextLabel: "Title release" },
  { key: "title_registered_on", label: "Title registered", nextLabel: "Title registration" },
] as const;

export type MotMilestoneDates = Record<(typeof motMilestones)[number]["key"], string | null>;

export function getLatestMilestone(dates: MotMilestoneDates) {
  return motMilestones.findLast(({ key }) => dates[key]);
}

export function getNextMilestone(dates: MotMilestoneDates) {
  const latestIndex = motMilestones.findLastIndex(({ key }) => dates[key]);
  return motMilestones.at(latestIndex + 1);
}
