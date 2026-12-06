import { matchesRegisterSearch } from "@/lib/register-search";
import { countSignedPurchasers } from "@/lib/signing";
import type { FileWithPurchasers } from "@/lib/types";

type FilterParams = Partial<Record<"status" | "followup" | "registration" | "sort" | "q" | "release", unknown>>;

export function readRegisterFilters(params: FilterParams, isProjectRegister: boolean) {
  return {
    status: params.status === "open" || params.status === "closed" ? params.status : "all",
    followUp: params.followup === "yes" ? "yes" : "all",
    registration: isProjectRegister && (params.registration === "registered" || params.registration === "outstanding")
      ? params.registration : "all",
    sort: params.sort === "completion" ? "completion" : "recent",
    search: typeof params.q === "string" ? params.q.trim().slice(0, 120) : "",
    releaseMonth: isProjectRegister && typeof params.release === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.release)
      ? params.release : undefined,
  } as const;
}

export function applyRegisterFilters(files: FileWithPurchasers[], filters: ReturnType<typeof readRegisterFilters>) {
  const { status, followUp, registration, sort, search, releaseMonth } = filters;
  const filtered = files.filter((file) => (status === "all" || file.status === status)
    && (registration === "all" || Boolean(file.title_registered_on) === (registration === "registered"))
    && matchesRegisterSearch(file, search)
    && (followUp === "all" || file.purchasers.some((purchaser) => purchaser.follow_up_needed))
    && (!releaseMonth || file.title_released_on?.startsWith(releaseMonth)));

  if (sort === "completion") {
    const completion = (file: FileWithPurchasers) => file.purchasers.length ? countSignedPurchasers(file) / file.purchasers.length : 0;
    filtered.sort((a, b) => completion(a) - completion(b));
  }
  return filtered;
}
