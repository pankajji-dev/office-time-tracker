import { createClient } from '@supabase/supabase-js';
import {
  DEFAULT_PROJECTS,
  DEFAULT_NATURE_OF_DESIGN,
  DEFAULT_SUBDESIGN_MAP,
  DEFAULT_NON_PROJECT_TYPES,
  DEFAULT_WORKSPACE,
} from '../data/defaults';

const LS_STATE_KEY = 'tt_office_state_v1';
const LS_SB_CONFIG_KEY = 'tt_supabase_config_v1';
const LS_ACTIVE_USER_KEY = 'tt_active_user_id_v1';

let sbClient = null;
let sbClientKey = '';

export function getEnvSupabaseConfig() {
  const url = import.meta.env.VITE_SUPABASE_URL || '';
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  const workspaceCode = import.meta.env.VITE_WORKSPACE_CODE || 'OFFICE';
  if (url && anonKey) return { url, anonKey, workspaceCode };
  return null;
}

export function getSupabaseConfig() {
  try {
    const raw = localStorage.getItem(LS_SB_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.url && parsed?.anonKey) {
        return {
          url: parsed.url.trim(),
          anonKey: parsed.anonKey.trim(),
          workspaceCode: (parsed.workspaceCode || 'OFFICE').trim().toUpperCase(),
        };
      }
    }
  } catch {
    // ignore
  }
  return getEnvSupabaseConfig();
}

export function saveSupabaseConfig(cfg) {
  if (!cfg || !cfg.url || !cfg.anonKey) {
    localStorage.removeItem(LS_SB_CONFIG_KEY);
    sbClient = null;
    sbClientKey = '';
    return;
  }
  const clean = {
    url: cfg.url.trim(),
    anonKey: cfg.anonKey.trim(),
    workspaceCode: (cfg.workspaceCode || 'OFFICE').trim().toUpperCase(),
  };
  localStorage.setItem(LS_SB_CONFIG_KEY, JSON.stringify(clean));
  sbClient = null;
  sbClientKey = '';
}

export function getSupabaseClient() {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  const cacheKey = `${cfg.url}|${cfg.anonKey}`;
  if (sbClient && sbClientKey === cacheKey) return sbClient;
  sbClient = createClient(cfg.url, cfg.anonKey);
  sbClientKey = cacheKey;
  return sbClient;
}

export function getSavedUserId() {
  return localStorage.getItem(LS_ACTIVE_USER_KEY) || '';
}

export function saveActiveUserId(userId) {
  if (userId) localStorage.setItem(LS_ACTIVE_USER_KEY, userId);
  else localStorage.removeItem(LS_ACTIVE_USER_KEY);
}

export function createInitialState() {
  return {
    workspace: { ...DEFAULT_WORKSPACE },
    users: [
      {
        id: 'EMP001',
        name: 'Pankaj Kumar',
        department: 'Design',
        active: true,
        createdAt: new Date().toISOString(),
      },
    ],
    masters: {
      projects: [...DEFAULT_PROJECTS],
      natureOfDesign: [...DEFAULT_NATURE_OF_DESIGN],
      subDesignMap: JSON.parse(JSON.stringify(DEFAULT_SUBDESIGN_MAP)),
      nonProjectTypes: [...DEFAULT_NON_PROJECT_TYPES],
    },
    assignedTasks: [],
    timeLogs: [],
  };
}

export function loadLocalState() {
  try {
    const raw = localStorage.getItem(LS_STATE_KEY);
    if (!raw) {
      const init = createInitialState();
      localStorage.setItem(LS_STATE_KEY, JSON.stringify(init));
      return init;
    }
    const parsed = JSON.parse(raw);
    return {
      ...createInitialState(),
      ...parsed,
      workspace: { ...DEFAULT_WORKSPACE, ...(parsed.workspace || {}) },
      masters: {
        ...createInitialState().masters,
        ...(parsed.masters || {}),
      },
    };
  } catch {
    return createInitialState();
  }
}

