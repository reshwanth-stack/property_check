import React, { useState } from 'react';
import { CheckCircle2, XCircle, Shield, Loader2, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { AiHealthResult, HealthStatus } from '../types';

interface SettingsPageProps {
  health: HealthStatus | null;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ health }) => {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<AiHealthResult | null>(null);

  const handleTestAi = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      setTestResult(await api.testAi());
    } catch (err) {
      setTestResult({
        configured: Boolean(health?.groq_configured),
        connected: false,
        provider: 'Groq',
        model: health?.groq_model || 'qwen/qwen3.8-27b',
        images_per_request: health?.groq_images_per_request || 3,
        message: err instanceof Error ? err.message : 'Test request failed.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="font-serif text-3xl font-bold text-navy">Setup & Configuration Status</h1>
        <p className="mt-1 text-sm text-slatebg">
          Displays only whether each server-side setting is configured. API keys are never exposed in the browser.
        </p>
      </div>

      <div className="space-y-3 rounded-3xl border border-[#dfd8ca] bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cream p-4">
          <div>
            <div className="font-bold text-navy">Groq API</div>
            <div className="text-xs text-slatebg">
              Model: <strong>{health?.groq_model || 'qwen/qwen3.8-27b'}</strong> • Batch size: <strong>{health?.groq_images_per_request || 3} photos/request</strong> (env: <code className="font-mono">GROQ_API_KEY</code>)
            </div>
          </div>
          <div className="flex items-center gap-2">
            {health?.groq_configured ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" /> Configured
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                <XCircle className="h-4 w-4" /> Not Configured
              </span>
            )}
            <button
              type="button"
              onClick={handleTestAi}
              disabled={testing}
              className="inline-flex items-center gap-1.5 rounded-full bg-navy px-4 py-1.5 text-xs font-semibold text-white hover:bg-navy-light disabled:opacity-60"
            >
              {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-gold-light" />}
              Test AI Connection
            </button>
          </div>
        </div>

        {testResult && (
          <div className={`rounded-2xl border p-3.5 text-xs ${testResult.connected ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-950'}`}>
            <strong>{testResult.connected ? 'Connection OK:' : 'Connection Issue:'}</strong> {testResult.message}
          </div>
        )}

        <div className="flex items-center justify-between rounded-2xl bg-cream p-4">
          <div>
            <div className="font-bold text-navy">Interactive Maps & Open Data Services</div>
            <div className="text-xs text-slatebg">
              Leaflet • OpenStreetMap (Nominatim & Overpass) • Esri World Imagery • Open-Meteo Elevation (no API key required)
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" /> Ready
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-cream p-4">
          <div>
            <div className="font-bold text-navy">Nominatim Contact Email</div>
            <div className="text-xs text-slatebg">Sent in backend User-Agent header (env: <code className="font-mono">NOMINATIM_EMAIL</code>)</div>
          </div>
          {health?.nominatim_email_configured ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" /> Configured
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
              Optional / Default
            </span>
          )}
        </div>

        <div className="flex items-start gap-2 rounded-2xl border border-[#e5dfd3] p-4 text-xs text-slatebg">
          <Shield className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
          <p>
            Add <code className="font-mono">GROQ_API_KEY</code> (from <a href="https://console.groq.com" target="_blank" rel="noreferrer" className="underline">console.groq.com</a>) to your server-side <code className="font-mono">.env</code> file and restart the FastAPI backend.
          </p>
        </div>
      </div>
    </div>
  );
};
