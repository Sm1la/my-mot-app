import { AppShell } from "@/components/Sidebar";
import { signInToTowerB, signOutOfTowerB } from "@/lib/actions/private-tower-b";
import { createClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Private Tower B register | Master Tracker",
  robots: { index: false, follow: false },
};

const byTitle = new Intl.Collator("en", { numeric: true });

export default async function PrivateTowerB({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error: actionError } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user?.email_confirmed_at || user.is_anonymous) {
    return <AppShell><div className="page-wrap">
      <div className="page-heading"><h1>Private Tower B register</h1></div>
      <form className="form-card form-stack" action={signInToTowerB}>
        <label className="field"><span>Email</span><input name="email" type="email" autoComplete="username" required /></label>
        <label className="field"><span>Password</span><input name="password" type="password" autoComplete="current-password" required /></label>
        {actionError === "sign-in" && <p className="form-error" role="alert">Sign-in failed. Check your email and password.</p>}
        <div><button className="button button-primary" type="submit">Sign in</button></div>
      </form>
    </div></AppShell>;
  }

  const { data: project, error: projectError } = await supabase.from("projects").select("id")
    .eq("user_id", user.id).eq("company_id", "selangor-properties").eq("name", "Aira Residence Damansara").maybeSingle();
  if (projectError) throw new Error("Could not load the private Tower B project.");
  const { data: files, error: filesError } = project
    ? await supabase.from("files").select("id, unit_no, title_no, purchasers (id, name)")
      .eq("user_id", user.id).eq("project_id", project.id).eq("block_id", "tower-b")
    : { data: [], error: null };
  if (filesError) throw new Error("Could not load the private Tower B files.");
  const rows = (files ?? []).sort((a, b) => byTitle.compare(a.title_no ?? "", b.title_no ?? "")
    || byTitle.compare(a.unit_no ?? "", b.unit_no ?? ""));

  return <AppShell><div className="page-wrap">
    <div className="page-heading">
      <div><h1>Private Tower B register</h1><p className="page-subtitle">Aira Residence Damansara · {rows.length} units</p></div>
      <form action={signOutOfTowerB}><button className="button button-secondary" type="submit">Sign out</button></form>
    </div>
    {actionError === "sign-out" && <p className="form-error" role="alert">Sign-out failed. Please try again.</p>}
    {rows.length ? <div className="table-card register-scroll" role="region" aria-label="Private Tower B units" tabIndex={0}>
      <table className="project-summary-table" aria-label="Private Tower B register">
        <thead><tr><th scope="col">Unit No.</th><th scope="col">Title No.</th><th scope="col">Purchasers</th></tr></thead>
        <tbody>{rows.map((file) => <tr key={file.id}>
          <th scope="row">{file.unit_no}</th><td>{file.title_no || "—"}</td>
          <td>{file.purchasers.map((purchaser) => purchaser.name).join(", ") || "—"}</td>
        </tr>)}</tbody>
      </table>
    </div> : <p>No Tower B units are assigned to this account.</p>}
  </div></AppShell>;
}