export function saveLocalState(state) {
  localStorage.setItem(LS_STATE_KEY, JSON.stringify(state));
}

export function generateColleagueLink(userId) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('u', userId);
  const sb = getSupabaseConfig();
  const envSb = getEnvSupabaseConfig();
  // Only embed Supabase config in URL if not already baked into env
  if (sb && !envSb) {
    const payload = btoa(JSON.stringify(sb));
    url.searchParams.set('sb', payload);
  }
  return url.toString();
}

export function parseUrlBootstrap() {
  const params = new URLSearchParams(window.location.search);
  const u = params.get('u') || '';
  const admin = params.get('admin') === '1';
  const sbParam = params.get('sb');
  if (sbParam) {
    try {
      const decoded = JSON.parse(atob(sbParam));
      if (decoded?.url && decoded?.anonKey) {
        saveSupabaseConfig(decoded);
      }
    } catch {
      // ignore invalid sb param
    }
  }
  if (u) {
    saveActiveUserId(u);
  }
  return { urlUserId: u, urlAdmin: admin };
}

// --- Supabase Cloud Sync Functions ---

export async function testAndSeedSupabase(cfgOverride = null) {
  const cfg = cfgOverride || getSupabaseConfig();
  if (!cfg?.url || !cfg?.anonKey) throw new Error('Supabase URL and Anon Key are required.');
  const client = createClient(cfg.url.trim(), cfg.anonKey.trim());
  const code = (cfg.workspaceCode || 'OFFICE').trim().toUpperCase();

  // Check if workspace exists
  const { data: wsData, error: wsErr } = await client
    .from('tt_workspaces')
    .select('*')
    .eq('code', code)
    .maybeSingle();

  if (wsErr) throw new Error(wsErr.message);

  if (!wsData) {
    const local = loadLocalState();
    const { error: insWsErr } = await client.from('tt_workspaces').insert({
      code,
      admin_pin: local.workspace.adminPin || '1234',
      office_name: local.workspace.officeName || 'Design Office',
      lunch_start: local.workspace.lunchStart || '12:30',
      lunch_end: local.workspace.lunchEnd || '13:40',
    });
    if (insWsErr) throw new Error(insWsErr.message);

    // Seed master options
    const rows = [];
    local.masters.projects.forEach((label, idx) =>
      rows.push({ workspace_code: code, kind: 'project', parent_value: '', label, sort_order: idx })
    );
    local.masters.natureOfDesign.forEach((label, idx) =>
      rows.push({ workspace_code: code, kind: 'nature_of_design', parent_value: '', label, sort_order: idx })
    );
    Object.entries(local.masters.subDesignMap || {}).forEach(([parent, list]) => {
      list.forEach((label, idx) =>
        rows.push({ workspace_code: code, kind: 'subdesign', parent_value: parent, label, sort_order: idx })
      );
    });
    local.masters.nonProjectTypes.forEach((label, idx) =>
      rows.push({ workspace_code: code, kind: 'non_project_type', parent_value: '', label, sort_order: idx })
    );
    if (rows.length > 0) {
      const { error: mErr } = await client.from('tt_master_options').insert(rows);
      if (mErr) throw new Error(mErr.message);
    }

    // Seed initial users if any
    if (local.users.length > 0) {
      const userRows = local.users.map((u) => ({
        id: u.id,
        workspace_code: code,
        name: u.name,
        department: u.department || 'Design',
        active: u.active !== false,
      }));
      await client.from('tt_users').upsert(userRows, { onConflict: 'id' });
    }
  }

  return true;
}

