import base64
import io
import json
import re
from typing import Any, Dict, List, Literal

from fastapi import APIRouter, Depends, HTTPException
from PIL import Image
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy.orm import Session

from app.config import GROQ_API_KEY, GROQ_IMAGES_PER_REQUEST, GROQ_MODEL, UPLOAD_DIR
from app.database import get_db
from app.models import AuditLog, InspectionFinding, PropertyReport
from app.schemas import ReportOut

router = APIRouter(tags=["ai-analysis"])

MAX_IMAGE_SIDE = 1400
JPEG_QUALITY = 80
MAX_ENCODED_BYTES = 3_500_000  # Keep well under 4 MB

SYSTEM_PROMPT = """You are HomeCheck AI, a strict, evidence-based residential and commercial property inspection drafting assistant.

CRITICAL RULES:
1. Analyze ONLY what is clearly visible in the uploaded photographs.
2. NEVER claim hidden structures, concealed wiring, internal plumbing, or unseen areas are safe.
3. NEVER invent missing information. Use "Unknown", "Not Visible", or "Not Applicable" when evidence is missing.
4. Label EVERY finding with one of these exact source types:
   "Visual Observation", "Map-Derived Context", "AI Inference"
5. Separate condition_rating, severity, and urgency — do NOT merge them:
   - condition_rating: "Excellent" | "Good" | "Fair" | "Poor" | "Critical" | "Unknown"
   - severity: "None" | "Minor" | "Moderate" | "Major" | "Critical" | "Unknown"
   - urgency: "Routine" | "Monitor" | "Soon" | "Immediate" | "Unknown"
6. Give a confidence_score between 0.0 and 1.0. Any finding < 0.65 MUST set "verify_on_site": true.
7. Reference ONLY the exact photo IDs provided in this request inside supporting_photo_ids (e.g., ["P1"]).
8. Return ONLY a valid JSON object matching this shape (no markdown fences):
{
  "findings": [
    {
      "category": "Exterior | Roof | Interior | Kitchen | Bathroom | Electrical | Plumbing | Structural Defects | Other Areas",
      "observation": "string",
      "explanation": "string",
      "condition_rating": "Excellent | Good | Fair | Poor | Critical | Unknown",
      "severity": "None | Minor | Moderate | Major | Critical | Unknown",
      "urgency": "Routine | Monitor | Soon | Immediate | Unknown",
      "confidence_score": 0.75,
      "supporting_photo_ids": ["P1"],
      "recommended_action": "string",
      "source_type": "Visual Observation | Map-Derived Context | AI Inference",
      "verify_on_site": false
    }
  ],
  "form_fields": {}
}
"""


class AIFinding(BaseModel):
    category: str = "Other Areas"
    observation: str
    explanation: str = ""
    condition_rating: Literal["Excellent", "Good", "Fair", "Poor", "Critical", "Unknown"] = "Unknown"
    severity: Literal["None", "Minor", "Moderate", "Major", "Critical", "Unknown"] = "Unknown"
    urgency: Literal["Routine", "Monitor", "Soon", "Immediate", "Unknown"] = "Unknown"
    confidence_score: float = Field(default=0.5, ge=0.0, le=1.0)
    supporting_photo_ids: List[str] = Field(default_factory=list)
    recommended_action: str = ""
    source_type: Literal["Visual Observation", "Map-Derived Context", "AI Inference"] = "AI Inference"
    verify_on_site: bool = False


class AIBatchResponse(BaseModel):
    findings: List[AIFinding] = Field(default_factory=list)
    form_fields: Dict[str, str] = Field(default_factory=dict)


def _extract_json(text: str) -> Dict[str, Any]:
    cleaned = text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return json.loads(cleaned)


def _prepare_jpeg_data_url(path) -> str:
    """Resize and compress photo to JPEG well under 4 MB and return base64 data URL."""
    with Image.open(path) as img:
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")
        w, h = img.size
        if max(w, h) > MAX_IMAGE_SIDE:
            scale = MAX_IMAGE_SIDE / float(max(w, h))
            img = img.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=JPEG_QUALITY, optimize=True)
        raw = buf.getvalue()
        if len(raw) > MAX_ENCODED_BYTES:
            buf = io.BytesIO()
            img.save(buf, format="JPEG", quality=60, optimize=True)
            raw = buf.getvalue()
    encoded = base64.b64encode(raw).decode("utf-8")
    return f"data:image/jpeg;base64,{encoded}"


def _build_groq_client():
    try:
        from groq import Groq
    except ImportError as exc:
        raise HTTPException(
            status_code=500,
            detail=f"SDK_MISSING: Install groq on the backend (pip install groq). Detail: {exc}",
        )
    return Groq(api_key=GROQ_API_KEY)


