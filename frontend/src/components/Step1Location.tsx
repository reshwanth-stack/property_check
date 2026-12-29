import React, { useState } from 'react';
import { CheckCircle2, Loader2, MapPin, Search, AlertCircle } from 'lucide-react';
import { api } from '../api';
import type { AddressSuggestion, PropertyReport } from '../types';

interface Step1LocationProps {
  report: PropertyReport | null;
  onReportSaved: (report: PropertyReport) => void;
  onNext: () => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const Step1Location: React.FC<Step1LocationProps> = ({ report, onReportSaved, onNext, onNotify }) => {
  const [query, setQuery] = useState(report?.address || '');
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (query.trim().length < 3) {
      setError('Enter at least 3 characters to locate an address.');
      return;
    }
    setError('');
    setSearching(true);
    try {
      const res = await api.searchAddress(query.trim());
      setSuggestions(res.results);
      if (!res.results.length) setError('No matching addresses found. Try adding city, state, or postal code.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed map lookup.');
    } finally {
      setSearching(false);
    }
  };

  const handlePick = async (item: AddressSuggestion) => {
    setSuggestions([]);
    setQuery(item.display_name);
    setLoadingDetails(true);
    setError('');
    try {
      const details = await api.locationDetails(item.lat, item.lon);
      const payload = {
        address: item.display_name,
        resolved_address: item.display_name,
        address_confirmed: false,
        latitude: item.lat,
        longitude: item.lon,
        elevation: details.elevation,
        elevation_unit: details.elevation_unit,
        elevation_status: details.elevation_status,
        street_view_available: details.street_view_available,
        street_view_date: details.street_view_date,
        nearby_places: details.nearby_places,
        location_meta: {
          elevation_source: details.elevation_source,
          nearby_source: details.nearby_source,
          street_view_note: details.street_view_note,
        },
      };
      const saved = report ? await api.updateReport(report.id, payload) : await api.createReport(payload);
      onReportSaved(saved);
      onNotify('success', 'Address resolved. Please confirm the pin before continuing.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load location context.';
      setError(msg);
      onNotify('error', msg);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleConfirm = async () => {
    if (!report) return;
    const saved = await api.updateReport(report.id, { address_confirmed: true });
    onReportSaved(saved);
    onNotify('success', 'Property address and map pin confirmed.');
  };

  return (
    <div className="space-y-5 rounded-3xl border border-[#dfd8ca] bg-white p-6 shadow-sm">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">Step 1 of 5</span>
        <h2 className="mt-1 font-serif text-2xl font-bold text-navy">Locate the Property</h2>
        <p className="mt-1 text-sm text-slatebg">
          Geocode the address, review nearby context, and confirm the map pin before analysis.
        </p>
      </div>

      <form onSubmit={handleSearch} className="relative">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <MapPin className="absolute left-4 top-3 h-4 w-4 text-gold-dark" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter street address, city, and postcode"
              className="w-full rounded-full border border-[#d6cfc2] bg-cream/40 py-2.5 pl-11 pr-4 text-sm text-navy focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20"
            />
          </div>
          <button
            type="submit"
            disabled={searching || loadingDetails}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-navy px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-light disabled:opacity-60"
          >
            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Locate
          </button>
        </div>

        {suggestions.length > 0 && (
          <div className="absolute left-0 right-0 z-30 mt-2 max-h-60 overflow-y-auto rounded-2xl border border-[#dfd8ca] bg-white shadow-xl">
            {suggestions.map((s, idx) => (
              <button
                key={`${s.lat}-${s.lon}-${idx}`}
                type="button"
                onClick={() => handlePick(s)}
                className="flex w-full items-start gap-2.5 border-b border-[#f0ebe1] px-4 py-3 text-left text-sm transition last:border-0 hover:bg-cream"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
                <div>
                  <div className="font-medium text-navy">{s.display_name}</div>
                  <div className="text-[11px] text-slatebg">{s.lat.toFixed(5)}, {s.lon.toFixed(5)}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </form>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loadingDetails && (
        <div className="flex items-center gap-2 rounded-2xl bg-cream p-4 text-sm text-navy">
          <Loader2 className="h-4 w-4 animate-spin text-gold-dark" /> Retrieving coordinates, elevation, Street View date, and nearby amenities...
        </div>
      )}

      {report && report.latitude !== null && report.longitude !== null && (
        <div className="space-y-4 rounded-2xl border border-[#e5dfd3] bg-cream/70 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slatebg">Resolved Address</div>
              <div className="mt-0.5 text-sm font-semibold text-navy">{report.resolved_address || report.address}</div>
            </div>
            {report.address_confirmed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" /> Confirmed
              </span>
            ) : (
              <button
                type="button"
                onClick={handleConfirm}
                className="rounded-full bg-gold px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-gold-dark"
              >
                Confirm Address & Pin
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl bg-white p-3 border border-[#ece6da]">
              <div className="text-slatebg">Coordinates</div>
              <div className="font-mono font-semibold text-navy">{report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}</div>
            </div>
            <div className="rounded-xl bg-white p-3 border border-[#ece6da]">
              <div className="text-slatebg">Elevation</div>
              <div className="font-semibold text-navy">
                {report.elevation !== null ? `${report.elevation} ${report.elevation_unit}` : 'Not available'}
              </div>
            </div>
            <div className="rounded-xl bg-white p-3 border border-[#ece6da]">
              <div className="text-slatebg">Nearby Places</div>
              <div className="font-semibold text-navy">{report.nearby_places.length > 0 ? `${report.nearby_places.length} found` : 'Not available'}</div>
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onNext}
          disabled={!report || !report.address_confirmed}
          className="rounded-full bg-navy px-7 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-light disabled:cursor-not-allowed disabled:opacity-40"
        >
          Continue to Photos & Template &rarr;
        </button>
      </div>
    </div>
  );
};
