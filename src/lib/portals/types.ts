import type { Listing } from "../listings";
import type { ExportState, PortalKey } from "../codebook";

export type SyncResult = {
  state: ExportState;
  remoteId?: string | null;
  message?: string;
  /** What was (or would have been) sent, kept for the admin so a broker can see exactly what the portal receives. */
  payload?: unknown;
};

export interface PortalAdapter {
  key: PortalKey;
  /** push portals talk to an API; feed portals are pulled by the portal from /feeds/… */
  kind: "push" | "feed";
  /** true when credentials/URLs are configured; otherwise the adapter runs in dry-run mode */
  configured(): boolean;
  /** remoteId: the number the portal gave the listing the last time */
  upsert(listing: Listing, remoteId?: string | null): Promise<SyncResult>;
  remove(listing: Listing, remoteId: string | null): Promise<SyncResult>;
}