def _classify_groq_error(exc: Exception) -> str:
    msg = str(exc)
    low = msg.lower()
    if "429" in low or "rate limit" in low or "quota" in low:
        return "RATE_LIMIT: Groq API rate limit or quota reached (HTTP 429). Please wait and retry."
    if "401" in low or "invalid api key" in low or "authentication" in low:
        return "INVALID_KEY: Groq API rejected the key. Verify GROQ_API_KEY in .env."
    if "404" in low or "model_not_found" in low or "does not exist" in low or "permission" in low:
        return f"MODEL_NOT_FOUND: Model '{GROQ_MODEL}' was not found or is not allowed for this project. Check GROQ_MODEL and Model Permissions in console.groq.com."
    if "too large" in low or "payload" in low or "413" in low:
        return "IMAGE_TOO_LARGE: Uploaded image batch exceeded Groq size limits."
    if "timeout" in low or "timed out" in low:
        return "TIMEOUT: The Groq API request timed out. Please try again."
    return f"NETWORK_ERROR: Groq API call failed: {msg[:220]}"


@router.get("/api/health/ai")
def test_ai_connection():
    """Tests whether GROQ_API_KEY is configured and a tiny request succeeds. Never exposes the key."""
    if not GROQ_API_KEY:
        return {
            "configured": False,
            "connected": False,
            "provider": "Groq",
            "model": GROQ_MODEL,
            "images_per_request": GROQ_IMAGES_PER_REQUEST,
            "message": "GROQ_API_KEY is not configured in .env.",
        }
    try:
        client = _build_groq_client()
        resp = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[{"role": "user", "content": "Reply with OK only."}],
            max_tokens=10,
        )
        text = (resp.choices[0].message.content or "").strip() if resp.choices else ""
        if not text:
            return {
                "configured": True,
                "connected": False,
                "provider": "Groq",
                "model": GROQ_MODEL,
                "images_per_request": GROQ_IMAGES_PER_REQUEST,
                "message": "Groq returned an empty response.",
            }
        return {
            "configured": True,
            "connected": True,
            "provider": "Groq",
            "model": GROQ_MODEL,
            "images_per_request": GROQ_IMAGES_PER_REQUEST,
            "message": f"Connected successfully to Groq ({GROQ_MODEL}).",
        }
    except HTTPException as exc:
        return {
            "configured": True,
            "connected": False,
            "provider": "Groq",
            "model": GROQ_MODEL,
            "images_per_request": GROQ_IMAGES_PER_REQUEST,
            "message": exc.detail,
        }
    except Exception as exc:
        return {
            "configured": True,
            "connected": False,
            "provider": "Groq",
            "model": GROQ_MODEL,
            "images_per_request": GROQ_IMAGES_PER_REQUEST,
            "message": _classify_groq_error(exc),
        }


def _summarize_findings(findings: List[AIFinding]) -> Dict[str, Any]:
    """Builds summary strictly from real merged findings—never invents missing info."""
    if not findings:
        return {
            "overall_condition": "Unknown",
            "exterior_notes": "",
            "roof_notes": "",
            "interior_notes": "",
            "kitchen_notes": "",
            "bathroom_notes": "",
            "electrical_notes": "",
            "major_defects": [],
            "recommended_repairs": [],
        }

    severity_rank = {"Critical": 5, "Poor": 4, "Fair": 3, "Good": 2, "Excellent": 1, "Unknown": 0}
    overall = max(findings, key=lambda f: severity_rank.get(f.condition_rating, 0)).condition_rating

    by_cat: Dict[str, List[str]] = {}
    major_defects: List[str] = []
    repairs: List[str] = []
    for f in findings:
        by_cat.setdefault(f.category, []).append(f.observation)
        if f.condition_rating in ("Poor", "Critical") or f.severity in ("Major", "Critical"):
            major_defects.append(f"{f.category}: {f.observation}")
        if f.recommended_action:
            repairs.append(f"{f.category}: {f.recommended_action}")

    return {
        "overall_condition": overall,
        "exterior_notes": " | ".join(by_cat.get("Exterior", [])),
        "roof_notes": " | ".join(by_cat.get("Roof", [])),
        "interior_notes": " | ".join(by_cat.get("Interior", [])),
        "kitchen_notes": " | ".join(by_cat.get("Kitchen", [])),
        "bathroom_notes": " | ".join(by_cat.get("Bathroom", [])),
        "electrical_notes": " | ".join(by_cat.get("Electrical", [])),
        "major_defects": major_defects[:10],
        "recommended_repairs": repairs[:12],
    }


