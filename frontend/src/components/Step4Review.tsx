import React, { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { CheckCircle2, History, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { api } from '../api';
import { CONDITION_RATINGS, FINDING_CATEGORIES, SEVERITIES, URGENCIES, type InspectionFinding, type PropertyReport } from '../types';

interface Step4ReviewProps {
  report: PropertyReport;
  onReportUpdated: (report: PropertyReport) => void;
  onBack: () => void;
  onNext: () => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

const RATING_COLORS: Record<string, string> = {
  Excellent: '#15803d',
  Good: '#0d9488',
  Fair: '#b08d57',
  Poor: '#ea580c',
  Critical: '#b91c1c',
  Unknown: '#94a3b8',
};

export const Step4Review: React.FC<Step4ReviewProps> = ({ report, onReportUpdated, onBack, onNext, onNotify }) => {
  const [selectedFinding, setSelectedFinding] = useState<InspectionFinding | null>(null);
  const [showAudit, setShowAudit] = useState(false);
  const [newCat, setNewCat] = useState<string>('Exterior');
  const [newObs, setNewObs] = useState('');
  const [newRating, setNewRating] = useState<string>('Fair');
  const [newSev, setNewSev] = useState<string>('Minor');
  const [newUrg, setNewUrg] = useState<string>('Monitor');

  const chartData = useMemo(() => {
    const counts: Record<string, number> = {};
    CONDITION_RATINGS.forEach((r) => (counts[r] = 0));
    report.findings.forEach((f) => { counts[f.condition_rating] = (counts[f.condition_rating] || 0) + 1; });
    return CONDITION_RATINGS.map((name) => ({ name, count: counts[name] }));
  }, [report.findings]);

  const patchFinding = async (id: number, patch: Partial<InspectionFinding>) => {
    try {
      await api.updateFinding(report.id, id, patch);
      onReportUpdated(await api.getReport(report.id));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const addFinding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newObs.trim()) return;
    await api.addFinding(report.id, {
      category: newCat,
      observation: newObs.trim(),
      condition_rating: newRating,
      severity: newSev,
      urgency: newUrg,
      confidence_score: 1.0,
      source_type: 'User-Entered',
      verification_status: 'Verified',
      verify_on_site: false,
    });
    setNewObs('');
    onReportUpdated(await api.getReport(report.id));
    onNotify('success', 'Finding added and logged in audit trail.');
  };

  return (
    <div className="space-y-5 rounded-3xl border border-[#dfd8ca] bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">Step 4 of 5</span>
          <h2 className="mt-1 font-serif text-2xl font-bold text-navy">Review, Edit & Verify</h2>
          <p className="mt-1 text-sm text-slatebg">Changes autosave immediately and are recorded in the audit log. Click any finding to inspect linked photo evidence.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAudit((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#d6cfc2] bg-cream px-3.5 py-1.5 text-xs font-semibold text-navy"
        >
          <History className="h-3.5 w-3.5 text-gold-dark" /> Audit Log ({report.audit_logs.length})
        </button>
      </div>

      {report.findings.length > 0 && (
        <div className="rounded-2xl border border-[#ece6da] bg-cream/60 p-4">
          <div className="mb-2 text-xs font-bold text-navy">Condition Rating Distribution</div>
          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#4B5F78' }} />
                <YAxis allowDecimals={false} width={22} tick={{ fontSize: 11, fill: '#4B5F78' }} />
                <Tooltip />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry) => <Cell key={entry.name} fill={RATING_COLORS[entry.name] || '#14233C'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Evidence Drawer for selected finding */}
      {selectedFinding && (
        <div className="rounded-2xl border border-gold/50 bg-gold/5 p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-navy">Evidence Panel — {selectedFinding.category}</span>
            <button onClick={() => setSelectedFinding(null)} className="text-slatebg hover:text-navy">Close</button>
          </div>
          <p className="mt-1 text-slatebg"><strong>Visible Explanation:</strong> {selectedFinding.explanation || 'No explanation recorded.'}</p>
          <p className="mt-1 text-slatebg"><strong>Linked Photo IDs:</strong> {(selectedFinding.supporting_photo_ids || []).join(', ') || 'None'}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {report.photos
              .filter((p) => (selectedFinding.supporting_photo_ids || []).includes(p.photo_code))
              .map((p) => (
                <div key={p.id} className="overflow-hidden rounded-lg border border-[#d6cfc2] bg-white">
                  <img src={p.url} alt={p.photo_code} className="h-20 w-28 object-cover" />
                  <div className="px-2 py-0.5 text-[10px] font-bold text-navy">{p.photo_code} • {p.photo_type}</div>
                </div>
              ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        {report.findings.map((f) => (
          <div
            key={f.id}
            onClick={() => setSelectedFinding(f)}
            className="cursor-pointer space-y-2.5 rounded-2xl border border-[#e5dfd3] bg-white p-4 transition hover:border-gold"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="rounded-full bg-navy px-2.5 py-0.5 font-bold text-white">{f.category}</span>
                <span className="rounded-full bg-cream px-2.5 py-0.5 font-semibold text-navy border border-[#dfd8ca]">{f.source_type}</span>
                <span className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  f.verification_status === 'Verified' ? 'bg-emerald-100 text-emerald-800'
                  : f.verification_status === 'Human Edited' ? 'bg-blue-100 text-blue-800'
                  : f.verify_on_site ? 'bg-amber-100 text-amber-900'
                  : 'bg-slate-100 text-slate-700'
                }`}>
                  {f.verification_status}
                </span>
                <span className="text-slatebg">{Math.round(f.confidence_score * 100)}% conf.</span>
                {f.verify_on_site && (
                  <span className="inline-flex items-center gap-1 font-bold text-amber-800">
                    <AlertTriangle className="h-3 w-3" /> Verify On Site
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => patchFinding(f.id, { verification_status: 'Verified', verify_on_site: false })}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <CheckCircle2 className="h-3 w-3" /> Verify
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.deleteFinding(report.id, f.id);
                    onReportUpdated(await api.getReport(report.id));
                  }}
                  className="rounded-full p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <textarea
              rows={2}
              defaultValue={f.observation}
              onClick={(e) => e.stopPropagation()}
              onBlur={(e) => { if (e.target.value !== f.observation) patchFinding(f.id, { observation: e.target.value }); }}
              className="w-full rounded-xl border border-[#e5dfd3] px-3 py-2 text-xs text-navy focus:border-gold focus:outline-none"
            />

            <div className="grid gap-2 sm:grid-cols-3" onClick={(e) => e.stopPropagation()}>
              <select value={f.condition_rating} onChange={(e) => patchFinding(f.id, { condition_rating: e.target.value })} className="rounded-lg border border-[#e5dfd3] px-2 py-1 text-xs font-semibold text-navy">
                {CONDITION_RATINGS.map((r) => <option key={r} value={r}>Rating: {r}</option>)}
              </select>
              <select value={f.severity} onChange={(e) => patchFinding(f.id, { severity: e.target.value })} className="rounded-lg border border-[#e5dfd3] px-2 py-1 text-xs font-semibold text-navy">
                {SEVERITIES.map((s) => <option key={s} value={s}>Severity: {s}</option>)}
              </select>
              <select value={f.urgency} onChange={(e) => patchFinding(f.id, { urgency: e.target.value })} className="rounded-lg border border-[#e5dfd3] px-2 py-1 text-xs font-semibold text-navy">
                {URGENCIES.map((u) => <option key={u} value={u}>Urgency: {u}</option>)}
              </select>
            </div>

            <input
              type="text"
              defaultValue={f.inspector_notes}
              placeholder="Separate inspector notes..."
              onClick={(e) => e.stopPropagation()}
              onBlur={(e) => { if (e.target.value !== f.inspector_notes) patchFinding(f.id, { inspector_notes: e.target.value }); }}
              className="w-full rounded-lg border border-[#e5dfd3] bg-cream/40 px-3 py-1.5 text-xs text-navy"
            />
          </div>
        ))}
      </div>

      {/* Add User-Entered Finding */}
      <form onSubmit={addFinding} className="space-y-2.5 rounded-2xl border border-dashed border-gold/50 bg-cream/50 p-4">
        <div className="flex items-center gap-1.5 text-xs font-bold text-navy"><Plus className="h-4 w-4 text-gold-dark" /> Add User-Entered Finding</div>
        <div className="grid gap-2 sm:grid-cols-4">
          <select value={newCat} onChange={(e) => setNewCat(e.target.value)} className="rounded-lg border border-[#d6cfc2] bg-white px-2 py-1.5 text-xs">{FINDING_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          <select value={newRating} onChange={(e) => setNewRating(e.target.value)} className="rounded-lg border border-[#d6cfc2] bg-white px-2 py-1.5 text-xs">{CONDITION_RATINGS.map((r) => <option key={r}>{r}</option>)}</select>
          <select value={newSev} onChange={(e) => setNewSev(e.target.value)} className="rounded-lg border border-[#d6cfc2] bg-white px-2 py-1.5 text-xs">{SEVERITIES.map((s) => <option key={s}>{s}</option>)}</select>
          <select value={newUrg} onChange={(e) => setNewUrg(e.target.value)} className="rounded-lg border border-[#d6cfc2] bg-white px-2 py-1.5 text-xs">{URGENCIES.map((u) => <option key={u}>{u}</option>)}</select>
        </div>
        <div className="flex gap-2">
          <input value={newObs} onChange={(e) => setNewObs(e.target.value)} placeholder="Visible observation..." className="flex-1 rounded-full border border-[#d6cfc2] bg-white px-4 py-2 text-xs" />
          <button type="submit" disabled={!newObs.trim()} className="rounded-full bg-navy px-5 py-2 text-xs font-semibold text-white disabled:opacity-40">Add</button>
        </div>
      </form>

      {/* Audit Log Panel */}
      {showAudit && (
        <div className="max-h-56 space-y-2 overflow-y-auto rounded-2xl border border-[#dfd8ca] bg-cream/60 p-4 text-xs">
          <div className="font-bold text-navy">Audit Trail</div>
          {report.audit_logs.length === 0 ? (
            <p className="text-slatebg">No audit entries yet.</p>
          ) : (
            report.audit_logs.map((log) => (
              <div key={log.id} className="rounded-lg bg-white p-2.5 border border-[#ece6da]">
                <div className="flex justify-between font-semibold text-navy">
                  <span>{log.actor} — {log.action} ({log.target})</span>
                  <span className="text-[10px] text-slatebg">{new Date(log.timestamp).toLocaleString()}</span>
                </div>
                <div className="text-[11px] text-slatebg">{log.details}</div>
              </div>
            ))
          )}
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <button type="button" onClick={onBack} className="rounded-full border border-[#d6cfc2] px-5 py-2.5 text-sm font-semibold text-navy hover:bg-cream">&larr; Back</button>
        <button type="button" onClick={onNext} className="rounded-full bg-navy px-7 py-2.5 text-sm font-semibold text-white hover:bg-navy-light">Proceed to Approve & Export &rarr;</button>
      </div>
    </div>
  );
};
