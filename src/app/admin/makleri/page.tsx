import type { Metadata } from "next";
import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { allLevels, allUsers, paperWarnings } from "@/lib/users";
import { twoFactorOn } from "@/lib/totp";
import { LevelsEditor } from "./UserForms";
import { AdminNav } from "../AdminNav";
import { IconPlus } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Makléři · Administrace", robots: { index: false } };

export default async function Makleri() {
  const me = await requireOwner();
  const users = allUsers();
  return (
    <>
      <AdminNav active="makleri" user={me} />
      <main className="adm-wrap adm-main">
        <div className="adm-head">
          <h1>Makléři</h1>
          <div className="adm-inline-row">
            <Link className="btn btn-line" href="/admin/zaznam">
              Záznam změn
            </Link>
            <Link className="btn btn-gold" href="/admin/makleri/novy">
              <IconPlus /> Přidat makléře
            </Link>
          </div>
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table tnum">
            <thead>
              <tr>
                <th scope="col">Makléř</th>
                <th scope="col">Kontakt</th>
                <th scope="col">Role</th>
                <th scope="col">Úroveň a podíl</th>
                <th scope="col" className="c">
                  Aktivní inzeráty
                </th>
                <th scope="col">Účet</th>
                <th scope="col">
                  <span className="sr-only">Úpravy</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <Link href={`/admin/makleri/${u.id}`} className="adm-title">
                      {u.photo_url ? <img src={u.photo_url} alt="" className="adm-avatar" /> : <span className="adm-noimg adm-avatar" />}
                      <span>
                        {u.name}
                        <small>{u.title}</small>
                      </span>
                    </Link>
                  </td>
                  <td>
                    {u.email}
                    <br />
                    <span className="adm-hint">{u.phone}</span>
                  </td>
                  <td>
                    {u.role === "owner" ? "Majitel" : "Makléř"}
                    <br />
                    <span className="adm-hint">{twoFactorOn(u.id) ? "Dvoufázové ověření" : "Jen heslo"}</span>
                  </td>
                  <td className="tnum">
                    {u.level_name ?? "Individuální"} · {u.commission_share} %
                  </td>
                  <td className="c">
                    <Link href={`/admin?makler=${u.id}`}>{u.listings}</Link>
                  </td>
                  <td>
                    <span className="adm-status" data-status={u.active ? "active" : "archived"}>
                      {u.active ? "Aktivní" : "Vypnutý"}
                    </span>
                    {u.active && !u.public ? <span className="adm-hint"> · skrytý na webu</span> : null}
                    {u.active
                      ? paperWarnings(u).map((w) => (
                          <span key={w} className="adm-paperwarn">
                            {w}
                          </span>
                        ))
                      : null}
                  </td>
                  <td className="r">
                    <Link className="btn btn-line btn-sm" href={`/admin/makleri/${u.id}`}>
                      Upravit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <section className="adm-sec adm-levels-sec" aria-labelledby="urovne-h">
          <h2 id="urovne-h">Úrovně a podíly z provize</h2>
          <p className="adm-hint">
            Kolik procent z čisté provize dostane makléř na dané úrovni. Zbytek zůstává kanceláři. Změna platí pro nové obchody všech makléřů na
            úrovni; zapsané obchody se nepřepočítají. Výjimku nastavíte makléři v jeho profilu jako individuální podíl.
          </p>
          <LevelsEditor levels={allLevels()} />
        </section>
        <p className="adm-hint" style={{ marginTop: 16 }}>
          Makléř vidí a upravuje jen své inzeráty a poptávky k nim. Majitel vidí všechno, přiděluje inzeráty a zakládá účty. Účet
          makléře, který odešel, vypněte a jeho inzeráty převeďte na kolegu; nic se tím nesmaže.
        </p>
      </main>
    </>
  );
}
