import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import type { Database } from "@/lib/supabase/database.types";

const LOCAL_DB_URL =
  process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export function adminClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}

/** Empty every app table and local auth users. */
export async function wipe() {
  const client = new pg.Client({ connectionString: LOCAL_DB_URL });
  await client.connect();
  try {
    await client.query(
      `truncate public.notifications, public.ladder_events, public.position_snapshots,
         public.matches, public.challenges, public.players, public.staff_members,
         public.prize_cycles restart identity cascade;
       delete from auth.users;`,
    );
  } finally {
    await client.end();
  }
}

export async function createAuthUser(db: ReturnType<typeof adminClient>, email: string) {
  const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  return data.user.id;
}