export async function fetchCloudState() {
  const client = getSupabaseClient();
  const cfg = getSupabaseConfig();
  if (!client || !cfg) return null;
  const code = cfg.workspaceCode || 'OFFICE';

  const [wsRes, usersRes, mastersRes, tasksRes, logsRes] = await Promise.all([
    client.from('tt_workspaces').select('*').eq('code', code).maybeSingle(),
    client.from('tt_users').select('*').eq('workspace_code', code).order('created_at', { ascending: true }),
    client.from('tt_master_options').select('*').eq('workspace_code', code).order('sort_order', { ascending: true }),
    client.from('tt_assigned_tasks').select('*').eq('workspace_code', code).order('created_at', { ascending: false }),
    client.from('tt_time_logs').select('*').eq('workspace_code', code).order('created_at', { ascending: false }).limit(2000),
  ]);

  if (wsRes.error) throw new Error(wsRes.error.message);
  if (!wsRes.data) return null;

  const projects = [];
  const natureOfDesign = [];
  const subDesignMap = {};
  const nonProjectTypes = [];

  (mastersRes.data || []).forEach((row) => {
    if (row.kind === 'project') projects.push(row.label);
    else if (row.kind === 'nature_of_design') natureOfDesign.push(row.label);
    else if (row.kind === 'non_project_type') nonProjectTypes.push(row.label);
    else if (row.kind === 'subdesign') {
      if (!subDesignMap[row.parent_value]) subDesignMap[row.parent_value] = [];
      subDesignMap[row.parent_value].push(row.label);
    }
  });

  const nextState = {
    workspace: {
      code: wsRes.data.code,
      adminPin: wsRes.data.admin_pin,
      officeName: wsRes.data.office_name,
      lunchStart: wsRes.data.lunch_start,
      lunchEnd: wsRes.data.lunch_end,
    },
    users: (usersRes.data || []).map((u) => ({
      id: u.id,
      name: u.name,
      department: u.department,
      active: u.active,
      createdAt: u.created_at,
    })),
    masters: {
      projects,
      natureOfDesign,
      subDesignMap,
      nonProjectTypes,
    },
    assignedTasks: (tasksRes.data || []).map((t) => ({
      id: t.id,
      userId: t.user_id,
      userName: t.user_name,
      taskDate: t.task_date,
      fromTime: t.from_time,
      toTime: t.to_time,
      targetMinutes: t.target_minutes,
      category: t.category,
      project: t.project,
      natureOfDesign: t.nature_of_design,
      subDesign: t.sub_design,
      nonProjectType: t.non_project_type,
      natureOfWork: t.nature_of_work,
      comments: t.comments,
      status: t.status,
      startedAt: t.started_at,
      completedAt: t.completed_at,
      actualSeconds: t.actual_seconds,
      createdAt: t.created_at,
    })),
    timeLogs: (logsRes.data || []).map((l) => ({
      id: l.id,
      userId: l.user_id,
      userName: l.user_name,
      logDate: l.log_date,
      entryType: l.entry_type,
      assignedTaskId: l.assigned_task_id,
      category: l.category,
      project: l.project,
      natureOfDesign: l.nature_of_design,
      subDesign: l.sub_design,
      nonProjectType: l.non_project_type,
      natureOfWork: l.nature_of_work,
      comments: l.comments,
      plannedMinutes: l.planned_minutes,
      startTime: l.start_time,
      endTime: l.end_time,
      durationSeconds: l.duration_seconds,
      overtimeSeconds: l.overtime_seconds,
      status: l.status,
      createdAt: l.created_at,
    })),
  };

  saveLocalState(nextState);
  return nextState;
}

export async function cloudUpsertUser(user) {
  const client = getSupabaseClient();
  const cfg = getSupabaseConfig();
  if (!client || !cfg) return;
  const { error } = await client.from('tt_users').upsert({
    id: user.id,
    workspace_code: cfg.workspaceCode,
    name: user.name,
    department: user.department || 'Design',
    active: user.active !== false,
  });
  if (error) throw new Error(error.message);
}

export async function cloudDeleteUser(userId) {
  const client = getSupabaseClient();
  const cfg = getSupabaseConfig();
  if (!client || !cfg) return;
  const { error } = await client
    .from('tt_users')
    .delete()
    .eq('id', userId)
    .eq('workspace_code', cfg.workspaceCode);
  if (error) throw new Error(error.message);
}

