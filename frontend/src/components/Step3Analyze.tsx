import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { HealthStatus, PropertyReport } from '../types';

interface Step3AnalyzeProps {
  report: PropertyReport;
  health: HealthStatus | null;
  onReportUpdated: (report: PropertyReport) => void;
  onBack: () => void;
  onNext: () => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const Step3Analyze: React.FC<Step3AnalyzeProps> = ({ report, health, onReportUpdated, onBack, onNext, onNotify }) => {
  const [analyzing, setAnalyzing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [error, setError] = useState('');

  const batchSize = health?.groq_images_per_request || 3;
  const totalPhotos = report.photos.length;
  const modelName = health?.groq_model || 'qwen/qwen3.8-27b';

  const handleRun = async () => {
    setError('');
    setAnalyzing(true);
    setProgressText(`Analysing photos 1–${Math.min(batchSize, totalPhotos)} of ${totalPhotos} via Groq (${modelName})...`);
    try {
      const updated = await api.analyzeReport(report.id);
      onReportUpdated(updated);
      onNotify('success', 'Draft AI analysis complete. Please review and verify every finding.');
      onNext();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Analysis failed.';
      setError(msg);
      onNotify('error', msg);
    } finally {
      setAnalyzing(false);
      setProgressText('');
    }
  };

  return (
    <div className="space-y-5 rounded-3xl border border-[#dfd8ca] bg-white p-6 shadow-sm">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">Step 3 of 5</span>
        <h2 className="mt-1 font-serif text-2xl font-bold text-navy">Run AI Analysis</h2>
        <p className="mt-1 text-sm text-slatebg">
          The backend sends your {totalPhotos} photo(s) in batches of {batchSize} to <strong>Groq</strong> (AI model used: <code className="font-mono">{modelName}</code>) and merges all verified findings.
        </p>
      </div>

      {!health?.groq_configured && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <div className="font-bold">Groq API Key Not Configured</div>
            <p className="mt-1">Add <code className="rounded bg-amber-100 px-1 font-mono">GROQ_API_KEY</code> to your server-side <code className="rounded bg-amber-100 px-1 font-mono">.env</code> file and restart the backend. No fake results will be created.</p>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 text-xs">
        <div className="flex items-center gap-2.5 rounded-2xl bg-cream p-3.5">
          <CheckCircle2 className="h-4 w-4 text-gold-dark" />
          <div>
            <div className="font-bold text-navy">Address Confirmed</div>
            <div className="truncate text-slatebg max-w-[200px]">{report.address}</div>
          </div>
        </div>
        <div className="flex items-center gap-2.5 rounded-2xl bg-cream p-3.5">
          <CheckCircle2 className="h-4 w-4 text-gold-dark" />
          <div>
            <div className="font-bold text-navy">{report.template} Template</div>
            <div className="text-slatebg">{totalPhotos} photo(s) ready • {Math.ceil(totalPhotos / batchSize)} batch(es)</div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#e5dfd3] bg-cream/60 p-4 text-xs text-slatebg">
        <div className="mb-1.5 flex items-center gap-1.5 font-bold text-navy">
          <ShieldCheck className="h-4 w-4 text-gold-dark" /> Evidence-Only Rules
        </div>
        <p>Analyzes only visible evidence. Marks unseen items as <strong>Unknown</strong>, <strong>Not Visible</strong>, or <strong>Not Applicable</strong>. Discards any finding referencing a photo ID not in the request, and flags low confidence for On-Site Check.</p>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">{error}</div>
      )}

      <button
        type="button"
        onClick={handleRun}
        disabled={analyzing || totalPhotos === 0}
        className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-navy px-8 py-4 text-base font-semibold text-white shadow-md transition hover:bg-navy-light disabled:opacity-50"
      >
        {analyzing ? (
          <><Loader2 className="h-5 w-5 animate-spin text-gold-light" /> {progressText || 'Analyzing photos...'}</>
        ) : (
          <><Sparkles className="h-5 w-5 text-gold-light" /> Run AI Analysis</>
        )}
      </button>

      <div className="flex items-center justify-between pt-1">
        <button type="button" onClick={onBack} className="rounded-full border border-[#d6cfc2] px-5 py-2 text-sm font-semibold text-navy hover:bg-cream">
          &larr; Back
        </button>
        <button type="button" onClick={onNext} className="text-xs font-semibold text-gold-dark hover:underline">
          Continue to Review & Edit &rarr;
        </button>
      </div>
    </div>
  );
};
