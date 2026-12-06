import { redirect } from "next/navigation";
import { towerBHref } from "@/lib/project-blocks";

export default function PreviousTowerBPage() {
  redirect(towerBHref);
}