export async function cloudReplaceMasterList(kind, parentValue, items) {
  const client = getSupabaseClient();
  const cfg = getSupabaseConfig();
  if (!client || !cfg) return;
  const code = cfg.workspaceCode;
  await client
    .from('tt_master_options')
    .delete()
    .eq('workspace_code', code)
    .eq('kind', kind)
    .eq('parent_value', parentValue || '');

  if (items.length > 0) {
    const rows = items.map((label, idx) => ({
      workspace_code: code,
      kind,
      parent_value: parentValue || '',
      label,
      sort_order: idx,
    }));
    const { error } = await client.from('tt_master_options').insert(rows);
    if (error) throw new Error(error.message);
  }
}

export async function cloudUpdateWorkspace(patch) {
  const client = getSupabaseClient();
  const cfg = getSupabaseConfig();
  if (!client || !cfg) return;
  const { error } = await client
    .from('tt_workspaces')
    .update({
      admin_pin: patch.adminPin,
      office_name: patch.officeName,
      lunch_start: patch.lunchStart,
      lunch_end: patch.lunchEnd,
    })
    .eq('code', cfg.workspaceCode);
  if (error) throw new Error(error.message);
}

export async function cloudUpsertAssignedTask(task) {
  const client = getSupabaseClient();
  const cfg = getSupabaseConfig();
  if (!client || !cfg) return;
  const { error } = await client.from('tt_assigned_tasks').upsert({
    id: task.id,
    workspace_code: cfg.workspaceCode,
    user_id: task.userId,
    user_name: task.userName,
    task_date: task.taskDate,
    from_time: task.fromTime,
    to_time: task.toTime,
    target_minutes: task.targetMinutes,
    category: task.category,
    project: task.project || '',
    nature_of_design: task.natureOfDesign || '',
    sub_design: task.subDesign || '',
    non_project_type: task.nonProjectType || '',
    nature_of_work: task.natureOfWork || '',
    comments: task.comments || '',
    status: task.status,
    started_at: task.startedAt || null,
    completed_at: task.completedAt || null,
    actual_seconds: task.actualSeconds || 0,
  });
  if (error) throw new Error(error.message);
}

export async function cloudDeleteAssignedTask(id) {
  const client = getSupabaseClient();
  const cfg = getSupabaseConfig();
  if (!client || !cfg) return;
  const { error } = await client
    .from('tt_assigned_tasks')
    .delete()
    .eq('id', id)
    .eq('workspace_code', cfg.workspaceCode);
  if (error) throw new Error(error.message);
}

export async function cloudUpsertTimeLog(log) {
  const client = getSupabaseClient();
  const cfg = getSupabaseConfig();
  if (!client || !cfg) return;
  const { error } = await client.from('tt_time_logs').upsert({
    id: log.id,
    workspace_code: cfg.workspaceCode,
    user_id: log.userId,
    user_name: log.userName,
    log_date: log.logDate,
    entry_type: log.entryType,
    assigned_task_id: log.assignedTaskId || '',
    category: log.category || '',
    project: log.project || '',
    nature_of_design: log.natureOfDesign || '',
    sub_design: log.subDesign || '',
    non_project_type: log.nonProjectType || '',
    nature_of_work: log.natureOfWork || '',
    comments: log.comments || '',
    planned_minutes: log.plannedMinutes || 0,
    start_time: log.startTime,
    end_time: log.endTime || '',
    duration_seconds: log.durationSeconds || 0,
    overtime_seconds: log.overtimeSeconds || 0,
    status: log.status,
  });
  if (error) throw new Error(error.message);
}

export async function cloudDeleteTimeLog(id) {
  const client = getSupabaseClient();
  const cfg = getSupabaseConfig();
  if (!client || !cfg) return;
  const { error } = await client
    .from('tt_time_logs')
    .delete()
    .eq('id', id)
    .eq('workspace_code', cfg.workspaceCode);
  if (error) throw new Error(error.message);
}
