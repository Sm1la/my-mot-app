import type { FileWithPurchasers } from "@/lib/types";

export function matchesRegisterSearch(file: FileWithPurchasers, search: string) {
  const query = search.toLowerCase();
  if (!query) return true;

  return [file.unit_no, file.file_ref, file.title_no, file.lawyer_name, ...file.purchasers.map((purchaser) => purchaser.name)]
    .some((value) => value?.toLowerCase().includes(query));
}
