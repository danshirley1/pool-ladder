# Proposal: super admins and user management

Status: approved in principle by Dan (2026-11-29). Grok splits this into tasks; Claude builds them.
The migration is described here, not written.

## Decisions (Dan)

- **Role model:** add a role to `staff_members`: `'staff' | 'super_admin'`. A super admin is also
  staff (sees `/staff` as today).
- **Remove = deactivate:** block login, mark their player inactive, keep all history. Reversible.
- **New users:** email invite, grant/remove roles, and edit details (name, email, resend login link).
- Super admins only for all of the above.

## Schema (one new migration, e.g. `npm run db:new super_admin_roles`)

1. `create type public.staff_role as enum ('staff', 'super_admin');`
2. `alter table public.staff_members add column role public.staff_role not null default 'staff';`
   Existing rows stay staff.
3. `public.is_super_admin()`: `security definer` SQL function, the same shape as `is_staff()`
   (`select exists (... where user_id = auth.uid() and role = 'super_admin')`).
4. RLS: there are no new client policies. The existing "staff see own membership" policy now also
   exposes the caller's own `role`, which the header and guards need. Every write still goes through the server with the secret key.
5. Optional, recommended: an `admin_audit` table
   (`id, actor_user_id, action text, target_user_id, detail jsonb, created_at`) with RLS on and no
   client access, written by every admin action.
6. `npm run db:types` afterwards.

Bootstrap the first super admin with SQL, like staff today (README "Staff bootstrap"):
`insert into public.staff_members (user_id, role) select id, 'super_admin' from auth.users where email = '…' on conflict (user_id) do update set role = 'super_admin';`

## Server

- `requireSuperAdminAction()` / `superAdminPageGuard(path)`, next to the staff equivalents
  (`src/app/staff/guard.ts`, `src/server/auth/*`). Non-super-admins get a 404, as `/staff` does.
- `src/server/admin/users.ts`, built on a store interface for tests, like `ConfirmStore`:
  - `listUsers()`: `auth.admin.listUsers` (paginated) joined to `players` (by `user_id`) and
    `staff_members`. Fields: email, created, last sign-in, banned, player name/position/active,
    role (none/staff/super_admin).
  - `inviteUser({ email, displayName? })`: `auth.admin.inviteUserByEmail` with redirect
    `/auth/callback?next=/join`. If `displayName` is given, the player is created the first time
    they join, with that name pre-filled (pass it via user metadata). No player row is created
    before they accept.
  - `setRole(userId, 'none' | 'staff' | 'super_admin')`: upsert or delete in `staff_members`.
    Guard: you can't demote yourself or remove the last super admin.
  - `updateUser(userId, { email?, displayName? })`: `auth.admin.updateUserById` for email;
    `players.display_name` for the name (same validation as join).
  - `resendLogin(email)`: magic link via the existing login path, respecting the existing rate limit.
  - `deactivateUser(userId)` / `reactivateUser(userId)`: `auth.admin.updateUserById({ ban_duration })`
    ("876000h" to ban, "none" to lift) plus `players.active = false/true` via the existing
    `setPlayerActive`. Guard: not yourself, not the last super admin. Open challenges: same handling
    as staff marking a player inactive today.
  - Every action writes `admin_audit` (if adopted) and maps errors through `LadderError`/`fail()`.
- Pure helpers with Vitest tests: row merge/sort, the last-super-admin and self guards, and
  input validation (zod).

## Screens (super admins only)

- `/staff/users`: the list (Table on md+, Cards on phones), searchable by name or email, with
  role/status badges. A "Users" pill appears in the staff sub-nav and a card on the staff
  dashboard, both only for super admins.
- `/staff/users/new`: invite form (email, optional ladder name, optional role).
- `/staff/users/[id]`: edit name and email, change role, resend login link, deactivate/reactivate.
  The deactivate and role-down actions go in `ConfirmDialog`.
- The UI follows `docs/UI.md`: felt form kit, toasts, Empty and loading states.

## Not in scope

- Hard delete or anonymisation (deactivate only, per Dan).
- Managed (no-login) players. These stay on `/staff/players`.
- Production bootstrap. Dan runs the SQL in the Supabase dashboard.

## Suggested task split

1. Migration and types, `is_super_admin`, guards, header/sub-nav awareness (no screens).
2. Server service, store interface and tests (list, setRole, guards).
3. `/staff/users` list and role changes.
4. Invite and edit (name/email/resend).
5. Deactivate/reactivate, audit log, and docs (README bootstrap, docs/UI.md).
