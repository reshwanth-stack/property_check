from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, Boolean, Text, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Organization(Base):
    __tablename__ = "organizations"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    created_at = Column(DateTime, default=utcnow)

    users = relationship("User", back_populates="organization")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(30), default="Inspector")  # Owner, Inspector, Viewer
    company = Column(String(160), default="")
    organization_id = Column(Integer, ForeignKey("organizations.id"), nullable=True)
    created_at = Column(DateTime, default=utcnow)

    organization = relationship("Organization", back_populates="users")
    reports = relationship("PropertyReport", back_populates="owner")


class PropertyReport(Base):
    __tablename__ = "property_reports"

    id = Column(Integer, primary_key=True, index=True)
    property_code = Column(String(40), index=True, nullable=False)  # e.g., PROP-1001
    version = Column(Integer, default=1)
    template = Column(String(60), default="Residential")  # Residential, Commercial, Rental Handover, Maintenance Check

    owner_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id"), nullable=True, index=True)

    # Location
    address = Column(String(500), nullable=False)
    resolved_address = Column(String(500), default="")
    address_confirmed = Column(Boolean, default=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    elevation = Column(Float, nullable=True)
    elevation_unit = Column(String(16), default="m")
    elevation_status = Column(String(40), default="Not available")
    street_view_available = Column(Boolean, default=False)
    street_view_date = Column(String(40), default="")
    nearby_places = Column(JSON, default=list)
    location_meta = Column(JSON, default=dict)

    # Workflow status
    status = Column(String(40), default="draft")  # draft, in_review, approved
    current_step = Column(Integer, default=1)
    consent_given = Column(Boolean, default=False)

    # 30+ structured form fields
    form_fields = Column(JSON, default=dict)

    # Summary notes
    overall_condition = Column(String(40), default="Unknown")
    exterior_notes = Column(Text, default="")
    roof_notes = Column(Text, default="")
    interior_notes = Column(Text, default="")
    kitchen_notes = Column(Text, default="")
    bathroom_notes = Column(Text, default="")
    electrical_notes = Column(Text, default="")
    major_defects = Column(JSON, default=list)
    recommended_repairs = Column(JSON, default=list)

    # Approval & Inspector
    inspector_name = Column(String(120), default="")
    inspector_comments = Column(Text, default="")
    is_approved = Column(Boolean, default=False)
    approved_at = Column(DateTime, nullable=True)

    # Share link
    share_token = Column(String(64), unique=True, nullable=True, index=True)
    share_enabled = Column(Boolean, default=False)
    share_expires_at = Column(DateTime, nullable=True)

    # AI metadata & disclaimer
    ai_model_used = Column(String(80), default="")
    ai_disclaimer = Column(
        Text,
        default="AI observations are preliminary draft findings based only on visible evidence in uploaded photos and do not replace a physical inspection by a qualified professional.",
    )

    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    owner = relationship("User", back_populates="reports")
    photos = relationship("PropertyPhoto", back_populates="report", cascade="all, delete-orphan")
    findings = relationship("InspectionFinding", back_populates="report", cascade="all, delete-orphan")
    audit_logs = relationship("AuditLog", back_populates="report", cascade="all, delete-orphan")


class PropertyPhoto(Base):
    __tablename__ = "property_photos"

    id = Column(Integer, primary_key=True, index=True)
    report_id = Column(Integer, ForeignKey("property_reports.id"), nullable=False, index=True)
    photo_code = Column(String(16), nullable=False)  # P1, P2, ...
    filename = Column(String(255), nullable=False)
    original_name = Column(String(255), nullable=False)
    photo_type = Column(String(80), default="Other Areas")
    content_type = Column(String(80), default="image/jpeg")
    file_size = Column(Integer, default=0)
    url = Column(String(500), nullable=False)
    blurred_by_user = Column(Boolean, default=False)
    uploaded_at = Column(DateTime, default=utcnow)

    report = relationship("PropertyReport", back_populates="photos")


class InspectionFinding(Base):
    __tablename__ = "inspection_findings"

    id = Column(Integer, primary_key=True, index=True)
    report_id = Column(Integer, ForeignKey("property_reports.id"), nullable=False, index=True)
    category = Column(String(80), nullable=False)
    observation = Column(Text, nullable=False)
    explanation = Column(Text, default="")
    condition_rating = Column(String(40), default="Unknown")  # Excellent, Good, Fair, Poor, Critical, Unknown
    severity = Column(String(40), default="Unknown")  # None, Minor, Moderate, Major, Critical, Unknown
    urgency = Column(String(40), default="Unknown")  # Routine, Monitor, Soon, Immediate, Unknown
    confidence_score = Column(Float, default=0.0)
    supporting_photo_ids = Column(JSON, default=list)  # ["P1", "P2"]
    recommended_action = Column(Text, default="")
    source_type = Column(String(60), default="AI Inference")  # Visual Observation, Map-Derived Context, AI Inference, User-Entered
    verification_status = Column(String(60), default="AI Generated")  # AI Generated, Human Edited, Verified, Needs Inspection, Unknown
    verify_on_site = Column(Boolean, default=False)
    inspector_notes = Column(Text, default="")
    original_ai_snapshot = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    report = relationship("PropertyReport", back_populates="findings")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    report_id = Column(Integer, ForeignKey("property_reports.id"), nullable=False, index=True)
    actor = Column(String(120), default="System")
    action = Column(String(80), nullable=False)  # ai_generated, human_edit, finding_added, finding_deleted, approved, share_updated
    target = Column(String(160), default="")
    details = Column(Text, default="")
    previous_value = Column(Text, default="")
    new_value = Column(Text, default="")
    timestamp = Column(DateTime, default=utcnow)

    report = relationship("PropertyReport", back_populates="audit_logs")
