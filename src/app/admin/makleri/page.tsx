import type { Metadata } from "next";
import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { canManageUser, ROLES, type Role } from "@/lib/roles";
import { allLevels, allUsers, paperWarnings } from "@/lib/users";
import { twoFactorOn } from "@/lib/totp";
import { getContent } from "@/lib/content";
import { teamRows } from "@/lib/team";
import { PeopleForm, TeamPhotoForm } from "../web/WebForms";
import { LevelsEditor } from "./UserForms";
import { AdminNav } from "../AdminNav";
import { IconPlus } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tým a účty · Administrace", robots: { index: false } };

const MAIN: { role: Role; text: string }[] = [
  { role: "owner", text: "Rozhoduje o všem, i o účtu admina." },
  { role: "admin", text: "Spravuje stejné části jako majitel. Účet majitele měnit nemůže." },
];

export default async function Makleri() {
  const me = await requireOwner();
  const users = allUsers();
  return (
    <>
      <AdminNav active="makleri" user={me} />
      <main className="adm-wrap adm-main">
        <div className="adm-head">
          <h1>Tým a účty</h1>
          <Link className="btn btn-gold" href="/admin/makleri/novy">
            <IconPlus /> Přidat makléře s přihlášením
          </Link>
        </div>
        <nav className="adm-tabs adm-tabs-page" aria-label="Části stránky">
          <a href="#lide">Náš tým na webu</a>
          <a href="#tym">Společná fotka</a>
          <a href="#hlavni-h">Přihlášení do administrace</a>
          <a href="#urovne-h">Podíly z provize</a>
        </nav>

        <div className="adm-editor">
          <PeopleForm initial={teamRows()} />
          <TeamPhotoForm initial={getContent("team")} />
        </div>

        <section className="adm-sec" aria-labelledby="hlavni-h">
          <h2 id="hlavni-h">Přihlášení do administrace: hlavní účty</h2>
          <ul className="adm-main-accounts">
            {MAIN.map(({ role, text }) => {
              const who = users.filter((u) => u.role === role && u.active);
              return (
                <li key={role}>
                  <h3>{ROLES[role]}</h3>
                  <p className="adm-hint">{text}</p>
                  {who.map((u) => (
                    <div key={u.id} className="adm-account">
                      {u.photo_url ? <img src={u.photo_url} alt="" className="adm-avatar" /> : <span className="adm-noimg adm-avatar" />}
                      <div>
                        <strong>{u.name}</strong>
                        <span>{u.email}</span>
                        <span>{twoFactorOn(u.id) ? "Dvoufázové ověření zapnuté" : "Přihlašuje se jen heslem"}</span>
                      </div>
                      {canManageUser(me, u) ? (
                        <Link className="btn btn-line adm-sm" href={`/admin/makleri/${u.id}`} aria-label={`Upravit účet ${u.name}`}>
                          Upravit
                        </Link>
                      ) : null}
                    </div>
                  ))}
                  {!who.length ? (
                    <Link className="btn btn-gold adm-sm" href={`/admin/makleri/novy?role=${role}`}>
                      <IconPlus /> Založit účet {role === "admin" ? "admina" : "majitele"}
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="adm-sec" aria-labelledby="vsichni-h">
          <h2 id="vsichni-h">Všichni s přihlášením</h2>
          <p className="adm-hint">Jen lidé, kteří se sem přihlašují. Celý tým, i bez přihlášení, je nahoře v části Náš tým na webu.</p>
          <div className="adm-table-wrap">
            <table className="adm-table adm-cards tnum">
              <thead>
                <tr>
                  <th scope="col">Jméno</th>
                  <th scope="col">Kontakt</th>
                  <th scope="col">Role</th>
                  <th scope="col">Úroveň a podíl</th>
                  <th scope="col">Inzeráty</th>
                  <th scope="col">Účet</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td data-l="">
                      <Link href={`/admin/makleri/${u.id}`} className="adm-title">
                        {u.photo_url ? <img src={u.photo_url} alt="" className="adm-avatar" /> : <span className="adm-noimg adm-avatar" />}
                        <span>
                          {u.name}
                          <small>{u.title}</small>
                        </span>
                      </Link>
                    </td>
                    <td data-l="Kontakt">
                      <span>
                        {u.email}
                        {u.phone ? <small>{u.phone}</small> : null}
                      </span>
                    </td>
                    <td data-l="Role">
                      <span>
                        {ROLES[u.role]}
                        <small>{twoFactorOn(u.id) ? "Dvoufázové ověření" : "Jen heslo"}</small>
                      </span>
                    </td>
                    <td data-l="Podíl">
                      {u.level_name ?? "Individuální"} · {u.commission_share} %
                    </td>
                    <td data-l="Aktivní inzeráty">
                      <Link href={`/admin/inzeraty?makler=${u.id}`}>{u.listings}</Link>
                    </td>
                    <td data-l="Účet">
                      <span>
                        <span className="adm-status" data-status={u.active ? "active" : "archived"}>
                          {u.active ? "Aktivní" : "Vypnutý"}
                        </span>
                        {u.active && !u.public ? <small>Na webu skrytý</small> : null}
                        {u.active
                          ? paperWarnings(u).map((w) => (
                              <span key={w} className="adm-paperwarn">
                                {w}
                              </span>
                            ))
                          : null}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="adm-hint">Účet makléře, který odešel, vypněte a jeho inzeráty převeďte na kolegu. Nic se tím nesmaže.</p>
        </section>

        <section className="adm-sec adm-levels-sec" aria-labelledby="urovne-h">
          <h2 id="urovne-h">Úrovně a podíly z provize</h2>
          <p className="adm-hint">
            Kolik procent z čisté provize dostane makléř na dané úrovni. Změna platí pro nové obchody, zapsané se nepřepočítají. Výjimku nastavíte
            v účtu makléře jako individuální podíl.
          </p>
          <LevelsEditor levels={allLevels()} />
        </section>
      </main>
    </>
  );
}
