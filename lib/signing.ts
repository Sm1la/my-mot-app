import type { FileWithPurchasers } from "@/lib/types";

export function countSignedPurchasers(file: Pick<FileWithPurchasers, "title_released_on" | "purchasers">) {
  if (file.title_released_on) return file.purchasers.length;
  return file.purchasers.filter((purchaser) => purchaser.signing_status === "signed").length;
}

export function isMotSigned(file: Pick<FileWithPurchasers, "title_released_on" | "purchasers">) {
  return Boolean(file.title_released_on) || (file.purchasers.length > 0 && countSignedPurchasers(file) === file.purchasers.length);
}
