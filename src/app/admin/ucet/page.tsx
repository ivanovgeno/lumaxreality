import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { AdminNav } from "../AdminNav";
import { OwnPasswordForm, OwnProfileForm } from "../makleri/UserForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Můj účet · Administrace", robots: { index: false } };

export default async function Ucet() {
  const me = await requireUser();
  return (
    <>
      <AdminNav active="ucet" user={me} />
      <main className="adm-wrap adm-main">
        <div className="adm-head">
          <h1>Můj účet</h1>
        </div>
        <div className="adm-edit">
          <OwnProfileForm u={me} />
          <aside className="adm-side">
            <OwnPasswordForm />
          </aside>
        </div>
      </main>
    </>
  );
}
