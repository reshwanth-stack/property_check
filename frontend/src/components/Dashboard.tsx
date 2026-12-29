import React, { useEffect, useState } from 'react';
import { FilePlus2, Trash2, FolderOpen, BarChart3 } from 'lucide-react';
import { api } from '../api';
import type { DashboardStats, PropertyReport } from '../types';

interface DashboardProps {
  onOpenReport: (report: PropertyReport) => void;
  onNewReport: () => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onOpenReport, onNewReport, onNotify }) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.dashboardStats().then(setStats).catch(() => onNotify('error', 'Failed to load dashboard.')).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (r: PropertyReport) => {
    if (!window.confirm(`Delete ${r.property_code} (${r.address}) and all its stored photos?`)) return;
    await api.deleteReport(r.id);
    onNotify('success', 'Report and stored photos deleted.');
    load();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-bold text-navy">Inspection Dashboard</h1>
          <p className="text-sm text-slatebg">Manage saved properties, pending drafts, approved reports, and measured quality metrics.</p>
        </div>
        <button onClick={onNewReport} className="inline-flex items-center gap-2 rounded-full bg-navy px-6 py-2.5 text-sm font-semibold text-white hover:bg-navy-light">
          <FilePlus2 className="h-4 w-4 text-gold-light" /> New Inspection
        </button>
      </div>

      {loading || !stats ? (
        <div className="rounded-3xl border border-[#dfd8ca] bg-white p-10 text-center text-sm text-slatebg">Loading dashboard...</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Total Properties', stats.total_properties],
              ['Pending Inspections', stats.pending_inspections],
              ['Approved Reports', stats.completed_reports],
              ['Uploaded Photos', stats.total_photos],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-3xl border border-[#dfd8ca] bg-white p-5 shadow-sm">
                <div className="text-xs font-semibold uppercase tracking-wider text-slatebg">{label}</div>
                <div className="mt-1 font-serif text-3xl font-bold text-navy">{val}</div>
              </div>
            ))}
          </div>

          <div className="rounded-3xl border border-[#dfd8ca] bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-navy">
              <BarChart3 className="h-4 w-4 text-gold-dark" /> Measured Quality Metrics
            </div>
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-2xl bg-cream p-3.5">
                <div className="text-slatebg">Field Completion Rate</div>
                <div className="mt-1 text-lg font-bold text-navy">
                  {stats.quality_metrics.field_completion_rate !== null ? `${stats.quality_metrics.field_completion_rate}%` : 'Not measured yet'}
                </div>
              </div>
              <div className="rounded-2xl bg-cream p-3.5">
                <div className="text-slatebg">Correction Rate</div>
                <div className="mt-1 text-lg font-bold text-navy">
                  {stats.quality_metrics.correction_rate !== null ? `${stats.quality_metrics.correction_rate}%` : 'Not measured yet'}
                </div>
              </div>
              <div className="rounded-2xl bg-cream p-3.5">
                <div className="text-slatebg">Inspector Agreement Rate</div>
                <div className="mt-1 text-lg font-bold text-navy">
                  {stats.quality_metrics.inspector_agreement_rate !== null ? `${stats.quality_metrics.inspector_agreement_rate}%` : 'Not measured yet'}
                </div>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-slatebg">{stats.quality_metrics.note}</p>
          </div>

          <div className="overflow-hidden rounded-3xl border border-[#dfd8ca] bg-white shadow-sm">
            <div className="border-b border-[#ece6da] px-5 py-4 text-sm font-bold text-navy">Recent Reports ({stats.recent_reports.length})</div>
            {stats.recent_reports.length === 0 ? (
              <div className="p-8 text-center text-sm text-slatebg">No inspections yet. Start a new inspection to begin.</div>
            ) : (
              <div className="divide-y divide-[#f0ebe1]">
                {stats.recent_reports.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <div className="font-semibold text-navy">{r.property_code} — {r.address}</div>
                      <div className="text-xs text-slatebg">
                        {r.template} • {r.photos.length} photos • {r.findings.length} findings • Status: <strong className="text-navy">{r.is_approved ? 'Approved' : r.status}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => onOpenReport(r)} className="inline-flex items-center gap-1 rounded-full border border-[#d6cfc2] bg-cream px-3.5 py-1.5 text-xs font-semibold text-navy hover:bg-white">
                        <FolderOpen className="h-3.5 w-3.5" /> Open
                      </button>
                      <button onClick={() => handleDelete(r)} className="rounded-full p-2 text-red-700 hover:bg-red-50" title="Delete report">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
