import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { allLevels, allUsers, getUser } from "@/lib/users";
import { AdminNav } from "../../AdminNav";
import { ResetPasswordForm, UserForm } from "../UserForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Makléř · Administrace", robots: { index: false } };

export default async function Makler({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ulozeno?: string }>;
}) {
  const me = await requireOwner();
  const { id } = await params;
  const { ulozeno } = await searchParams;
  const u = id === "novy" ? null : getUser(Number(id));
  if (id !== "novy" && !u) notFound();
  const others = allUsers()
    .filter((o) => o.active && o.id !== u?.id)
    .map((o) => ({ id: o.id, name: o.name }));

  return (
    <>
      <AdminNav active="makleri" user={me} />
      <main className="adm-wrap adm-main">
        <p className="crumbs">
          <Link href="/admin/makleri">← Všichni makléři</Link>
        </p>
        {ulozeno ? (
          <p className="form-msg" data-kind="ok" role="status" style={{ marginBottom: 16 }}>
            Účet založen. Předejte makléři e-mail a úvodní heslo; přihlásí se na /admin.
          </p>
        ) : null}
        <div className="adm-head">
          <h1>{u ? u.name : "Nový makléř"}</h1>
          {u ? (
            <Link className="link-arrow" href={`/admin?makler=${u.id}`}>
              Jeho inzeráty
            </Link>
          ) : null}
        </div>
        <div className="adm-edit">
          <UserForm u={u ?? {}} others={others} isSelf={u?.id === me.id} levels={allLevels()} />
          {u ? (
            <aside className="adm-side">
              <ResetPasswordForm id={u.id} />
            </aside>
          ) : null}
        </div>
      </main>
    </>
  );
}
