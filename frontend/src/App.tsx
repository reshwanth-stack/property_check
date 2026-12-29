import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, ShieldCheck, MapPin, Sparkles, FileCheck2 } from 'lucide-react';
import { api } from './api';
import { AuthModal } from './components/AuthModal';
import { Dashboard } from './components/Dashboard';
import { Navbar, type ActiveView } from './components/Navbar';
import { PropertyMap } from './components/PropertyMap';
import { SampleReport } from './components/SampleReport';
import { SettingsPage } from './components/SettingsPage';
import { Step1Location } from './components/Step1Location';
import { Step2Photos } from './components/Step2Photos';
import { Step3Analyze } from './components/Step3Analyze';
import { Step4Review } from './components/Step4Review';
import { Step5Export } from './components/Step5Export';
import type { HealthStatus, PropertyReport } from './types';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('workspace');
  const [step, setStep] = useState(1);
  const [report, setReport] = useState<PropertyReport | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const notify = (type: 'success' | 'error', msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4500);
  };

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
    const savedId = localStorage.getItem('hc_active_report_id');
    if (savedId) {
      api.getReport(Number(savedId))
        .then((r) => setReport(r))
        .catch(() => localStorage.removeItem('hc_active_report_id'));
    }
  }, []);

  const handleReportUpdate = (r: PropertyReport) => {
    setReport(r);
    localStorage.setItem('hc_active_report_id', String(r.id));
  };

  const handleNavigate = (view: ActiveView, sectionId?: string) => {
    setActiveView(view);
    if (sectionId) {
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNewReport = () => {
    setReport(null);
    localStorage.removeItem('hc_active_report_id');
    setStep(1);
    handleNavigate('workspace', 'report-tool');
  };

  return (
    <div className="min-h-screen bg-cream text-navy">
      <Navbar activeView={activeView} onNavigate={handleNavigate} onOpenAuth={() => setAuthOpen(true)} />

      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full border border-[#dfd8ca] bg-navy px-5 py-3 text-sm font-medium text-white shadow-xl">
          {toast.type === 'success' ? <CheckCircle2 className="h-4 w-4 text-gold-light" /> : <AlertCircle className="h-4 w-4 text-red-400" />}
          <span>{toast.msg}</span>
        </div>
      )}

      {activeView === 'dashboard' && (
        <Dashboard
          onOpenReport={(r) => {
            handleReportUpdate(r);
            setStep(r.current_step || 1);
            handleNavigate('workspace', 'report-tool');
          }}
          onNewReport={handleNewReport}
          onNotify={notify}
        />
      )}

      {activeView === 'sample' && <SampleReport />}
      {activeView === 'settings' && <SettingsPage health={health} />}

      {activeView === 'workspace' && (
        <main>
          {/* Hero */}
          <section className="no-print mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-gold-dark">
                <ShieldCheck className="h-3.5 w-3.5" /> Evidence-Based Drafting Assistant
              </span>
              <h1 className="mt-4 font-serif text-4xl font-bold leading-tight text-navy sm:text-5xl">
                Turn property photos & location context into structured condition drafts.
              </h1>
              <p className="mt-3 text-base text-slatebg">
                HomeCheck AI assists inspectors, agents, landlords, and buyers by drafting evidence-cited condition reports—while keeping a qualified human in complete control of review and approval.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  onClick={() => document.getElementById('report-tool')?.scrollIntoView({ behavior: 'smooth' })}
                  className="rounded-full bg-navy px-7 py-3 text-sm font-semibold text-white shadow-sm hover:bg-navy-light"
                >
                  Start Report Tool
                </button>
                <button
                  onClick={() => handleNavigate('sample')}
                  className="rounded-full border border-[#d6cfc2] bg-white px-7 py-3 text-sm font-semibold text-navy hover:bg-cream"
                >
                  View Sample Report
                </button>
              </div>
            </div>
          </section>

          {/* Report Tool: Two-Column Split */}
          <section id="report-tool" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            <div className="no-print mb-5 flex flex-wrap items-center gap-2">
              {[
                [1, '1. Locate'],
                [2, '2. Photos & Template'],
                [3, '3. AI Analysis'],
                [4, '4. Review & Edit'],
                [5, '5. Approve & Export'],
              ].map(([num, label]) => (
                <button
                  key={String(num)}
                  type="button"
                  onClick={() => {
                    if (Number(num) === 1 || report) setStep(Number(num));
                  }}
                  disabled={Number(num) > 1 && !report}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                    step === num
                      ? 'bg-navy text-white shadow-sm'
                      : 'border border-[#dfd8ca] bg-white text-slatebg hover:text-navy disabled:opacity-40'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                {step === 1 && <Step1Location report={report} onReportSaved={handleReportUpdate} onNext={() => setStep(2)} onNotify={notify} />}
                {step === 2 && report && <Step2Photos report={report} onReportUpdated={handleReportUpdate} onBack={() => setStep(1)} onNext={() => setStep(3)} onNotify={notify} />}
                {step === 3 && report && <Step3Analyze report={report} health={health} onReportUpdated={handleReportUpdate} onBack={() => setStep(2)} onNext={() => setStep(4)} onNotify={notify} />}
                {step === 4 && report && <Step4Review report={report} onReportUpdated={handleReportUpdate} onBack={() => setStep(3)} onNext={() => setStep(5)} onNotify={notify} />}
                {step === 5 && report && <Step5Export report={report} onReportUpdated={handleReportUpdate} onBack={() => setStep(4)} onNotify={notify} />}
              </div>
              <div className="no-print lg:col-span-5">
                <PropertyMap
                  latitude={report?.latitude ?? null}
                  longitude={report?.longitude ?? null}
                  address={report?.address ?? ''}
                  elevation={report?.elevation ?? null}
                  elevationUnit={report?.elevation_unit ?? 'm'}
                  elevationStatus={report?.elevation_status ?? 'Elevation not available'}
                  nearbyPlaces={report?.nearby_places ?? []}
                />
              </div>
            </div>
          </section>

          {/* Features */}
          <section id="features" className="no-print scroll-mt-24 mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <h2 className="font-serif text-3xl font-bold text-navy">Built for Careful Documentation</h2>
            <div className="mt-6 grid gap-5 md:grid-cols-3">
              {[
                { icon: MapPin, title: 'Confirmed Location Context', desc: 'Geocodes addresses, checks elevation and Street View dates, and plots nearby hospitals, schools, supermarkets, and transport.' },
                { icon: Sparkles, title: 'Conservative AI Vision', desc: 'Groq drafts structured findings strictly from visible photo evidence, separating Visual Observation, AI Inference, and User-Entered notes.' },
                { icon: FileCheck2, title: 'Audit Trail & Human Sign-Off', desc: 'Every human edit is logged with who and when. Reports stay draft until an inspector reviews and explicitly approves export.' },
              ].map((item) => (
                <div key={item.title} className="rounded-3xl border border-[#dfd8ca] bg-white p-6 shadow-sm">
                  <item.icon className="mb-3 h-7 w-7 text-gold-dark" />
                  <h3 className="font-serif text-lg font-bold text-navy">{item.title}</h3>
                  <p className="mt-1.5 text-sm text-slatebg">{item.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* How It Works */}
          <section id="how-it-works" className="no-print scroll-mt-24 mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-navy p-8 text-cream shadow-sm">
              <span className="text-xs font-bold uppercase tracking-widest text-gold-light">How It Works</span>
              <h2 className="mt-1 font-serif text-3xl font-bold">Three Clear Stages</h2>
              <div className="mt-6 grid gap-5 md:grid-cols-3">
                {[
                  ['1. Locate & Upload', 'Confirm the property pin on the map, select a report template, consent to privacy terms, and upload up to 10 labeled photos.'],
                  ['2. Draft with AI', 'Run batched Groq visual analysis to populate structured findings with linked photo IDs and separate rating, severity, and urgency.'],
                  ['3. Review & Export', 'Verify or edit findings in the autosaved review workspace, check the audit log, sign off, and export PDF, JSON, or a share link.'],
                ].map(([t, d]) => (
                  <div key={t} className="rounded-2xl bg-white/10 p-5">
                    <h3 className="font-serif text-lg font-bold text-gold-light">{t}</h3>
                    <p className="mt-1.5 text-sm text-cream/85">{d}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </main>
      )}

      <footer className="no-print border-t border-[#e5dfd3] bg-white/70 py-6 text-center text-xs text-slatebg">
        HomeCheck AI — Preliminary evidence-based drafting tool. Does not replace a licensed physical property inspection.
      </footer>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onNotify={notify} />
    </div>
  );
}
