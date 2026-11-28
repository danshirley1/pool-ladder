"use server";

import { redirect } from "next/navigation";
import { createUserClient } from "@/lib/supabase/server";

export async function logout() {
  try {
    const supabase = await createUserClient();
    await supabase.auth.signOut();
  } catch {
    // Still send them home; middleware clears a dead session on the next request.
  }
  redirect("/");
}
