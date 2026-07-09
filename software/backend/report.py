"""
One-page PDF session report -- stats table + recent decisions -- so a viva
panel can be handed a printable summary without screen-sharing the
dashboard.
"""
import io
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

TABLE_STYLE = TableStyle([
    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1f2937")),
    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
    ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
    ("FONTSIZE", (0, 0), (-1, -1), 9),
])


def build_report_pdf(stats: dict, history: list[dict]) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4)
    styles = getSampleStyleSheet()

    elements = [
        Paragraph("Adaptive Traffic Signal &mdash; Session Report", styles["Title"]),
        Paragraph(datetime.now().strftime("Generated %Y-%m-%d %H:%M:%S"), styles["Normal"]),
        Spacer(1, 16),
        Paragraph("Per-road stats", styles["Heading2"]),
    ]

    stats_data = [["Road", "Decisions", "Avg count", "Avg green (s)", "Total vehicles"]]
    for row in stats["roads"]:
        stats_data.append([
            row["road"],
            row["decisions"],
            round(row["avg_count"] or 0, 2),
            round(row["avg_green"] or 0, 2),
            row["total_vehicles"] or 0,
        ])
    stats_table = Table(stats_data, hAlign="LEFT")
    stats_table.setStyle(TABLE_STYLE)
    elements += [stats_table, Spacer(1, 20), Paragraph("Recent decisions (most recent first)", styles["Heading2"])]

    hist_data = [["Road", "Count", "Score", "Green (s)", "Emergency"]]
    for row in history[:25]:
        hist_data.append([
            row["road"],
            row["vehicle_count"],
            round(row["score"], 2),
            row["green_duration"],
            "yes" if row["is_emergency"] else "",
        ])
    hist_table = Table(hist_data, hAlign="LEFT")
    hist_table.setStyle(TABLE_STYLE)
    elements.append(hist_table)

    doc.build(elements)
    return buffer.getvalue()
