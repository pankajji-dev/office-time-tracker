-- Office Time Tracker - Supabase Schema (No Email Login Required)
-- Run this once in your Supabase Project -> SQL Editor

create table if not exists tt_workspaces (
  code text primary key,
  admin_pin text not null default '1234',
  office_name text not null default 'Design Office',
  lunch_start text not null default '12:30',
  lunch_end text not null default '13:40',
  created_at timestamptz not null default now()
);

create table if not exists tt_users (
  id text primary key,
  workspace_code text not null references tt_workspaces(code) on delete cascade,
  name text not null,
  department text not null default 'Design',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists tt_master_options (
  id uuid primary key default gen_random_uuid(),
  workspace_code text not null references tt_workspaces(code) on delete cascade,
  kind text not null, -- 'project' | 'nature_of_design' | 'subdesign' | 'non_project_type'
  parent_value text not null default '',
  label text not null,
  sort_order int not null default 0
);

create table if not exists tt_assigned_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_code text not null references tt_workspaces(code) on delete cascade,
  user_id text not null,
  user_name text not null,
  task_date text not null,
  from_time text not null,
  to_time text not null,
  target_minutes int not null default 60,
  category text not null default 'Project',
  project text not null default '',
  nature_of_design text not null default '',
  sub_design text not null default '',
  non_project_type text not null default '',
  nature_of_work text not null default '',
  comments text not null default '',
  status text not null default 'Pending', -- 'Pending' | 'In Progress' | 'Completed'
  started_at timestamptz,
  completed_at timestamptz,
  actual_seconds int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists tt_time_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_code text not null references tt_workspaces(code) on delete cascade,
  user_id text not null,
  user_name text not null,
  log_date text not null,
  entry_type text not null default 'task', -- 'task' | 'tea_break' | 'lunch_break'
  assigned_task_id text not null default '',
  category text not null default '',
  project text not null default '',
  nature_of_design text not null default '',
  sub_design text not null default '',
  non_project_type text not null default '',
  nature_of_work text not null default '',
  comments text not null default '',
  planned_minutes int not null default 0,
  start_time text not null,
  end_time text not null default '',
  duration_seconds int not null default 0,
  overtime_seconds int not null default 0,
  status text not null default 'Completed', -- 'Running' | 'Completed'
  created_at timestamptz not null default now()
);

-- Enable open access for anon key (Workspace + Admin PIN controls access in app)
alter table tt_workspaces enable row level security;
alter table tt_users enable row level security;
alter table tt_master_options enable row level security;
alter table tt_assigned_tasks enable row level security;
alter table tt_time_logs enable row level security;

drop policy if exists "tt_workspaces_all" on tt_workspaces;
create policy "tt_workspaces_all" on tt_workspaces for all using (true) with check (true);

drop policy if exists "tt_users_all" on tt_users;
create policy "tt_users_all" on tt_users for all using (true) with check (true);

drop policy if exists "tt_master_options_all" on tt_master_options;
create policy "tt_master_options_all" on tt_master_options for all using (true) with check (true);

drop policy if exists "tt_assigned_tasks_all" on tt_assigned_tasks;
create policy "tt_assigned_tasks_all" on tt_assigned_tasks for all using (true) with check (true);

drop policy if exists "tt_time_logs_all" on tt_time_logs;
create policy "tt_time_logs_all" on tt_time_logs for all using (true) with check (true);

-- Grant table access to anon & authenticated roles (required for sb_publishable keys)
grant usage on schema public to anon, authenticated;
grant all on table tt_workspaces, tt_users, tt_master_options, tt_assigned_tasks, tt_time_logs to anon, authenticated;
