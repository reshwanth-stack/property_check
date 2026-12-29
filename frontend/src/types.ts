export const PHOTO_TYPES = [
  'Exterior',
  'Roof',
  'Living Room',
  'Bedrooms',
  'Kitchen',
  'Bathrooms',
  'Electrical Panel',
  'Plumbing',
  'Structural Defects',
  'Other Areas',
] as const;

export const REPORT_TEMPLATES = [
  'Residential',
  'Commercial',
  'Rental Handover',
  'Maintenance Check',
] as const;

export const CONDITION_RATINGS = ['Excellent', 'Good', 'Fair', 'Poor', 'Critical', 'Unknown'] as const;
export const SEVERITIES = ['None', 'Minor', 'Moderate', 'Major', 'Critical', 'Unknown'] as const;
export const URGENCIES = ['Routine', 'Monitor', 'Soon', 'Immediate', 'Unknown'] as const;
export const SOURCE_TYPES = [
  'Visual Observation',
  'Map-Derived Context',
  'AI Inference',
  'User-Entered',
] as const;

export const FINDING_CATEGORIES = [
  'Exterior',
  'Roof',
  'Interior',
  'Kitchen',
  'Bathroom',
  'Electrical',
  'Plumbing',
  'Structural Defects',
  'Other Areas',
] as const;

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: 'Owner' | 'Inspector' | 'Viewer' | string;
  company: string;
  organization_id: number | null;
  created_at: string;
}

export interface NearbyPlace {
  name: string;
  category: string;
  lat: number;
  lon: number;
  distance_km: number;
  address?: string;
}

export interface AddressSuggestion {
  display_name: string;
  lat: number;
  lon: number;
  type: string;
  provider?: string;
}

export interface LocationDetails {
  lat: number;
  lon: number;
  elevation: number | null;
  elevation_unit: string;
  elevation_status: string;
  elevation_source: string;
  street_view_available: boolean;
  street_view_date: string;
  street_view_note: string;
  nearby_places: NearbyPlace[];
  nearby_status: string;
  nearby_source: string;
}

export interface PropertyPhoto {
  id: number;
  report_id: number;
  photo_code: string;
  filename: string;
  original_name: string;
  photo_type: string;
  content_type: string;
  file_size: number;
  url: string;
  blurred_by_user: boolean;
  uploaded_at: string;
}

export interface AuditLogEntry {
  id: number;
  report_id: number;
  actor: string;
  action: string;
  target: string;
  details: string;
  previous_value: string;
  new_value: string;
  timestamp: string;
}

export interface InspectionFinding {
  id: number;
  report_id: number;
  category: string;
  observation: string;
  explanation: string;
  condition_rating: string;
  severity: string;
  urgency: string;
  confidence_score: number;
  supporting_photo_ids: string[];
  recommended_action: string;
  source_type: string;
  verification_status: string;
  verify_on_site: boolean;
  inspector_notes: string;
  original_ai_snapshot: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface PropertyReport {
  id: number;
  property_code: string;
  version: number;
  template: string;
  owner_id: number | null;
  organization_id: number | null;
  address: string;
  resolved_address: string;
  address_confirmed: boolean;
  latitude: number | null;
  longitude: number | null;
  elevation: number | null;
  elevation_unit: string;
  elevation_status: string;
  street_view_available: boolean;
  street_view_date: string;
  nearby_places: NearbyPlace[];
  location_meta: Record<string, unknown>;
  status: string;
  current_step: number;
  consent_given: boolean;
  form_fields: Record<string, string>;
  overall_condition: string;
  exterior_notes: string;
  roof_notes: string;
  interior_notes: string;
  kitchen_notes: string;
  bathroom_notes: string;
  electrical_notes: string;
  major_defects: string[];
  recommended_repairs: string[];
  inspector_name: string;
  inspector_comments: string;
  is_approved: boolean;
  approved_at: string | null;
  share_token: string | null;
  share_enabled: boolean;
  share_expires_at: string | null;
  ai_model_used: string;
  ai_disclaimer: string;
  created_at: string;
  updated_at: string;
  photos: PropertyPhoto[];
  findings: InspectionFinding[];
  audit_logs: AuditLogEntry[];
}

export interface DashboardStats {
  total_properties: number;
  pending_inspections: number;
  completed_reports: number;
  total_photos: number;
  quality_metrics: {
    field_completion_rate: number | null;
    correction_rate: number | null;
    inspector_agreement_rate: number | null;
    total_ai_findings: number;
    note: string;
  };
  recent_reports: PropertyReport[];
}

export interface HealthStatus {
  status: string;
  service: string;
  version: string;
  ai_provider: string;
  groq_configured: boolean;
  groq_model: string;
  groq_images_per_request: number;
  nominatim_email_configured: boolean;
  maps_provider: string;
  templates: string[];
}

export interface AiHealthResult {
  configured: boolean;
  connected: boolean;
  provider: string;
  model: string;
  images_per_request: number;
  message: string;
}
