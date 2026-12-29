import React, { useState } from 'react';
import { CheckCircle2, Download, FileJson, Link2, Loader2, Printer, ShieldAlert } from 'lucide-react';
import { api } from '../api';
import type { PropertyReport } from '../types';

interface Step5ExportProps {
  report: PropertyReport;
  onReportUpdated: (report: PropertyReport) => void;
  onBack: () => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const Step5Export: React.FC<Step5ExportProps> = ({ report, onReportUpdated, onBack, onNotify }) => {
  const [inspectorName, setInspectorName] = useState(report.inspector_name || '');
  const [comments, setComments] = useState(report.inspector_comments || '');
  const [approved, setApproved] = useState(report.is_approved);
  const [redactLocation, setRedactLocation] = useState(false);
  const [redactPhotos, setRedactPhotos] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (approved && !inspectorName.trim()) {
      onNotify('error', 'Inspector name is required before approval.');
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateReport(report.id, {
        inspector_name: inspectorName.trim(),
        inspector_comments: comments.trim(),
        is_approved: approved,
      });
      onReportUpdated(updated);
      onNotify('success', approved ? 'Report approved and logged.' : 'Inspector notes saved.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const toggleShare = async () => {
    const updated = await api.configureShare(report.id, !report.share_enabled, 7);
    onReportUpdated(updated);
    onNotify('success', updated.share_enabled ? 'Secure share link enabled (expires in 7 days).' : 'Share link disabled.');
  };

  return (
    <div className="space-y-5 rounded-3xl border border-[#dfd8ca] bg-white p-6 shadow-sm">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">Step 5 of 5</span>
        <h2 className="mt-1 font-serif text-2xl font-bold text-navy">Approve & Export Report</h2>
        <p className="mt-1 text-sm text-slatebg">
          {report.property_code} • v{report.version} • {report.template} • Model: {report.ai_model_used || 'Not analyzed'}
        </p>
      </div>

      <div className="space-y-3 rounded-2xl border border-[#e5dfd3] bg-cream/50 p-4">
        <div>
          <label className="mb-1 block text-xs font-bold text-navy">Inspector Name *</label>
          <input value={inspectorName} onChange={(e) => setInspectorName(e.target.value)} placeholder="Full name of qualified reviewer" className="w-full rounded-full border border-[#d6cfc2] bg-white px-4 py-2 text-sm text-navy" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-navy">Inspector Comments</label>
          <textarea rows={3} value={comments} onChange={(e) => setComments(e.target.value)} placeholder="Limitations, caveats, or follow-up notes..." className="w-full rounded-2xl border border-[#d6cfc2] bg-white px-4 py-2 text-sm text-navy" />
        </div>
        <label className="flex cursor-pointer items-start gap-2.5 text-xs text-navy">
          <input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-navy" />
          <span>I confirm that I have reviewed all findings and approve this draft condition report. I understand AI outputs are preliminary and do not replace a physical inspection.</span>
        </label>
        <button type="button" onClick={handleSave} disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-navy px-6 py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-50">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4 text-gold-light" />} Save Approval
        </button>
      </div>

      {/* Redaction Options */}
      <div className="flex flex-wrap gap-4 rounded-2xl border border-[#ece6da] px-4 py-3 text-xs text-navy">
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={redactLocation} onChange={(e) => setRedactLocation(e.target.checked)} />
          Redact location details in export
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={redactPhotos} onChange={(e) => setRedactPhotos(e.target.checked)} />
          Redact photos in export
        </label>
      </div>

      {/* Export Buttons */}
      <div className="grid gap-3 sm:grid-cols-3">
        <a href={api.pdfUrl(report.id, redactLocation, redactPhotos)} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-full bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-light">
          <Download className="h-4 w-4 text-gold-light" /> Download PDF
        </a>
        <a href={api.jsonUrl(report.id, redactLocation, redactPhotos)} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-full bg-gold px-4 py-3 text-sm font-semibold text-white hover:bg-gold-dark">
          <FileJson className="h-4 w-4" /> Export JSON
        </a>
        <button type="button" onClick={() => window.print()} className="inline-flex items-center justify-center gap-2 rounded-full border border-[#d6cfc2] bg-white px-4 py-3 text-sm font-semibold text-navy hover:bg-cream">
          <Printer className="h-4 w-4" /> Print Report
        </button>
      </div>

      {/* Secure Share Link */}
      <div className="rounded-2xl border border-[#e5dfd3] p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-navy"><Link2 className="h-4 w-4 text-gold-dark" /> Secure Share Link</div>
          <button type="button" onClick={toggleShare} className="rounded-full border border-[#d6cfc2] bg-cream px-3 py-1 font-semibold text-navy hover:bg-white">
            {report.share_enabled ? 'Disable Link' : 'Enable 7-Day Link'}
          </button>
        </div>
        {report.share_enabled && report.share_token && (
          <div className="mt-2 break-all rounded-lg bg-cream px-3 py-2 font-mono text-[11px] text-navy">
            /api/reports/shared/{report.share_token}
          </div>
        )}
      </div>

      <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <p>{report.ai_disclaimer}</p>
      </div>

      <div className="flex justify-start">
        <button type="button" onClick={onBack} className="rounded-full border border-[#d6cfc2] px-5 py-2 text-sm font-semibold text-navy hover:bg-cream">&larr; Back</button>
      </div>
    </div>
  );
};
