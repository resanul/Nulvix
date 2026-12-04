import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  MousePointerClick,
  Power,
  RefreshCw,
  Rocket,
  Search,
  Shield,
  Trash2
} from 'lucide-react';
import { api } from './bridge';
import type {
  ContextMenuEntry,
  ScheduledTaskEntry,
  StartupEntry,
  SystemHygieneActionResult
} from './types';

type SubTab = 'startup' | 'tasks' | 'context-menu';

interface Props {
  onStatusBanner: (kind: 'info' | 'error', text: string) => void;
}

export function StartupAndTasksView({ onStatusBanner }: Props) {
  const [subTab, setSubTab] = useState<SubTab>('startup');
  const [search, setSearch] = useState('');
  const [includeSystemTasks, setIncludeSystemTasks] = useState(false);

  const [startupItems, setStartupItems] = useState<StartupEntry[]>([]);
  const [tasks, setTasks] = useState<ScheduledTaskEntry[]>([]);
  const [contextItems, setContextItems] = useState<ContextMenuEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [s, t, c] = await Promise.all([
        api.getStartupEntries(),
        api.getScheduledTasks(includeSystemTasks),
        api.getContextMenuEntries()
      ]);
      setStartupItems(s ?? []);
      setTasks(t ?? []);
      setContextItems(c ?? []);
    } catch (e) {
      onStatusBanner('error', (e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [includeSystemTasks, onStatusBanner]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const reportResult = (res: SystemHygieneActionResult) => {
    if (res.succeeded) {
      onStatusBanner('info', res.message ?? 'Action completed.');
    } else {
      onStatusBanner('error', res.error ?? 'Operation failed.');
    }
  };

  const q = search.trim().toLowerCase();

  const filteredStartup = useMemo(() => {
    if (!q) return startupItems;
    return startupItems.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.command.toLowerCase().includes(q) ||
        (i.publisher ?? '').toLowerCase().includes(q)
    );
  }, [startupItems, q]);

  const filteredTasks = useMemo(() => {
    if (!q) return tasks;
    return tasks.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.taskPath.toLowerCase().includes(q) ||
        t.command.toLowerCase().includes(q) ||
        (t.author ?? '').toLowerCase().includes(q)
    );
  }, [tasks, q]);

  const filteredContext = useMemo(() => {
    if (!q) return contextItems;
    return contextItems.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.registryPath.toLowerCase().includes(q) ||
        (c.command ?? '').toLowerCase().includes(q)
    );
  }, [contextItems, q]);

  const handleToggleStartup = async (entry: StartupEntry) => {
    setBusyId(entry.id);
    try {
      const res = await api.setStartupEnabled(entry, !entry.isEnabled);
      reportResult(res);
      if (res.succeeded) await loadAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteStartup = async (entry: StartupEntry) => {
    setBusyId(entry.id);
    try {
      const res = await api.deleteStartupEntry(entry);
      reportResult(res);
      if (res.succeeded) await loadAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleTask = async (task: ScheduledTaskEntry) => {
    setBusyId(task.id);
    try {
      const res = await api.setScheduledTaskEnabled(task.taskPath, !task.isEnabled);
      reportResult(res);
      if (res.succeeded) await loadAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteTask = async (task: ScheduledTaskEntry) => {
    setBusyId(task.id);
    try {
      const res = await api.deleteScheduledTask(task.taskPath);
      reportResult(res);
      if (res.succeeded) await loadAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleContext = async (entry: ContextMenuEntry) => {
    setBusyId(entry.id);
    try {
      const res = await api.setContextMenuEnabled(entry, !entry.isEnabled);
      reportResult(res);
      if (res.succeeded) await loadAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteContext = async (entry: ContextMenuEntry) => {
    setBusyId(entry.id);
    try {
      const res = await api.deleteContextMenuEntry(entry);
      reportResult(res);
      if (res.succeeded) await loadAll();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Rocket className="w-5 h-5" style={{ color: 'var(--info-text)' }} />
            Startup, Scheduled Tasks &amp; Context Menu
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Disable auto-start bloat, hidden background updater tasks, and cluttered File Explorer right-click entries safely.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="surface-hover inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium min-h-9"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Scanning...' : 'Refresh'}</span>
        </button>
      </div>

      {/* Sub-tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'startup', label: 'Startup Apps', count: startupItems.length, icon: Rocket },
              { id: 'tasks', label: 'Scheduled Tasks', count: tasks.length, icon: CalendarClock },
              { id: 'context-menu', label: 'Context Menu', count: contextItems.length, icon: MousePointerClick }
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-9 transition-colors"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                  color: active ? 'var(--accent-text)' : 'var(--text-primary)'
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                <span className="font-mono text-[11px] opacity-85">({t.count})</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          {subTab === 'tasks' && (
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
              <input
                type="checkbox"
                checked={includeSystemTasks}
                onChange={(e) => setIncludeSystemTasks(e.target.checked)}
              />
              <span>Show Windows system tasks</span>
            </label>
          )}
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-secondary)' }}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter entries..."
              className="pl-8 pr-3 py-1.5 rounded-lg border text-xs min-h-9 w-56"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)'
              }}
            />
          </div>
        </div>
      </div>

      {/* Startup Apps Table */}
      {subTab === 'startup' && (
        <div
          className="rounded-xl border overflow-hidden"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
        >
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}>
                <th className="px-4 py-2.5 font-semibold">Application / Entry</th>
                <th className="px-3 py-2.5 font-semibold w-28">Scope</th>
                <th className="px-3 py-2.5 font-semibold w-32">Status</th>
                <th className="px-4 py-2.5 font-semibold text-right w-44">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
              {filteredStartup.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center" style={{ color: 'var(--text-secondary)' }}>
                    No startup items match your filter.
                  </td>
                </tr>
              ) : (
                filteredStartup.map((item) => (
                  <tr key={item.id} className="surface-hover">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2 font-semibold">
                        <span>{item.name}</span>
                        {item.isProtected && (
                          <span className="badge-info text-[10px] px-1.5 py-0.5 rounded border inline-flex items-center gap-1">
                            <Shield className="w-2.5 h-2.5" /> Protected
                          </span>
                        )}
                        {item.targetMissing && (
                          <span className="badge-warning text-[10px] px-1.5 py-0.5 rounded border inline-flex items-center gap-1">
                            <AlertTriangle className="w-2.5 h-2.5" /> Missing File
                          </span>
                        )}
                      </div>
                      {item.publisher && (
                        <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          {item.publisher}
                        </div>
                      )}
                      <div className="text-[11px] font-mono break-all mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {item.command}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className="px-2 py-0.5 rounded border font-mono text-[11px]"
                        style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                      >
                        {item.scope}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`${item.isEnabled ? 'badge-success' : 'badge-warning'} text-[11px] px-2 py-0.5 rounded-full border font-semibold inline-flex items-center gap-1`}
                      >
                        {item.isEnabled ? <CheckCircle2 className="w-3 h-3" /> : <Power className="w-3 h-3" />}
                        {item.isEnabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === item.id || (item.isProtected && item.isEnabled)}
                          onClick={() => void handleToggleStartup(item)}
                          className="surface-hover px-2.5 py-1.5 rounded-md border text-xs font-medium min-h-8 disabled:opacity-40"
                          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                        >
                          {item.isEnabled ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id || item.isProtected}
                          onClick={() => void handleDeleteStartup(item)}
                          className="surface-hover p-1.5 rounded-md border min-h-8 disabled:opacity-40"
                          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)', color: 'var(--danger-text)' }}
                          title="Delete startup entry"
                          aria-label={`Delete ${item.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Scheduled Tasks Table */}
      {subTab === 'tasks' && (
        <div
          className="rounded-xl border overflow-hidden"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
        >
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}>
                <th className="px-4 py-2.5 font-semibold">Scheduled Task</th>
                <th className="px-3 py-2.5 font-semibold w-36">Next Run</th>
                <th className="px-3 py-2.5 font-semibold w-28">State</th>
                <th className="px-4 py-2.5 font-semibold text-right w-44">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
              {filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center" style={{ color: 'var(--text-secondary)' }}>
                    No third-party scheduled tasks found.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task) => (
                  <tr key={task.id} className="surface-hover">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2 font-semibold">
                        <span>{task.name}</span>
                        {task.isProtected && (
                          <span className="badge-info text-[10px] px-1.5 py-0.5 rounded border inline-flex items-center gap-1">
                            <Shield className="w-2.5 h-2.5" /> OS Task
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono break-all mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {task.command || task.taskPath}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {task.nextRunTime || '—'}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`${task.isEnabled ? 'badge-success' : 'badge-warning'} text-[11px] px-2 py-0.5 rounded-full border font-semibold`}
                      >
                        {task.isEnabled ? task.state : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === task.id || task.isProtected}
                          onClick={() => void handleToggleTask(task)}
                          className="surface-hover px-2.5 py-1.5 rounded-md border text-xs font-medium min-h-8 disabled:opacity-40"
                          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                        >
                          {task.isEnabled ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === task.id || task.isProtected}
                          onClick={() => void handleDeleteTask(task)}
                          className="surface-hover p-1.5 rounded-md border min-h-8 disabled:opacity-40"
                          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)', color: 'var(--danger-text)' }}
                          title="Delete scheduled task"
                          aria-label={`Delete ${task.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Context Menu Table */}
      {subTab === 'context-menu' && (
        <div
          className="rounded-xl border overflow-hidden"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
        >
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}>
                <th className="px-4 py-2.5 font-semibold">Right-Click Entry</th>
                <th className="px-3 py-2.5 font-semibold w-40">Scope</th>
                <th className="px-3 py-2.5 font-semibold w-28">Status</th>
                <th className="px-4 py-2.5 font-semibold text-right w-44">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
              {filteredContext.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center" style={{ color: 'var(--text-secondary)' }}>
                    No Explorer context menu entries match your filter.
                  </td>
                </tr>
              ) : (
                filteredContext.map((entry) => (
                  <tr key={entry.id} className="surface-hover">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2 font-semibold">
                        <span>{entry.name}</span>
                        <span
                          className="text-[10px] px-1.5 py-0.5 rounded border font-mono"
                          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                        >
                          {entry.handlerType}
                        </span>
                        {entry.isProtected && (
                          <span className="badge-info text-[10px] px-1.5 py-0.5 rounded border">Protected</span>
                        )}
                        {entry.targetMissing && (
                          <span className="badge-warning text-[10px] px-1.5 py-0.5 rounded border">Missing File</span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono break-all mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {entry.command || entry.registryPath}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {entry.targetScope}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`${entry.isEnabled ? 'badge-success' : 'badge-warning'} text-[11px] px-2 py-0.5 rounded-full border font-semibold`}
                      >
                        {entry.isEnabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === entry.id || (entry.isProtected && entry.isEnabled)}
                          onClick={() => void handleToggleContext(entry)}
                          className="surface-hover px-2.5 py-1.5 rounded-md border text-xs font-medium min-h-8 disabled:opacity-40"
                          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                        >
                          {entry.isEnabled ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === entry.id || entry.isProtected}
                          onClick={() => void handleDeleteContext(entry)}
                          className="surface-hover p-1.5 rounded-md border min-h-8 disabled:opacity-40"
                          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)', color: 'var(--danger-text)' }}
                          title="Delete context menu entry"
                          aria-label={`Delete ${entry.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
