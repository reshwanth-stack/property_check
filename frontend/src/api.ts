import type {
  AddressSuggestion,
  DashboardStats,
  HealthStatus,
  InspectionFinding,
  LocationDetails,
  PropertyPhoto,
  PropertyReport,
  User,
} from './types';

export function getToken(): string | null {
  return localStorage.getItem('hc_token');
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem('hc_token', token);
  else localStorage.removeItem('hc_token');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(path, { ...options, headers });
  if (res.status === 204) return undefined as unknown as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  health: () => request<HealthStatus>('/api/health'),
  testAi: () => request<{ configured: boolean; connected: boolean; provider: string; model: string; images_per_request: number; message: string }>('/api/health/ai'),

  register: (body: { full_name: string; email: string; password: string; role: string; company: string; organization_name: string }) =>
    request<{ access_token: string; user: User }>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    request<{ access_token: string; user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request<User>('/api/auth/me'),
  updateMe: (body: { full_name?: string; role?: string; company?: string }) =>
    request<User>('/api/auth/me', { method: 'PATCH', body: JSON.stringify(body) }),

  searchAddress: (q: string) =>
    request<{ query: string; provider: string; results: AddressSuggestion[] }>(`/api/location/search?q=${encodeURIComponent(q)}`),
  locationDetails: (lat: number, lon: number) =>
    request<LocationDetails>(`/api/location/details?lat=${lat}&lon=${lon}`),

  dashboardStats: () => request<DashboardStats>('/api/reports/dashboard/stats'),
  listReports: () => request<PropertyReport[]>('/api/reports'),
  createReport: (body: Partial<PropertyReport>) =>
    request<PropertyReport>('/api/reports', { method: 'POST', body: JSON.stringify(body) }),
  getReport: (id: number) => request<PropertyReport>(`/api/reports/${id}`),
  updateReport: (id: number, body: Partial<PropertyReport>) =>
    request<PropertyReport>(`/api/reports/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteReport: (id: number) => request<void>(`/api/reports/${id}`, { method: 'DELETE' }),

  uploadPhotos: (reportId: number, files: File[], photoTypes: string[], blurredFlags: boolean[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    fd.append('photo_types', photoTypes.join(','));
    fd.append('blurred_flags', blurredFlags.map(String).join(','));
    return request<PropertyPhoto[]>(`/api/reports/${reportId}/photos`, { method: 'POST', body: fd });
  },
  updatePhotoType: (reportId: number, photoId: number, photo_type: string) =>
    request<PropertyPhoto>(`/api/reports/${reportId}/photos/${photoId}`, {
      method: 'PATCH',
      body: JSON.stringify({ photo_type }),
    }),
  deletePhoto: (reportId: number, photoId: number) =>
    request<void>(`/api/reports/${reportId}/photos/${photoId}`, { method: 'DELETE' }),

  analyzeReport: (reportId: number) =>
    request<PropertyReport>(`/api/reports/${reportId}/analyze`, { method: 'POST' }),

  addFinding: (reportId: number, body: Partial<InspectionFinding>) =>
    request<InspectionFinding>(`/api/reports/${reportId}/findings`, { method: 'POST', body: JSON.stringify(body) }),
  updateFinding: (reportId: number, findingId: number, body: Partial<InspectionFinding>) =>
    request<InspectionFinding>(`/api/reports/${reportId}/findings/${findingId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteFinding: (reportId: number, findingId: number) =>
    request<void>(`/api/reports/${reportId}/findings/${findingId}`, { method: 'DELETE' }),

  configureShare: (reportId: number, enabled: boolean, expires_in_days: number) =>
    request<PropertyReport>(`/api/reports/${reportId}/share`, {
      method: 'POST',
      body: JSON.stringify({ enabled, expires_in_days }),
    }),

  pdfUrl: (id: number, redactLocation = false, redactPhotos = false) =>
    `/api/reports/${id}/pdf?redact_location=${redactLocation}&redact_photos=${redactPhotos}`,
  jsonUrl: (id: number, redactLocation = false, redactPhotos = false) =>
    `/api/reports/${id}/json?redact_location=${redactLocation}&redact_photos=${redactPhotos}`,
};
