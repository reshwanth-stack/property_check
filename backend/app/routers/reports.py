import secrets
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.auth import get_optional_user
from app.config import ALLOWED_EXTENSIONS, MAX_PHOTOS_PER_REPORT, MAX_UPLOAD_SIZE_MB, UPLOAD_DIR
from app.database import get_db
from app.models import AuditLog, InspectionFinding, PropertyPhoto, PropertyReport, User
from app.schemas import (
    DashboardStats,
    FindingCreate,
    FindingOut,
    FindingUpdate,
    PhotoOut,
    PhotoTypeUpdate,
    ReportCreate,
    ReportOut,
    ReportUpdate,
    ShareConfig,
)

router = APIRouter(prefix="/api/reports", tags=["reports"])


def _get_report_or_404(report_id: int, db: Session) -> PropertyReport:
    report = db.query(PropertyReport).filter(PropertyReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")
    return report


def _log(db: Session, report_id: int, actor: str, action: str, target: str = "", details: str = "", prev: str = "", new: str = ""):
    db.add(
        AuditLog(
            report_id=report_id,
            actor=actor,
            action=action,
            target=target,
            details=details,
            previous_value=prev,
            new_value=new,
        )
    )


@router.get("/dashboard/stats", response_model=DashboardStats)
def dashboard_stats(
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    query = db.query(PropertyReport)
    if current_user:
        query = query.filter((PropertyReport.owner_id == current_user.id) | (PropertyReport.owner_id.is_(None)))
    reports = query.order_by(PropertyReport.updated_at.desc()).all()

    total = len(reports)
    completed = sum(1 for r in reports if r.is_approved or r.status == "approved")
    pending = total - completed
    total_photos = sum(len(r.photos) for r in reports)

    # Real measured quality metrics (never fabricated)
    all_findings = [f for r in reports for f in r.findings]
    ai_findings = [f for f in all_findings if f.original_ai_snapshot]
    edited_ai = [f for f in ai_findings if f.verification_status == "Human Edited"]
    verified_ai = [f for f in ai_findings if f.verification_status == "Verified"]
    fields_total = sum(len(r.form_fields or {}) for r in reports)
    fields_filled = sum(
        1 for r in reports for v in (r.form_fields or {}).values() if v and str(v).strip().lower() not in ("unknown", "not visible", "")
    )

    quality_metrics = {
        "field_completion_rate": round((fields_filled / fields_total) * 100, 1) if fields_total > 0 else None,
        "correction_rate": round((len(edited_ai) / len(ai_findings)) * 100, 1) if ai_findings else None,
        "inspector_agreement_rate": round((len(verified_ai) / len(ai_findings)) * 100, 1) if ai_findings else None,
        "total_ai_findings": len(ai_findings),
        "note": "Calculated strictly from saved inspection records. Shows 'Not measured yet' until AI findings exist.",
    }

    return DashboardStats(
        total_properties=total,
        pending_inspections=pending,
        completed_reports=completed,
        total_photos=total_photos,
        quality_metrics=quality_metrics,
        recent_reports=[ReportOut.model_validate(r) for r in reports[:20]],
    )


@router.get("", response_model=List[ReportOut])
def list_reports(
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    query = db.query(PropertyReport)
    if current_user:
        query = query.filter((PropertyReport.owner_id == current_user.id) | (PropertyReport.owner_id.is_(None)))
    return [ReportOut.model_validate(r) for r in query.order_by(PropertyReport.updated_at.desc()).all()]


@router.post("", response_model=ReportOut, status_code=status.HTTP_201_CREATED)
def create_report(
    payload: ReportCreate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    prop_code = f"PROP-{uuid.uuid4().hex[:6].upper()}"
    report = PropertyReport(
        property_code=prop_code,
        version=1,
        template=payload.template or "Residential",
        owner_id=current_user.id if current_user else None,
        organization_id=current_user.organization_id if current_user else None,
        address=payload.address.strip(),
        resolved_address=payload.resolved_address.strip() or payload.address.strip(),
        address_confirmed=payload.address_confirmed,
        latitude=payload.latitude,
        longitude=payload.longitude,
        elevation=payload.elevation,
        elevation_unit=payload.elevation_unit,
        elevation_status=payload.elevation_status,
        street_view_available=payload.street_view_available,
        street_view_date=payload.street_view_date,
        nearby_places=payload.nearby_places,
        location_meta=payload.location_meta,
        status="draft",
        current_step=1,
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return ReportOut.model_validate(report)


@router.get("/{report_id}", response_model=ReportOut)
def get_report(report_id: int, db: Session = Depends(get_db)):
    return ReportOut.model_validate(_get_report_or_404(report_id, db))


@router.patch("/{report_id}", response_model=ReportOut)
def update_report(
    report_id: int,
    payload: ReportUpdate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    report = _get_report_or_404(report_id, db)
    data = payload.model_dump(exclude_unset=True)
    actor = current_user.full_name if current_user else (data.get("inspector_name") or report.inspector_name or "User")

    if "is_approved" in data:
        if data["is_approved"]:
            inspector = (data.get("inspector_name") or report.inspector_name).strip()
            if not inspector:
                raise HTTPException(status_code=400, detail="Inspector name is required before approving the report.")
            report.approved_at = datetime.now(timezone.utc)
            report.status = "approved"
            _log(db, report.id, inspector, "approved", "Report", f"Report #{report.id} approved by {inspector}")
        else:
            report.approved_at = None
            if report.status == "approved":
                report.status = "in_review"

    for key, value in data.items():
        if key != "is_approved" or value is not None:
            setattr(report, key, value)

    db.commit()
    db.refresh(report)
    return ReportOut.model_validate(report)


@router.delete("/{report_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_report(report_id: int, db: Session = Depends(get_db)):
    report = _get_report_or_404(report_id, db)
    # Delete stored photos from disk
    for photo in report.photos:
        file_path = UPLOAD_DIR / photo.filename
        if file_path.exists():
            file_path.unlink(missing_ok=True)
    db.delete(report)
    db.commit()
    return None


@router.post("/{report_id}/photos", response_model=List[PhotoOut], status_code=status.HTTP_201_CREATED)
async def upload_photos(
    report_id: int,
    files: List[UploadFile] = File(...),
    photo_types: Optional[str] = Form(None),
    blurred_flags: Optional[str] = Form(None),
    db: Session = Depends(get_db),
):
    report = _get_report_or_404(report_id, db)
    existing_count = len(report.photos)
    if existing_count + len(files) > MAX_PHOTOS_PER_REPORT:
        raise HTTPException(
            status_code=400,
            detail=f"Maximum {MAX_PHOTOS_PER_REPORT} photos allowed per report.",
        )

    types_list = [t.strip() for t in photo_types.split(",")] if photo_types else []
    blur_list = [b.strip().lower() == "true" for b in blurred_flags.split(",")] if blurred_flags else []
    saved = []

    for idx, upload in enumerate(files):
        ext = Path(upload.filename or "photo.jpg").suffix.lower() or ".jpg"
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(status_code=400, detail=f"Unsupported file type '{ext}'. Allowed: JPG, PNG, WEBP.")

        content = await upload.read()
        if len(content) / (1024 * 1024) > MAX_UPLOAD_SIZE_MB:
            raise HTTPException(status_code=400, detail=f"'{upload.filename}' exceeds {MAX_UPLOAD_SIZE_MB} MB limit.")

        photo_code = f"P{existing_count + idx + 1}"
        unique_name = f"r{report_id}_{photo_code}_{uuid.uuid4().hex[:8]}{ext}"
        (UPLOAD_DIR / unique_name).write_bytes(content)

        photo = PropertyPhoto(
            report_id=report_id,
            photo_code=photo_code,
            filename=unique_name,
            original_name=upload.filename or unique_name,
            photo_type=types_list[idx] if idx < len(types_list) and types_list[idx] else "Other Areas",
            content_type=upload.content_type or "image/jpeg",
            file_size=len(content),
            url=f"/uploads/{unique_name}",
            blurred_by_user=blur_list[idx] if idx < len(blur_list) else False,
        )
        db.add(photo)
        saved.append(photo)

    db.commit()
    for p in saved:
        db.refresh(p)
    return [PhotoOut.model_validate(p) for p in saved]


@router.patch("/{report_id}/photos/{photo_id}", response_model=PhotoOut)
def update_photo_type(report_id: int, photo_id: int, payload: PhotoTypeUpdate, db: Session = Depends(get_db)):
    photo = db.query(PropertyPhoto).filter(PropertyPhoto.id == photo_id, PropertyPhoto.report_id == report_id).first()
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found.")
    photo.photo_type = payload.photo_type
    db.commit()
    db.refresh(photo)
    return PhotoOut.model_validate(photo)


@router.delete("/{report_id}/photos/{photo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_photo(report_id: int, photo_id: int, db: Session = Depends(get_db)):
    photo = db.query(PropertyPhoto).filter(PropertyPhoto.id == photo_id, PropertyPhoto.report_id == report_id).first()
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found.")
    file_path = UPLOAD_DIR / photo.filename
    if file_path.exists():
        file_path.unlink(missing_ok=True)
    db.delete(photo)
    db.commit()
    return None


@router.post("/{report_id}/findings", response_model=FindingOut, status_code=status.HTTP_201_CREATED)
def add_finding(
    report_id: int,
    payload: FindingCreate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    report = _get_report_or_404(report_id, db)
    finding = InspectionFinding(
        report_id=report_id,
        category=payload.category,
        observation=payload.observation,
        explanation=payload.explanation,
        condition_rating=payload.condition_rating,
        severity=payload.severity,
        urgency=payload.urgency,
        confidence_score=payload.confidence_score,
        supporting_photo_ids=payload.supporting_photo_ids,
        recommended_action=payload.recommended_action,
        source_type="User-Entered",
        verification_status=payload.verification_status or "Verified",
        verify_on_site=payload.verify_on_site,
        inspector_notes=payload.inspector_notes,
    )
    db.add(finding)
    actor = current_user.full_name if current_user else (report.inspector_name or "Inspector")
    _log(db, report_id, actor, "finding_added", payload.category, payload.observation)
    db.commit()
    db.refresh(finding)
    return FindingOut.model_validate(finding)


@router.patch("/{report_id}/findings/{finding_id}", response_model=FindingOut)
def update_finding(
    report_id: int,
    finding_id: int,
    payload: FindingUpdate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    report = _get_report_or_404(report_id, db)
    finding = db.query(InspectionFinding).filter(InspectionFinding.id == finding_id, InspectionFinding.report_id == report_id).first()
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found.")

    data = payload.model_dump(exclude_unset=True)
    actor = current_user.full_name if current_user else (report.inspector_name or "Inspector")
    changes = []
    for key, value in data.items():
        old = getattr(finding, key)
        if old != value:
            changes.append(f"{key}: '{old}' -> '{value}'")
            setattr(finding, key, value)

    if "verification_status" not in data and finding.original_ai_snapshot:
        finding.verification_status = "Human Edited"

    if changes:
        _log(db, report_id, actor, "human_edit", f"{finding.category} (#{finding.id})", "; ".join(changes))

    db.commit()
    db.refresh(finding)
    return FindingOut.model_validate(finding)


@router.delete("/{report_id}/findings/{finding_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_finding(
    report_id: int,
    finding_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    report = _get_report_or_404(report_id, db)
    finding = db.query(InspectionFinding).filter(InspectionFinding.id == finding_id, InspectionFinding.report_id == report_id).first()
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found.")
    actor = current_user.full_name if current_user else (report.inspector_name or "Inspector")
    _log(db, report_id, actor, "finding_deleted", finding.category, finding.observation)
    db.delete(finding)
    db.commit()
    return None


@router.post("/{report_id}/share", response_model=ReportOut)
def configure_share_link(
    report_id: int,
    payload: ShareConfig,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    report = _get_report_or_404(report_id, db)
    if payload.enabled:
        if not report.share_token:
            report.share_token = secrets.token_urlsafe(18)
        report.share_enabled = True
        report.share_expires_at = datetime.now(timezone.utc) + timedelta(days=max(1, min(90, payload.expires_in_days)))
    else:
        report.share_enabled = False
    actor = current_user.full_name if current_user else (report.inspector_name or "Inspector")
    _log(db, report_id, actor, "share_updated", "Share Link", f"Enabled={report.share_enabled}")
    db.commit()
    db.refresh(report)
    return ReportOut.model_validate(report)


@router.get("/shared/{token}", response_model=ReportOut)
def get_shared_report(token: str, db: Session = Depends(get_db)):
    report = db.query(PropertyReport).filter(PropertyReport.share_token == token).first()
    if not report or not report.share_enabled:
        raise HTTPException(status_code=404, detail="Shared report link is invalid or disabled.")
    if report.share_expires_at and report.share_expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        raise HTTPException(status_code=410, detail="This shared report link has expired.")
    return ReportOut.model_validate(report)


@router.get("/{report_id}/json")
def export_json(
    report_id: int,
    redact_location: bool = Query(False),
    redact_photos: bool = Query(False),
    db: Session = Depends(get_db),
):
    report = _get_report_or_404(report_id, db)
    payload = {
        "schema_version": "2.0",
        "application": "HomeCheck AI",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "property": {
            "report_id": report.id,
            "property_code": report.property_code,
            "version": report.version,
            "template": report.template,
            "address": "[REDACTED]" if redact_location else report.address,
            "coordinates": None if redact_location else {"latitude": report.latitude, "longitude": report.longitude},
            "elevation": None if redact_location else {"value": report.elevation, "unit": report.elevation_unit, "status": report.elevation_status},
            "map_provider": "Leaflet + OpenStreetMap + Esri World Imagery",
            "nearby_places": [] if redact_location else report.nearby_places,
        },
        "form_fields": report.form_fields,
        "summary": {
            "overall_condition": report.overall_condition,
            "exterior_notes": report.exterior_notes,
            "roof_notes": report.roof_notes,
            "interior_notes": report.interior_notes,
            "kitchen_notes": report.kitchen_notes,
            "bathroom_notes": report.bathroom_notes,
            "electrical_notes": report.electrical_notes,
            "major_defects": report.major_defects,
            "recommended_repairs": report.recommended_repairs,
        },
        "photos": []
        if redact_photos
        else [
            {"photo_code": p.photo_code, "original_name": p.original_name, "photo_type": p.photo_type, "blurred_by_user": p.blurred_by_user}
            for p in report.photos
        ],
        "findings": [
            {
                "category": f.category,
                "observation": f.observation,
                "explanation": f.explanation,
                "condition_rating": f.condition_rating,
                "severity": f.severity,
                "urgency": f.urgency,
                "confidence_score": f.confidence_score,
                "supporting_photo_ids": f.supporting_photo_ids,
                "recommended_action": f.recommended_action,
                "source_type": f.source_type,
                "verification_status": f.verification_status,
                "verify_on_site": f.verify_on_site,
                "inspector_notes": f.inspector_notes,
            }
            for f in report.findings
        ],
        "approval": {
            "inspector_name": report.inspector_name,
            "inspector_comments": report.inspector_comments,
            "is_approved": report.is_approved,
            "approved_at": report.approved_at.isoformat() if report.approved_at else None,
            "status": report.status,
        },
        "ai_model_used": report.ai_model_used,
        "disclaimer": report.ai_disclaimer,
    }
    return JSONResponse(
        content=payload,
        headers={"Content-Disposition": f'attachment; filename="homecheck-{report.property_code}-v{report.version}.json"'},
    )
