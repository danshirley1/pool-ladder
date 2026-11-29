"use client";

import { Search } from "lucide-react";
import { useActionState, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/board/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  ROLE_BLOCK_MESSAGES,
  roleChangeBlock,
  type AdminUserRow,
  type UserRole,
} from "@/server/admin/user-rules";
import { setRoleAction, type RoleState } from "./actions";
import { filterUsers, otherRoles, ROLE_ACTION, ROLE_LABEL, signInText, userLabel } from "./view";

const initial: RoleState = { error: null, changed: null };

function RoleBadge({ role }: { role: UserRole }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        role === "super_admin" && "border-brass bg-brass text-felt-dark",
        role === "staff" && "border-brass/60 text-brass",
        role === "none" && "border-cream/20 text-cream/60",
      )}
    >
      {ROLE_LABEL[role]}
    </Badge>
  );
}

function PlayerInfo({ r }: { r: AdminUserRow }) {
  if (!r.player) return <span className="text-muted-foreground">Not on the ladder</span>;
  return (
    <span>
      <span className="font-display font-bold text-brass tabular-nums">#{r.player.position}</span>{" "}
      <span className={r.player.active ? "" : "text-muted-foreground"}>
        {r.player.active ? "Active" : "Inactive"}
      </span>
    </span>
  );
}

const DESCRIPTION: Record<UserRole, (name: string) => string> = {
  super_admin: (n) =>
    `${n} will be able to manage users and roles, as well as everything staff can do.`,
  staff: (n) =>
    `${n} will be able to use the staff area (players and results), but not manage users.`,
  none: (n) =>
    `${n} loses access to the staff area. Their account, player and results are not affected.`,
};

/** One role-change button with its confirm dialog, or a disabled button when the change is refused. */
function RoleChange({ r, to, blocked }: { r: AdminUserRow; to: UserRole; blocked: boolean }) {
  const [state, action, pending] = useActionState(setRoleAction, initial);
  const [open, setOpen] = useState(false);
  const name = userLabel(r);

  useEffect(() => {
    if (state.changed) toast.success(`${name} is now ${ROLE_LABEL[state.changed as UserRole]}`);
  }, [state.changed, name]);

  const destructive = to === "none" || (r.role === "super_admin" && to === "staff");
  const buttonClass = cn(
    "h-11 w-full justify-center whitespace-nowrap md:h-9",
    destructive &&
      "border-destructive/60 text-destructive hover:bg-destructive/15 hover:text-destructive",
  );

  if (blocked) {
    return (
      <Button size="sm" variant="outline" disabled className={buttonClass}>
        {ROLE_ACTION[to]}
      </Button>
    );
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button size="sm" variant="outline" className={buttonClass}>
          {ROLE_ACTION[to]}
        </Button>
      }
      title={`${ROLE_ACTION[to]}: ${name}?`}
      description={DESCRIPTION[to](name)}
      action={action}
      fields={{ userId: r.userId, role: to }}
      confirmLabel={ROLE_ACTION[to]}
      pendingLabel="Saving…"
      pending={pending}
      error={state.error}
      destructive={destructive}
    />
  );
}

/**
 * The role buttons for one person, stacked. A refused change shows a disabled button, with the
 * reason once for the row. When every change is refused (your own super-admin role), just the note.
 */
function RoleActions({
  r,
  actorUserId,
  all,
}: {
  r: AdminUserRow;
  actorUserId: string;
  all: AdminUserRow[];
}) {
  const options = otherRoles(r.role).map((to) => ({
    to,
    block: roleChangeBlock(actorUserId, r.userId, to, all),
  }));
  const reasons = [
    ...new Set(options.flatMap((o) => (o.block ? [ROLE_BLOCK_MESSAGES[o.block]] : []))),
  ];
  const allBlocked = options.every((o) => o.block);

  if (allBlocked) {
    return (
      <p className="max-w-56 text-xs whitespace-normal text-muted-foreground">
        {reasons.join(" ")}
      </p>
    );
  }
  return (
    <div className="flex w-full flex-col gap-2 md:w-44">
      {options.map((o) => (
        <RoleChange key={o.to} r={r} to={o.to} blocked={!!o.block} />
      ))}
      {reasons.length > 0 && (
        <p className="text-xs whitespace-normal text-muted-foreground">{reasons.join(" ")}</p>
      )}
    </div>
  );
}

