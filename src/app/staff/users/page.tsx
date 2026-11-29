import type { Metadata } from "next";
import { FeltPage, FormError } from "@/components/felt";
import { Badge } from "@/components/ui/badge";
import { createAdminClient } from "@/lib/supabase/server";
import type { AdminUserRow } from "@/server/admin/user-rules";
import { listUsers } from "@/server/admin/users";
import { superAdminPageGuard } from "../guard";
import { UserList } from "./user-list";

export const metadata: Metadata = { title: "Users · Staff · Hove Park Tavern Ladder" };
// Reads the session/DB per request: never prerender.
export const dynamic = "force-dynamic";

/** Super admins only: everyone with an account, and their staff roles. */
export default async function StaffUsersPage() {
  const actor = await superAdminPageGuard("/staff/users");

  let rows: AdminUserRow[] | null = null;
  try {
    // auth.admin.listUsers needs the secret key, so this uses the admin client.
    rows = await listUsers(createAdminClient(), actor);
  } catch (e) {
    console.error("[staff] couldn't load users", e);
  }

  return (
    <FeltPage
      title="Users"
      intro="Everyone with an account. Super admins can give or remove staff access here."
      width="lg"
    >
      {!rows ? (
        <FormError>Couldn&apos;t load users. Try again in a moment.</FormError>
      ) : (
        <>
          <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="secondary">{rows.length}</Badge>
            {rows.length === 1 ? "account" : "accounts"}
          </p>
          <UserList rows={rows} actorUserId={actor.userId} />
        </>
      )}
    </FeltPage>
  );
}
