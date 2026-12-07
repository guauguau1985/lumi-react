-- DRAFT FOR A SEPARATE TEST PROJECT ONLY. Do not apply to production.
-- Explicit authorization is provisioned by a trusted administrator AFTER
-- verification of the responsible adult. No client can grant authorization.
-- Pending: verified parent workflow, privacy review, integration tests,
-- deep server-side snapshot validation and retention policy.
begin;
create table public.adaptive_authorizations (
  student_id uuid primary key references auth.users(id) on delete cascade,
  authorized_at timestamptz not null default now(),
  revoked_at timestamptz,
  check (revoked_at is null or revoked_at >= authorized_at)
);
alter table public.adaptive_authorizations enable row level security;
revoke all on public.adaptive_authorizations from public, anon, authenticated;
grant select, insert, update, delete on public.adaptive_authorizations to service_role;

create table public.adaptive_snapshots (
  student_id uuid primary key references public.adaptive_authorizations(student_id) on delete cascade,
  revision bigint not null default 1 check (revision >= 1),
  snapshot jsonb not null,
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(snapshot) = 'object' and snapshot->'version' = '1'::jsonb),
  check (jsonb_typeof(snapshot->'state') = 'object'),
  check (octet_length(snapshot::text) <= 32768)
);
alter table public.adaptive_snapshots enable row level security;
revoke all on public.adaptive_snapshots from public, anon, authenticated;
grant select, insert, update, delete on public.adaptive_snapshots to service_role;

-- This endpoint deliberately returns no data without explicit authorization.
-- It never trusts a user ID provided by the client.
create function public.adaptive_read_snapshot()
returns table (revision bigint, snapshot jsonb)
language plpgsql security definer set search_path = ''
as $$
declare student uuid := auth.uid();
begin
  if student is null or not exists (
    select 1 from public.adaptive_authorizations a
    where a.student_id = student and a.revoked_at is null
  ) then raise exception 'Authorization required' using errcode = '42501'; end if;
  return query select s.revision, s.snapshot from public.adaptive_snapshots s
    where s.student_id = student;
end;
$$;
revoke all on function public.adaptive_read_snapshot() from public, anon, authenticated;
grant execute on function public.adaptive_read_snapshot() to authenticated;

-- Client writes remain intentionally disabled: server-side schema validation
-- and the verified authorization/revocation workflow must be completed first.
-- This draft offers no client insert/update policy.

create function public.adaptive_purge_on_revoke()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.revoked_at is not null then
    delete from public.adaptive_snapshots where student_id = new.student_id;
  end if;
  return new;
end;
$$;
revoke all on function public.adaptive_purge_on_revoke() from public, anon, authenticated;
create trigger adaptive_purge_revoked_snapshot
after update of revoked_at on public.adaptive_authorizations
for each row execute function public.adaptive_purge_on_revoke();
commit;
