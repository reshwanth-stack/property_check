from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    role: str = "Inspector"
    company: str = ""
    organization_name: str = ""


class UserLogin(BaseModel):
    email: str
    password: str


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = None
    company: Optional[str] = None


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    company: str
    organization_id: Optional[int]
    created_at: datetime

    class Config:
        from_attributes = True


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class PhotoOut(BaseModel):
    id: int
    report_id: int
    photo_code: str
    filename: str
    original_name: str
    photo_type: str
    content_type: str
    file_size: int
    url: str
    blurred_by_user: bool
    uploaded_at: datetime

    class Config:
        from_attributes = True


class PhotoTypeUpdate(BaseModel):
    photo_type: str


class AuditLogOut(BaseModel):
    id: int
    report_id: int
    actor: str
    action: str
    target: str
    details: str
    previous_value: str
    new_value: str
    timestamp: datetime

    class Config:
        from_attributes = True


class FindingBase(BaseModel):
    category: str
    observation: str
    explanation: str = ""
    condition_rating: str = "Unknown"
    severity: str = "Unknown"
    urgency: str = "Unknown"
    confidence_score: float = 0.0
    supporting_photo_ids: List[str] = Field(default_factory=list)
    recommended_action: str = ""
    source_type: str = "User-Entered"
    verification_status: str = "Human Edited"
    verify_on_site: bool = False
    inspector_notes: str = ""


class FindingCreate(FindingBase):
    pass


class FindingUpdate(BaseModel):
    category: Optional[str] = None
    observation: Optional[str] = None
    explanation: Optional[str] = None
    condition_rating: Optional[str] = None
    severity: Optional[str] = None
    urgency: Optional[str] = None
    confidence_score: Optional[float] = None
    supporting_photo_ids: Optional[List[str]] = None
    recommended_action: Optional[str] = None
    source_type: Optional[str] = None
    verification_status: Optional[str] = None
    verify_on_site: Optional[bool] = None
    inspector_notes: Optional[str] = None


class FindingOut(FindingBase):
    id: int
    report_id: int
    original_ai_snapshot: Optional[Dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ReportCreate(BaseModel):
    address: str
    resolved_address: str = ""
    address_confirmed: bool = False
    template: str = "Residential"
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    elevation: Optional[float] = None
    elevation_unit: str = "m"
    elevation_status: str = "Not available"
    street_view_available: bool = False
    street_view_date: str = ""
    nearby_places: List[Any] = Field(default_factory=list)
    location_meta: Dict[str, Any] = Field(default_factory=dict)


class ReportUpdate(BaseModel):
    address: Optional[str] = None
    resolved_address: Optional[str] = None
    address_confirmed: Optional[bool] = None
    template: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    elevation: Optional[float] = None
    elevation_unit: Optional[str] = None
    elevation_status: Optional[str] = None
    street_view_available: Optional[bool] = None
    street_view_date: Optional[str] = None
    nearby_places: Optional[List[Any]] = None
    location_meta: Optional[Dict[str, Any]] = None
    status: Optional[str] = None
    current_step: Optional[int] = None
    consent_given: Optional[bool] = None
    form_fields: Optional[Dict[str, Any]] = None
    overall_condition: Optional[str] = None
    exterior_notes: Optional[str] = None
    roof_notes: Optional[str] = None
    interior_notes: Optional[str] = None
    kitchen_notes: Optional[str] = None
    bathroom_notes: Optional[str] = None
    electrical_notes: Optional[str] = None
    major_defects: Optional[List[str]] = None
    recommended_repairs: Optional[List[str]] = None
    inspector_name: Optional[str] = None
    inspector_comments: Optional[str] = None
    is_approved: Optional[bool] = None


class ShareConfig(BaseModel):
    enabled: bool
    expires_in_days: int = 7


class ReportOut(BaseModel):
    id: int
    property_code: str
    version: int
    template: str
    owner_id: Optional[int]
    organization_id: Optional[int]
    address: str
    resolved_address: str
    address_confirmed: bool
    latitude: Optional[float]
    longitude: Optional[float]
    elevation: Optional[float]
    elevation_unit: str
    elevation_status: str
    street_view_available: bool
    street_view_date: str
    nearby_places: List[Any]
    location_meta: Dict[str, Any]
    status: str
    current_step: int
    consent_given: bool
    form_fields: Dict[str, Any]
    overall_condition: str
    exterior_notes: str
    roof_notes: str
    interior_notes: str
    kitchen_notes: str
    bathroom_notes: str
    electrical_notes: str
    major_defects: List[str]
    recommended_repairs: List[str]
    inspector_name: str
    inspector_comments: str
    is_approved: bool
    approved_at: Optional[datetime]
    share_token: Optional[str]
    share_enabled: bool
    share_expires_at: Optional[datetime]
    ai_model_used: str
    ai_disclaimer: str
    created_at: datetime
    updated_at: datetime
    photos: List[PhotoOut] = Field(default_factory=list)
    findings: List[FindingOut] = Field(default_factory=list)
    audit_logs: List[AuditLogOut] = Field(default_factory=list)

    class Config:
        from_attributes = True


class DashboardStats(BaseModel):
    total_properties: int
    pending_inspections: int
    completed_reports: int
    total_photos: int
    quality_metrics: Dict[str, Any]
    recent_reports: List[ReportOut]
