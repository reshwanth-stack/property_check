import io
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import (
    Image as RLImage,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sqlalchemy.orm import Session

from app.config import UPLOAD_DIR
from app.database import get_db
from app.models import PropertyReport

router = APIRouter(prefix="/api/reports", tags=["pdf-export"])

NAVY = colors.HexColor("#14233C")
SLATE = colors.HexColor("#4B5F78")
GOLD = colors.HexColor("#B08D57")
CREAM = colors.HexColor("#F8F5EF")
BORDER = colors.HexColor("#D6CFC2")


@router.get("/{report_id}/pdf")
def download_pdf(
    report_id: int,
    redact_location: bool = Query(False),
    redact_photos: bool = Query(False),
    db: Session = Depends(get_db),
):
    report = db.query(PropertyReport).filter(PropertyReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        rightMargin=1.6 * cm,
        leftMargin=1.6 * cm,
        topMargin=1.6 * cm,
        bottomMargin=1.6 * cm,
        title=f"HomeCheck AI - {report.property_code}",
    )

    styles = getSampleStyleSheet()
    cover_title = ParagraphStyle("CoverTitle", parent=styles["Title"], textColor=NAVY, fontSize=28, leading=32, spaceAfter=8)
    cover_sub = ParagraphStyle("CoverSub", parent=styles["Normal"], textColor=GOLD, fontSize=12, spaceAfter=20)
    h2 = ParagraphStyle("H2", parent=styles["Heading2"], textColor=NAVY, fontSize=13, spaceBefore=12, spaceAfter=6)
    body = ParagraphStyle("Body", parent=styles["Normal"], fontSize=9, leading=13, textColor=NAVY)
    small = ParagraphStyle("Small", parent=styles["Normal"], fontSize=7.5, leading=10.5, textColor=SLATE)

    addr = "[REDACTED]" if redact_location else report.address
    coords = "[REDACTED]" if redact_location else (
        f"{report.latitude:.5f}, {report.longitude:.5f}" if report.latitude is not None and report.longitude is not None else "Not available"
    )
    elev = "[REDACTED]" if redact_location else (
        f"{report.elevation} {report.elevation_unit}" if report.elevation is not None else "Not available"
    )
    approved_str = (
        f"APPROVED by {report.inspector_name} on {report.approved_at.strftime('%Y-%m-%d %H:%M UTC')}"
        if report.is_approved and report.approved_at
        else "DRAFT — PENDING INSPECTOR APPROVAL"
    )

    story = []
    # Cover Page
    story.append(Spacer(1, 3 * cm))
    story.append(Paragraph("HomeCheck AI", cover_title))
    story.append(Paragraph("Evidence-Based Property Condition Report", cover_sub))
    story.append(Spacer(1, 1 * cm))

    cover_table = Table(
        [
            ["Property ID", report.property_code],
            ["Report Version", f"v{report.version}"],
            ["Template", report.template],
            ["Address", addr],
            ["Overall Condition", report.overall_condition],
            ["Inspection Date", datetime.now(timezone.utc).strftime("%Y-%m-%d")],
            ["Assessor", report.inspector_name or "Not specified"],
            ["AI Model", report.ai_model_used or "Not analyzed"],
            ["Status", approved_str],
        ],
        colWidths=[4.8 * cm, 12.6 * cm],
    )
    cover_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), CREAM),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("TEXTCOLOR", (0, 0), (-1, -1), NAVY),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("PADDING", (0, 0), (-1, -1), 8),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
            ]
        )
    )
    story.append(cover_table)
    story.append(Spacer(1, 1.5 * cm))
    story.append(Paragraph(f"<b>LIMITATIONS & DISCLAIMER:</b> {report.ai_disclaimer}", small))
    story.append(PageBreak())

    # Location & Context
    story.append(Paragraph("1. Property Summary & Location Context", h2))
    story.append(Paragraph(f"<b>Address:</b> {addr}<br/><b>Coordinates:</b> {coords}<br/><b>Elevation:</b> {elev}", body))
    story.append(Paragraph("<b>Map Context:</b> OpenStreetMap / Esri World Imagery satellite view. Note: live map tile snapshots are shown in-app; if unavailable for PDF export, refer to the verified address and coordinates above.", small))

    # Condition Summary
    story.append(Paragraph("2. Category Summary Notes", h2))
    for label, txt in [
        ("Exterior", report.exterior_notes),
        ("Roof", report.roof_notes),
        ("Interior", report.interior_notes),
        ("Kitchen", report.kitchen_notes),
        ("Bathroom", report.bathroom_notes),
        ("Electrical", report.electrical_notes),
    ]:
        if txt:
            story.append(Paragraph(f"<b>{label}:</b> {txt}", body))

    # Detailed Findings
    story.append(Paragraph("3. Detailed Findings & Defect Register", h2))
    if report.findings:
        rows = [["Category", "Observation & Explanation", "Rating / Sev / Urg", "Source & Conf.", "Photo IDs"]]
        for f in report.findings:
            obs = f"<b>{f.observation}</b>"
            if f.explanation:
                obs += f"<br/><i>Evidence:</i> {f.explanation}"
            if f.recommended_action:
                obs += f"<br/><i>Action:</i> {f.recommended_action}"
            if f.inspector_notes:
                obs += f"<br/><i>Inspector Note:</i> {f.inspector_notes}"
            rsu = f"{f.condition_rating}<br/>Sev: {f.severity}<br/>Urg: {f.urgency}"
            sc = f"{f.source_type}<br/>{int(f.confidence_score * 100)}%<br/>{f.verification_status}"
            pids = ", ".join(f.supporting_photo_ids or []) or "—"
            rows.append([Paragraph(f.category, small), Paragraph(obs, small), Paragraph(rsu, small), Paragraph(sc, small), Paragraph(pids, small)])

        ft = Table(rows, colWidths=[2.3 * cm, 6.9 * cm, 2.7 * cm, 3.3 * cm, 2.2 * cm], repeatRows=1)
        ft.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, CREAM]),
                    ("PADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(ft)
    else:
        story.append(Paragraph("No findings recorded.", body))

    # On-site verification list
    onsite = [f for f in report.findings if f.verify_on_site or f.condition_rating == "Unknown"]
    if onsite:
        story.append(Paragraph("4. On-Site Verification List & Unknown Items", h2))
        for item in onsite:
            story.append(Paragraph(f"• <b>{item.category}</b> ({item.condition_rating}): {item.observation}", small))

    # Photos
    if not redact_photos and report.photos:
        story.append(Paragraph("5. Evidence Photos", h2))
        cells, row = [], []
        for p in report.photos:
            p_path = UPLOAD_DIR / p.filename
            if p_path.exists():
                try:
                    img = RLImage(str(p_path), width=5.3 * cm, height=3.6 * cm, kind="proportional")
                    row.append([img, Paragraph(f"<b>{p.photo_code}</b> — {p.photo_type}", small)])
                    if len(row) == 3:
                        cells.append(row)
                        row = []
                except Exception:
                    continue
        if row:
            while len(row) < 3:
                row.append("")
            cells.append(row)
        if cells:
            pt = Table(cells, colWidths=[5.8 * cm, 5.8 * cm, 5.8 * cm])
            pt.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("PADDING", (0, 0), (-1, -1), 4)]))
            story.append(pt)

    # Inspector Sign-Off
    story.append(Paragraph("6. Inspector Comments & Approval", h2))
    story.append(Paragraph(f"<b>Comments:</b> {report.inspector_comments or 'None provided.'}", body))
    story.append(Paragraph(f"<b>Approval Status:</b> {approved_str}", body))

    doc.build(story)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="homecheck-{report.property_code}-v{report.version}.pdf"'},
    )
