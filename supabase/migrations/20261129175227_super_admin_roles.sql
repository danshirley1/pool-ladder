-- Super admins (docs/proposals/user-management.md, approved by Dan 2026-11-29).
-- A super admin is a staff member with role 'super_admin'. Existing staff stay 'staff'.

create type public.staff_role as enum ('staff', 'super_admin');

alter table public.staff_members
  add column role public.staff_role not null default 'staff';

-- Who did what in user management. Server-only: RLS on, no policies, no client grants.
create table public.admin_audit (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users (id) on delete set null,
  action text not null,
  target_user_id uuid references auth.users (id) on delete set null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.admin_audit enable row level security;
revoke all on public.admin_audit from anon, authenticated;

-- Grant, change or remove a staff role ('none' removes the staff row).
-- Only a super admin may call it (checked here, not just in the app). A super admin can't demote
-- themselves, and the last super admin can't be demoted. Serialised with an advisory lock so two
-- concurrent demotions can't both pass the "another super admin exists" check.
create or replace function public.set_staff_role(p_actor uuid, p_target uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_from text;
begin
  if p_role is null or p_role not in ('none', 'staff', 'super_admin') then
    raise exception 'invalid_role';
  end if;

  perform pg_advisory_xact_lock(hashtext('hpt_staff_roles'));

  if not exists (
    select 1 from public.staff_members
    where user_id = p_actor and role = 'super_admin'
  ) then
    raise exception 'not_super_admin';
  end if;

  if p_target = p_actor and p_role <> 'super_admin' then
    raise exception 'cannot_demote_self';
  end if;

  select role::text into v_from from public.staff_members where user_id = p_target;

  if v_from = 'super_admin' and p_role <> 'super_admin' and not exists (
    select 1 from public.staff_members
    where role = 'super_admin' and user_id <> p_target
  ) then
    raise exception 'last_super_admin';
  end if;

  if p_role = 'none' then
    delete from public.staff_members where user_id = p_target;
  else
    insert into public.staff_members (user_id, role)
    values (p_target, p_role::public.staff_role)
    on conflict (user_id) do update set role = excluded.role;
  end if;

  insert into public.admin_audit (actor_user_id, action, target_user_id, detail)
  values (
    p_actor,
    'set_role',
    p_target,
    jsonb_build_object('from', coalesce(v_from, 'none'), 'to', p_role)
  );
end;
$$;

revoke execute on function public.set_staff_role(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.set_staff_role(uuid, uuid, text) to service_role;
