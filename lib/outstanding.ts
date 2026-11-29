import type { TransferFile } from "@/lib/types";

export const outstandingStages = [
  { id: "execution", label: "MOT execution" },
  { id: "release", label: "Title release" },
  { id: "registration", label: "Title registration" },
] as const;

export function outstandingWork(file: TransferFile, today: string) {
  if (file.status !== "open" || file.title_registered_on) return null;

  const stage = file.title_released_on ? outstandingStages[2] : file.mot_executed_on ? outstandingStages[1] : outstandingStages[0];
  const since = file.title_released_on ?? file.mot_executed_on ?? file.mot_received_on;
  if (!since) return null;

  const days = Math.max(0, (Date.parse(today) - Date.parse(since)) / 86_400_000);
  return { stage, since, days };
}
