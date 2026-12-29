import React, { useRef, useState } from 'react';
import { Loader2, ShieldAlert, Trash2, UploadCloud } from 'lucide-react';
import { api } from '../api';
import { PHOTO_TYPES, REPORT_TEMPLATES, type PropertyReport } from '../types';

interface Step2PhotosProps {
  report: PropertyReport;
  onReportUpdated: (report: PropertyReport) => void;
  onBack: () => void;
  onNext: () => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

const MAX_PHOTOS = 10;
const MAX_SIZE_MB = 10;

export const Step2Photos: React.FC<Step2PhotosProps> = ({ report, onReportUpdated, onBack, onNext, onNotify }) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [consent, setConsent] = useState(report.consent_given);
  const [defaultType, setDefaultType] = useState<string>('Exterior');

  const handleConsentToggle = async (checked: boolean) => {
    setConsent(checked);
    const updated = await api.updateReport(report.id, { consent_given: checked });
    onReportUpdated(updated);
  };

  const handleTemplateChange = async (template: string) => {
    const updated = await api.updateReport(report.id, { template });
    onReportUpdated(updated);
    onNotify('success', `Template set to ${template}.`);
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || !fileList.length) return;
    if (!consent) {
      onNotify('error', 'Please tick the privacy consent box before uploading photos.');
      return;
    }
    const files = Array.from(fileList);
    if (report.photos.length + files.length > MAX_PHOTOS) {
      onNotify('error', `Maximum ${MAX_PHOTOS} photos allowed per property report.`);
      return;
    }
    for (const f of files) {
      if (!f.type.startsWith('image/')) {
        onNotify('error', `'${f.name}' is not a supported image.`);
        return;
      }
      if (f.size > MAX_SIZE_MB * 1024 * 1024) {
        onNotify('error', `'${f.name}' exceeds ${MAX_SIZE_MB} MB.`);
        return;
      }
    }
    setUploading(true);
    try {
      await api.uploadPhotos(report.id, files, files.map(() => defaultType), files.map(() => false));
      onReportUpdated(await api.getReport(report.id));
      onNotify('success', `Uploaded ${files.length} photo(s).`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5 rounded-3xl border border-[#dfd8ca] bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">Step 2 of 5</span>
          <h2 className="mt-1 font-serif text-2xl font-bold text-navy">Upload Photos & Choose Template</h2>
          <p className="mt-1 text-sm text-slatebg">Limit: {MAX_PHOTOS} photos max ({MAX_SIZE_MB} MB each). Each photo gets an ID (P1, P2...).</p>
        </div>
        <span className="rounded-full border border-[#dfd8ca] bg-cream px-3 py-1 text-xs font-bold text-navy">
          {report.photos.length} / {MAX_PHOTOS}
        </span>
      </div>

      {/* Template selector */}
      <div className="rounded-2xl border border-[#e5dfd3] bg-cream/60 p-4">
        <div className="mb-2 text-xs font-bold uppercase tracking-wider text-navy">Report Template</div>
        <div className="grid gap-2 sm:grid-cols-4">
          {REPORT_TEMPLATES.map((tpl) => (
            <button
              key={tpl}
              type="button"
              onClick={() => handleTemplateChange(tpl)}
              className={`rounded-full px-3 py-2 text-xs font-semibold transition ${
                report.template === tpl ? 'bg-navy text-white shadow-sm' : 'border border-[#d6cfc2] bg-white text-navy hover:bg-cream'
              }`}
            >
              {tpl}
            </button>
          ))}
        </div>
      </div>

      {/* Privacy Notice & Mandatory Consent */}
      <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="space-y-1 leading-relaxed">
            <p><strong>Privacy Notice:</strong> Uploaded photos, their photo types, and property details are sent to <strong>Groq</strong> for processing solely to draft visual condition findings. Photos are stored locally until you delete the report.</p>
            <p>Ensure you have permission to upload these photos and avoid including people, sensitive documents, or security codes. Please review <a href="https://console.groq.com/docs/legal" target="_blank" rel="noreferrer" className="underline font-semibold">Groq&apos;s data policy</a> before uploading private client photos.</p>
          </div>
        </div>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-white/80 px-3 py-2 font-semibold text-navy">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => handleConsentToggle(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-navy focus:ring-gold"
          />
          I confirm I have permission to upload these photos and consent to sending them to Groq for draft AI analysis.
        </label>
      </div>

      {/* Upload tag + dropzone */}
      <div className="flex items-center gap-2 text-xs">
        <span className="font-semibold text-slatebg">Tag new photos as:</span>
        <select
          value={defaultType}
          onChange={(e) => setDefaultType(e.target.value)}
          className="rounded-full border border-[#d6cfc2] bg-white px-3 py-1 font-semibold text-navy"
        >
          {PHOTO_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition ${
          dragging ? 'border-gold bg-gold/10' : 'border-[#d6cfc2] bg-cream/40 hover:border-gold'
        } ${!consent ? 'opacity-60' : ''}`}
      >
        <input ref={inputRef} type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => handleFiles(e.target.files)} />
        {uploading ? <Loader2 className="mb-2 h-7 w-7 animate-spin text-gold-dark" /> : <UploadCloud className="mb-2 h-8 w-8 text-gold-dark" />}
        <div className="text-sm font-semibold text-navy">{uploading ? 'Uploading...' : 'Drag & drop photos here, or click to select'}</div>
        <div className="mt-1 text-xs text-slatebg">JPG, PNG, WEBP • Max {MAX_SIZE_MB} MB • {MAX_PHOTOS} photos total</div>
      </div>

      {report.photos.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {report.photos.map((p) => (
            <div key={p.id} className="overflow-hidden rounded-2xl border border-[#e5dfd3] bg-white">
              <div className="relative h-36 bg-cream">
                <img src={p.url} alt={p.original_name} className="h-full w-full object-cover" />
                <span className="absolute left-2 top-2 rounded-full bg-navy/90 px-2.5 py-0.5 text-[11px] font-bold text-gold-light">
                  {p.photo_code}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await api.deletePhoto(report.id, p.id);
                    onReportUpdated(await api.getReport(report.id));
                  }}
                  className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="p-2.5 space-y-1.5">
                <div className="truncate text-[11px] text-slatebg">{p.original_name}</div>
                <select
                  value={p.photo_type}
                  onChange={async (e) => {
                    await api.updatePhotoType(report.id, p.id, e.target.value);
                    onReportUpdated(await api.getReport(report.id));
                  }}
                  className="w-full rounded-lg border border-[#e5dfd3] bg-cream/50 px-2 py-1 text-xs font-semibold text-navy"
                >
                  {PHOTO_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <button type="button" onClick={onBack} className="rounded-full border border-[#d6cfc2] px-5 py-2.5 text-sm font-semibold text-navy hover:bg-cream">
          &larr; Back
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={report.photos.length === 0}
          className="rounded-full bg-navy px-7 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-light disabled:opacity-40"
        >
          Continue to AI Analysis &rarr;
        </button>
      </div>
    </div>
  );
};
