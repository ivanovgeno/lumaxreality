import { isOwner, ROLES } from "@/lib/roles";
import type { User } from "@/lib/users";
import { db } from "@/lib/db";
import { countOpenLeads } from "@/lib/leads";
import { AdminMenu, type MenuGroup, type Section } from "./AdminMenu";

const portalErrors = () =>
  (db().prepare("SELECT COUNT(DISTINCT listing_id) AS n FROM portal_exports WHERE state = 'error'").get() as { n: number }).n;

/** The menu of the administration. A broker sees only what is theirs. */
export function AdminNav({ active, user }: { active: Section; user: User }) {
  const owner = isOwner(user);
  const groups: MenuGroup[] = [
    {
      items: [
        { key: "prehled", href: "/admin", label: "Přehled" },
        { key: "inzeraty", href: "/admin/inzeraty", label: owner ? "Inzeráty" : "Moje inzeráty" },
        { key: "poptavky", href: "/admin/poptavky", label: "Poptávky", count: countOpenLeads(owner ? undefined : user.id) },
        { key: "vykon", href: "/admin/vykon", label: owner ? "Výkon a provize" : "Můj výkon" },
      ],
    },
  ];
  if (owner)
    groups.push({
      title: "Správa",
      items: [
        { key: "makleri", href: "/admin/makleri", label: "Tým a účty" },
        { key: "web", href: "/admin/web", label: "Obsah webu" },
        { key: "propojeni", href: "/admin/propojeni", label: "Propojení", count: portalErrors(), bad: true },
        { key: "zaznam", href: "/admin/zaznam", label: "Záznam změn" },
      ],
    });
  return <AdminMenu active={active} groups={groups} me={{ name: user.name, role: ROLES[user.role], photo: user.photo_url }} />;
}
