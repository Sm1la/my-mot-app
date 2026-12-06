"use server";

import { redirect } from "next/navigation";
import { towerBHref } from "@/lib/project-blocks";
import { createClient } from "@/lib/supabase/server";

export async function signInToTowerB(form: FormData) {
  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    redirect(`${towerBHref}&error=sign-in`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) redirect(`${towerBHref}&error=sign-in`);
  redirect(towerBHref);
}

export async function signOutOfTowerB() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) redirect(`${towerBHref}&error=sign-out`);
  redirect(towerBHref);
}
