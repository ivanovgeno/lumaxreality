/* Who may do what. Shared by the server and the browser.
   owner = the head of the office; admin = manages everything too, but cannot touch an owner's account; broker = own listings only */
export type Role = "owner" | "admin" | "broker";
export const ROLES: Record<Role, string> = { owner: "Majitel", admin: "Admin", broker: "Makléř" };

/** Manages the whole office: the owner and the admin alike. */
export const isOwner = (u: { role: Role }) => u.role === "owner" || u.role === "admin";

/** An owner's account, password and two-step sign-in are changed only by an owner. */
export const canManageUser = (me: { role: Role }, u: { role: Role }) => me.role === "owner" || (me.role === "admin" && u.role !== "owner");
