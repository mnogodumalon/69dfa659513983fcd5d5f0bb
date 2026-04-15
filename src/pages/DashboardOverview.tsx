import { useDashboardData } from '@/hooks/useDashboardData';
import type { Zahleneingabe } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ZahleneingabeDialog } from '@/components/dialogs/ZahleneingabeDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconChartLine,
  IconHash, IconFilter, IconX
} from '@tabler/icons-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from 'recharts';

const APPGROUP_ID = '69dfa659513983fcd5d5f0bb';
const REPAIR_ENDPOINT = '/claude/build/repair';

const KATEGORIE_COLORS: Record<string, string> = {
  messwert: 'bg-blue-100 text-blue-700',
  statistik: 'bg-purple-100 text-purple-700',
  finanzen: 'bg-green-100 text-green-700',
  sonstiges: 'bg-orange-100 text-orange-700',
};

export default function DashboardOverview() {
  const { zahleneingabe, loading, error, fetchAll } = useDashboardData();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Zahleneingabe | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Zahleneingabe | null>(null);
  const [filterKat, setFilterKat] = useState<string | null>(null);
  const [filterBezeichnung, setFilterBezeichnung] = useState('');

  const kategorieOptions = useMemo(
    () => LOOKUP_OPTIONS['zahleneingabe']?.['kategorie'] ?? [],
    []
  );

  const filtered = useMemo(() => {
    let list = [...zahleneingabe].sort((a, b) => {
      const da = a.fields.datum ?? a.createdat ?? '';
      const db = b.fields.datum ?? b.createdat ?? '';
      return db.localeCompare(da);
    });
    if (filterKat) list = list.filter(r => r.fields.kategorie?.key === filterKat);
    if (filterBezeichnung.trim()) {
      const q = filterBezeichnung.toLowerCase();
      list = list.filter(r => (r.fields.bezeichnung ?? '').toLowerCase().includes(q));
    }
    return list;
  }, [zahleneingabe, filterKat, filterBezeichnung]);

  const stats = useMemo(() => {
    const total = zahleneingabe.length;
    const withWert = zahleneingabe.filter(r => r.fields.wert != null);
    const sum = withWert.reduce((s, r) => s + (r.fields.wert ?? 0), 0);
    const avg = withWert.length ? sum / withWert.length : 0;
    const cats = new Set(zahleneingabe.map(r => r.fields.kategorie?.key).filter(Boolean)).size;
    return { total, sum, avg, cats };
  }, [zahleneingabe]);

  const chartData = useMemo(() => {
    const byDate: Record<string, number[]> = {};
    for (const r of zahleneingabe) {
      if (r.fields.datum && r.fields.wert != null) {
        if (!byDate[r.fields.datum]) byDate[r.fields.datum] = [];
        byDate[r.fields.datum].push(r.fields.wert);
      }
    }
    return Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-30)
      .map(([date, vals]) => ({
        date: formatDate(date),
        wert: Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 100) / 100,
      }));
  }, [zahleneingabe]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteZahleneingabeEntry(deleteTarget.record_id);
    setDeleteTarget(null);
    fetchAll();
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6 p-4 lg:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Zahlenverwaltung</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Verwalte deine Messwerte, Statistiken und Finanzdaten</p>
        </div>
        <Button onClick={() => { setEditRecord(null); setDialogOpen(true); }} className="shrink-0">
          <IconPlus size={16} className="mr-1.5 shrink-0" />
          Neuer Eintrag
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Einträge gesamt"
          value={stats.total.toString()}
          description="Alle Datenpunkte"
          icon={<IconHash size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Summe"
          value={stats.sum % 1 === 0 ? stats.sum.toLocaleString('de-DE') : stats.sum.toLocaleString('de-DE', { maximumFractionDigits: 2 })}
          description="Aller Werte"
          icon={<IconChartLine size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Durchschnitt"
          value={stats.avg % 1 === 0 ? stats.avg.toLocaleString('de-DE') : stats.avg.toLocaleString('de-DE', { maximumFractionDigits: 2 })}
          description="Pro Eintrag"
          icon={<IconChartLine size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Kategorien"
          value={stats.cats.toString()}
          description="Verschiedene Typen"
          icon={<IconFilter size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Chart */}
      {chartData.length > 1 && (
        <div className="bg-card border rounded-2xl p-4 overflow-hidden">
          <h2 className="text-sm font-semibold text-foreground mb-4">Verlauf (letzte 30 Einträge)</h2>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="wertGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} width={50} />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--background)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: 'var(--foreground)', fontWeight: 600 }}
              />
              <Area type="monotone" dataKey="wert" stroke="var(--primary)" strokeWidth={2} fill="url(#wertGrad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-sm text-muted-foreground shrink-0">Filter:</span>
        <button
          onClick={() => setFilterKat(null)}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${filterKat === null ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent'}`}
        >
          Alle
        </button>
        {kategorieOptions.map(opt => (
          <button
            key={opt.key}
            onClick={() => setFilterKat(filterKat === opt.key ? null : opt.key)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${filterKat === opt.key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent'}`}
          >
            {opt.label}
          </button>
        ))}
        <div className="relative ml-auto">
          <input
            type="text"
            placeholder="Bezeichnung suchen..."
            value={filterBezeichnung}
            onChange={e => setFilterBezeichnung(e.target.value)}
            className="text-sm border rounded-lg px-3 py-1 pr-7 bg-background focus:outline-none focus:ring-1 focus:ring-primary w-40 sm:w-48"
          />
          {filterBezeichnung && (
            <button onClick={() => setFilterBezeichnung('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <IconX size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-card border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <IconHash size={48} className="text-muted-foreground" stroke={1.5} />
              <p className="text-muted-foreground text-sm">Keine Einträge vorhanden</p>
              <Button size="sm" onClick={() => { setEditRecord(null); setDialogOpen(true); }}>
                <IconPlus size={14} className="mr-1" /> Ersten Eintrag erstellen
              </Button>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Bezeichnung</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Wert</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden sm:table-cell">Einheit</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">Kategorie</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Datum</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Aktionen</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((record, idx) => (
                  <tr
                    key={record.record_id}
                    className={`border-b last:border-0 hover:bg-muted/30 transition-colors ${idx % 2 === 0 ? '' : 'bg-muted/10'}`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground truncate max-w-[160px] sm:max-w-xs">
                        {record.fields.bezeichnung ?? <span className="text-muted-foreground italic">Ohne Bezeichnung</span>}
                      </div>
                      {record.fields.anmerkung && (
                        <div className="text-xs text-muted-foreground truncate max-w-[160px] sm:max-w-xs mt-0.5">{record.fields.anmerkung}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-foreground">
                      {record.fields.wert != null
                        ? record.fields.wert.toLocaleString('de-DE', { maximumFractionDigits: 4 })
                        : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell text-muted-foreground">
                      {record.fields.einheit ?? '—'}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      {record.fields.kategorie ? (
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${KATEGORIE_COLORS[record.fields.kategorie.key] ?? 'bg-muted text-muted-foreground'}`}>
                          {record.fields.kategorie.label}
                        </span>
                      ) : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground text-xs">
                      {record.fields.datum ? formatDate(record.fields.datum) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => { setEditRecord(record); setDialogOpen(true); }}
                          className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                          title="Bearbeiten"
                        >
                          <IconPencil size={15} className="shrink-0" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(record)}
                          className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                          title="Löschen"
                        >
                          <IconTrash size={15} className="shrink-0" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {filtered.length > 0 && (
          <div className="px-4 py-2.5 border-t bg-muted/20 text-xs text-muted-foreground">
            {filtered.length} von {zahleneingabe.length} Einträgen
          </div>
        )}
      </div>

      {/* Dialogs */}
      <ZahleneingabeDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditRecord(null); }}
        onSubmit={async (fields) => {
          if (editRecord) {
            await LivingAppsService.updateZahleneingabeEntry(editRecord.record_id, fields);
          } else {
            await LivingAppsService.createZahleneingabeEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editRecord?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Zahleneingabe']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Zahleneingabe']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Eintrag löschen"
        description={`Möchtest du "${deleteTarget?.fields.bezeichnung ?? 'diesen Eintrag'}" wirklich löschen?`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6 p-4 lg:p-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-56 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
