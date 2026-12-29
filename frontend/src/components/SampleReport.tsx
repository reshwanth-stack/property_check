import React from 'react';
import { AlertCircle } from 'lucide-react';

export const SampleReport: React.FC = () => {
  const sampleFindings = [
    {
      cat: 'Exterior',
      obs: 'Minor hairline stucco cracking noted on the south-facing elevation below the ground-floor window sill.',
      rating: 'Fair',
      sev: 'Minor',
      urg: 'Monitor',
      conf: '82%',
      src: 'Visual Observation',
      photos: 'P1, P2',
    },
    {
      cat: 'Roof',
      obs: 'Upper slope behind the chimney is obscured from ground-level view; condition cannot be assessed.',
      rating: 'Unknown',
      sev: 'Unknown',
      urg: 'Unknown',
      conf: '25%',
      src: 'AI Inference',
      photos: 'P1',
    },
    {
      cat: 'Electrical',
      obs: 'Sub-panel door is closed in submitted image; internal breakers and wiring are not visible.',
      rating: 'Unknown',
      sev: 'Unknown',
      urg: 'Soon',
      conf: '30%',
      src: 'Visual Observation',
      photos: 'P4',
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-start gap-3 rounded-2xl border border-gold/50 bg-gold/10 p-4 text-sm text-navy">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-gold-dark" />
        <div>
          <strong>Sample only – not a real analysis.</strong> This fixed demonstration shows how evidence-based findings, source types, photo IDs, and human-review fields appear in a completed HomeCheck AI report. It is never mixed with real user data.
        </div>
      </div>

      <div className="space-y-5 rounded-3xl border border-[#dfd8ca] bg-white p-8 shadow-sm">
        <div className="border-b border-[#ece6da] pb-4">
          <div className="text-xs font-bold uppercase tracking-widest text-gold-dark">Demo Mode • Residential Template</div>
          <h1 className="mt-1 font-serif text-3xl font-bold text-navy">PROP-DEMO-01 — 100 Example Terrace</h1>
          <p className="mt-1 text-sm text-slatebg">Synthetic example property • Overall Rating: Fair • Human Sign-Off Required</p>
        </div>

        <div className="space-y-3">
          {sampleFindings.map((f, i) => (
            <div key={i} className="rounded-2xl border border-[#e5dfd3] bg-cream/50 p-4 text-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-navy px-2.5 py-0.5 font-bold text-white">{f.cat}</span>
                <span className="rounded-full border border-[#d6cfc2] bg-white px-2.5 py-0.5 font-semibold text-navy">{f.src}</span>
                <span className="font-semibold text-gold-dark">Rating: {f.rating}</span>
                <span className="text-slatebg">Sev: {f.sev}</span>
                <span className="text-slatebg">Urg: {f.urg}</span>
                <span className="text-slatebg">Conf: {f.conf}</span>
                <span className="text-slatebg">Photos: {f.photos}</span>
              </div>
              <p className="mt-2 text-navy">{f.obs}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