@router.post("/api/reports/{report_id}/analyze", response_model=ReportOut)
async def analyze_property(report_id: int, db: Session = Depends(get_db)):
    report = db.query(PropertyReport).filter(PropertyReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")
    if not report.address_confirmed:
        raise HTTPException(status_code=400, detail="Please confirm the property address and map pin in Step 1 before running analysis.")
    if not report.photos:
        raise HTTPException(status_code=400, detail="Please upload at least one photo in Step 2 before running analysis.")
    if not GROQ_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="CONFIG_MISSING: GROQ_API_KEY is not configured in .env. Add it and restart the backend.",
        )

    client = _build_groq_client()

    # Group photos by category so related images are batched together
    sorted_photos = sorted(report.photos, key=lambda p: (p.photo_type or "", p.photo_code))
    batch_size = GROQ_IMAGES_PER_REQUEST
    batches = [sorted_photos[i : i + batch_size] for i in range(0, len(sorted_photos), batch_size)]

    merged_findings: List[AIFinding] = []
    merged_fields: Dict[str, str] = {}
    seen_keys = set()
    failed_photo_codes: List[str] = []
    batch_errors: List[str] = []

    for batch in batches:
        valid_ids = {p.photo_code for p in batch}
        content_parts: List[Dict[str, Any]] = [
            {
                "type": "text",
                "text": (
                    f"Template: {report.template}\n"
                    f"Address: {report.address}\n"
                    f"Coordinates: {report.latitude}, {report.longitude}\n"
                    f"Photos in this batch: "
                    + ", ".join(f"{p.photo_code} ({p.photo_type})" for p in batch)
                    + "\nAnalyze ONLY these photos and return valid JSON."
                ),
            }
        ]
        for p in batch:
            path = UPLOAD_DIR / p.filename
            if not path.exists():
                continue
            try:
                data_url = _prepare_jpeg_data_url(path)
                content_parts.append({"type": "text", "text": f"Photo ID: {p.photo_code} | Category: {p.photo_type}"})
                content_parts.append({"type": "image_url", "image_url": {"url": data_url}})
            except Exception:
                failed_photo_codes.append(p.photo_code)

        batch_ok = False
        last_err = ""
        for attempt in range(2):
            try:
                resp = client.chat.completions.create(
                    model=GROQ_MODEL,
                    messages=[
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {"role": "user", "content": content_parts},
                    ],
                    response_format={"type": "json_object"},
                )
                raw = (resp.choices[0].message.content or "").strip() if resp.choices else ""
                if not raw:
                    last_err = "Groq returned an empty response."
                    continue
                parsed = AIBatchResponse.model_validate(_extract_json(raw))
                for f in parsed.findings:
                    # Discard findings that invent photo IDs not in this batch
                    linked = [pid for pid in f.supporting_photo_ids if pid in valid_ids]
                    if not linked:
                        continue
                    f.supporting_photo_ids = linked
                    dedupe = (f.category.lower(), f.observation.strip().lower()[:80])
                    if dedupe in seen_keys:
                        continue
                    seen_keys.add(dedupe)
                    merged_findings.append(f)
                merged_fields.update(parsed.form_fields or {})
                batch_ok = True
                break
            except (json.JSONDecodeError, ValidationError) as exc:
                last_err = f"Invalid JSON response: {exc}"
                continue
            except Exception as exc:
                last_err = _classify_groq_error(exc)
                break

        if not batch_ok:
            failed_photo_codes.extend([p.photo_code for p in batch if p.photo_code not in failed_photo_codes])
            batch_errors.append(last_err)

    if not merged_findings and batch_errors:
        raise HTTPException(status_code=502, detail=batch_errors[0])

    # Clear previous AI-generated findings, keep User-Entered ones
    db.query(InspectionFinding).filter(
        InspectionFinding.report_id == report.id,
        InspectionFinding.source_type != "User-Entered",
    ).delete()

    summary = _summarize_findings(merged_findings)
    report.overall_condition = summary["overall_condition"]
    report.exterior_notes = summary["exterior_notes"]
    report.roof_notes = summary["roof_notes"]
    report.interior_notes = summary["interior_notes"]
    report.kitchen_notes = summary["kitchen_notes"]
    report.bathroom_notes = summary["bathroom_notes"]
    report.electrical_notes = summary["electrical_notes"]
    report.major_defects = summary["major_defects"]
    report.recommended_repairs = summary["recommended_repairs"]
    report.form_fields = merged_fields
    report.ai_model_used = GROQ_MODEL
    report.status = "in_review"
    report.current_step = 4
    report.is_approved = False
    report.approved_at = None

    for item in merged_findings:
        conf = max(0.0, min(1.0, float(item.confidence_score)))
        verify = bool(item.verify_on_site) or conf < 0.65
        v_status = "Needs Inspection" if verify else ("Unknown" if item.condition_rating == "Unknown" else "AI Generated")
        db.add(
            InspectionFinding(
                report_id=report.id,
                category=item.category,
                observation=item.observation,
                explanation=item.explanation,
                condition_rating=item.condition_rating,
                severity=item.severity,
                urgency=item.urgency,
                confidence_score=round(conf, 2),
                supporting_photo_ids=item.supporting_photo_ids,
                recommended_action=item.recommended_action,
                source_type=item.source_type,
                verification_status=v_status,
                verify_on_site=verify,
                original_ai_snapshot={
                    "observation": item.observation,
                    "condition_rating": item.condition_rating,
                    "severity": item.severity,
                    "urgency": item.urgency,
                    "confidence_score": round(conf, 2),
                },
            )
        )

    note = f"Analyzed {len(batches)} batch(es) via Groq ({GROQ_MODEL}). Findings: {len(merged_findings)}."
    if failed_photo_codes:
        note += f" Not analysed: {', '.join(failed_photo_codes)}."
    db.add(AuditLog(report_id=report.id, actor=f"Groq ({GROQ_MODEL})", action="ai_generated", target="Full Report", details=note))
    db.commit()
    db.refresh(report)
    return ReportOut.model_validate(report)
