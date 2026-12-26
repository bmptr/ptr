-- Smart Safety Management System: Multi-Organization + Hybrid Cloud schema
-- Run in Supabase SQL Editor using a trusted project owner account.
create extension if not exists pgcrypto;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text unique,
  organization_type text not null default 'hotel',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'employee' check (role in
    ('platform_admin','org_admin','safety_manager','safety_officer','department_head','engineering','security','employee','management')),
  department text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (organization_id,user_id)
);

create table if not exists public.safety_records (
  id uuid primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  module text not null check (module in
    ('incidents','inspections','risks','emergency','training','ppe','capa','health','documents','reports','assets')),
  title text not null,
  department text,
  date date,
  owner text,
  status text not null default 'เปิดงาน',
  description text,
  risk text,
  due_date date,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists safety_records_org_module_idx on public.safety_records(organization_id,module);
create index if not exists safety_records_org_updated_idx on public.safety_records(organization_id,updated_at desc);

create or replace function public.is_org_member(target_org uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.organization_members m where m.organization_id=target_org and m.user_id=auth.uid() and m.is_active=true); $$;

create or replace function public.has_org_role(target_org uuid, allowed text[])
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.organization_members m where m.organization_id=target_org and m.user_id=auth.uid() and m.is_active=true and (m.role=any(allowed) or m.role='platform_admin')); $$;

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.safety_records enable row level security;

drop policy if exists "members can view their organizations" on public.organizations;
create policy "members can view their organizations" on public.organizations for select to authenticated
using (public.is_org_member(id));

drop policy if exists "members can view organization membership" on public.organization_members;
create policy "members can view organization membership" on public.organization_members for select to authenticated
using (public.is_org_member(organization_id));

drop policy if exists "admins manage membership" on public.organization_members;
create policy "admins manage membership" on public.organization_members for all to authenticated
using (public.has_org_role(organization_id,array['org_admin']))
with check (public.has_org_role(organization_id,array['org_admin']));

drop policy if exists "members read safety records" on public.safety_records;
create policy "members read safety records" on public.safety_records for select to authenticated
using (public.is_org_member(organization_id));

drop policy if exists "authorized roles create safety records" on public.safety_records;
create policy "authorized roles create safety records" on public.safety_records for insert to authenticated
with check (public.is_org_member(organization_id));

drop policy if exists "authorized roles update safety records" on public.safety_records;
create policy "authorized roles update safety records" on public.safety_records for update to authenticated
using (public.has_org_role(organization_id,array['org_admin','safety_manager','safety_officer','department_head','engineering','security','employee','management']))
with check (public.is_org_member(organization_id));

drop policy if exists "admins delete safety records" on public.safety_records;
create policy "admins delete safety records" on public.safety_records for delete to authenticated
using (public.has_org_role(organization_id,array['org_admin','safety_manager']));

-- Realtime: enable table publication if not already present.
do $$ begin
  alter publication supabase_realtime add table public.safety_records;
exception when duplicate_object then null;
when undefined_object then null;
end $$;

-- Bootstrap example (run after creating a user in Supabase Auth).
-- 1) Insert an organization and copy its UUID.
-- insert into public.organizations(name,code) values ('โรงแรมตัวอย่าง','HOTEL-001') returning id;
-- 2) Add your Auth user as org_admin (replace UUID values).
-- insert into public.organization_members(organization_id,user_id,role)
-- values ('ORG_UUID','AUTH_USER_UUID','org_admin');

-- IMPORTANT:
-- For production, implement invitation/admin provisioning through a trusted server or Edge Function.
-- Review policies, role permissions, audit logs, retention, backups, and data residency with your security team.