export function UserList({ rows, actorUserId }: { rows: AdminUserRow[]; actorUserId: string }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => filterUsers(rows, q), [rows, q]);

  if (rows.length === 0) {
    return (
      <Empty className="border border-brass/30 bg-felt-dark/40 p-5">
        <EmptyDescription className="text-cream/80">
          No accounts yet. People appear here once they&apos;ve logged in.
        </EmptyDescription>
      </Empty>
    );
  }

  return (
    <div className="space-y-3">
      <label className="relative block">
        <span className="sr-only">Search by name or email</span>
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brass/80"
        />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or email…"
          className="h-11 bg-felt-dark pl-9"
        />
      </label>

      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">No one matches “{q}”.</p>
      ) : (
        <>
          {/* Phones: cards. Keys include the role so a changed row remounts with fresh dialogs. */}
          <ul className="space-y-2 md:hidden">
            {shown.map((r) => (
              <li key={`${r.userId}-${r.role}`}>
                <Card
                  size="sm"
                  className="gap-2 border border-cream/10 bg-felt-dark/50 px-4 ring-0"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold break-words">{userLabel(r)}</p>
                      {r.player && r.email && (
                        <p className="text-xs break-all text-muted-foreground">{r.email}</p>
                      )}
                    </div>
                    <span className="flex flex-wrap gap-1">
                      <RoleBadge role={r.role} />
                      {r.banned && (
                        <Badge
                          variant="outline"
                          className="border-destructive/60 bg-destructive/15 text-destructive"
                        >
                          Banned
                        </Badge>
                      )}
                    </span>
                  </div>
                  <p className="text-sm">
                    <PlayerInfo r={r} />
                  </p>
                  <p className="text-xs text-muted-foreground">{signInText(r.lastSignInAt)}</p>
                  <RoleActions r={r} actorUserId={actorUserId} all={rows} />
                </Card>
              </li>
            ))}
          </ul>

          {/* md and up: a table. */}
          <Card className="hidden overflow-hidden bg-felt-dark/60 py-0 ring-brass/30 md:flex">
            <Table>
              <caption className="sr-only">All accounts and their staff roles</caption>
              <TableHeader>
                <TableRow className="border-brass/40 hover:bg-transparent">
                  {["Person", "Role", "Ladder", "Change role"].map((h) => (
                    <TableHead
                      key={h}
                      scope="col"
                      className={cn(
                        "text-xs font-semibold tracking-wide text-brass uppercase",
                        h === "Change role" && "w-48 min-w-48",
                      )}
                    >
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((r) => (
                  <TableRow
                    key={`${r.userId}-${r.role}`}
                    className="border-cream/10 align-top hover:bg-felt-light/30"
                  >
                    <TableHead
                      scope="row"
                      className="h-auto py-3 font-medium whitespace-normal text-inherit"
                    >
                      <span className="block">{userLabel(r)}</span>
                      {r.player && r.email && (
                        <span className="block text-xs font-normal break-all text-muted-foreground">
                          {r.email}
                        </span>
                      )}
                      <span className="mt-1 block text-xs font-normal text-muted-foreground">
                        {signInText(r.lastSignInAt)}
                      </span>
                    </TableHead>
                    <TableCell className="py-3">
                      <span className="flex flex-wrap gap-1">
                        <RoleBadge role={r.role} />
                        {r.banned && (
                          <Badge
                            variant="outline"
                            className="border-destructive/60 bg-destructive/15 text-destructive"
                          >
                            Banned
                          </Badge>
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="py-3">
                      <PlayerInfo r={r} />
                    </TableCell>
                    <TableCell className="w-48 min-w-48 py-3 whitespace-normal">
                      <RoleActions r={r} actorUserId={actorUserId} all={rows} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
