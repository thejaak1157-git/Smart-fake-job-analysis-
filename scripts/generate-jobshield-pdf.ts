import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';

const OUTPUT_DIR = path.resolve(process.cwd(), 'docs');
const OUTPUT_PATH = path.join(OUTPUT_DIR, 'JobShield_Project_Documentation.pdf');

// Color palette — Blue, Purple & White academic engineering theme
const COLORS = {
  navy: '#0F172A',
  blueDark: '#1E3A8A',
  blue: '#2563EB',
  blueSoft: '#DBEAFE',
  purpleDark: '#5B21B6',
  purple: '#7C3AED',
  purpleSoft: '#EDE9FE',
  cyan: '#0891B2',
  cyanSoft: '#CFFAFE',
  white: '#FFFFFF',
  canvasSoft: '#F8FAFC',
  indigoTint: '#EEF2FF',
  slate900: '#0F172A',
  slate700: '#334155',
  slate500: '#64748B',
  slate300: '#CBD5E1',
  slate200: '#E2E8F0',
  green: '#15803D',
  greenSoft: '#DCFCE7',
  amber: '#B45309',
  amberSoft: '#FEF3C7',
  red: '#B91C1C',
  redSoft: '#FEE2E2',
};

const PAGE_W = 595.28; // A4 width in pt
const PAGE_H = 841.89; // A4 height in pt
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;
const BOTTOM_LIMIT = PAGE_H - 58;

interface TocEntry {
  num: string;
  title: string;
  page: number;
  level: 1 | 2;
}

const tocEntries: TocEntry[] = [];

function ensureSpace(doc: PDFKit.PDFDocument, requiredHeight: number) {
  if (doc.y + requiredHeight > BOTTOM_LIMIT) {
    doc.addPage();
    doc.y = MARGIN + 16;
  }
}

function recordSection(doc: PDFKit.PDFDocument, num: string, title: string, pageOffset = 0) {
  const range = doc.bufferedPageRange();
  const currentPageNum = range.count + pageOffset;
  tocEntries.push({ num, title, page: currentPageNum, level: 1 });
}

function drawSectionHeading(doc: PDFKit.PDFDocument, num: string, title: string, forceNewPage = false) {
  if (forceNewPage) {
    doc.addPage();
    doc.y = MARGIN + 16;
  } else {
    ensureSpace(doc, 76);
  }
  recordSection(doc, num, title);

  const y = doc.y;
  // Soft accent bar on the left (clean print-friendly report marker)
  doc.save();
  doc.rect(MARGIN, y + 2, 4, 24).fill(COLORS.purple);
  doc.fillColor(COLORS.purple).font('Helvetica-Bold').fontSize(9.5).text(`SECTION ${num}`, MARGIN + 12, y);
  doc
    .fillColor(COLORS.navy)
    .font('Helvetica-Bold')
    .fontSize(17)
    .text(title, MARGIN + 12, y + 11, { width: CONTENT_W - 14 });
  doc
    .moveTo(MARGIN, y + 35)
    .lineTo(PAGE_W - MARGIN, y + 35)
    .lineWidth(0.9)
    .strokeColor(COLORS.slate200)
    .stroke();
  doc.restore();
  doc.y = y + 46;
}

function drawSubHeading(doc: PDFKit.PDFDocument, title: string) {
  ensureSpace(doc, 38);
  const y = doc.y + 4;
  doc.fillColor(COLORS.blueDark).font('Helvetica-Bold').fontSize(11.5).text(title, MARGIN, y, {
    width: CONTENT_W,
  });
  doc.y = doc.y + 4;
}

function drawParagraph(doc: PDFKit.PDFDocument, text: string, opts?: { spaceAfter?: number; color?: string; fontSize?: number }) {
  const fontSize = opts?.fontSize ?? 9.5;
  const lineGap = 2.6;
  const h = doc.font('Helvetica').fontSize(fontSize).heightOfString(text, {
    width: CONTENT_W,
    lineGap,
  });
  ensureSpace(doc, h + 10);
  doc
    .fillColor(opts?.color ?? COLORS.slate700)
    .font('Helvetica')
    .fontSize(fontSize)
    .text(text, MARGIN, doc.y, {
      width: CONTENT_W,
      lineGap,
      align: 'left',
    });
  doc.y += opts?.spaceAfter ?? 7;
}

function drawBullets(doc: PDFKit.PDFDocument, items: string[], fontSize = 9.2) {
  for (const item of items) {
    const h = doc.font('Helvetica').fontSize(fontSize).heightOfString(item, {
      width: CONTENT_W - 16,
      lineGap: 2.2,
    });
    ensureSpace(doc, h + 6);
    const y = doc.y;
    doc.fillColor(COLORS.purple).font('Helvetica-Bold').fontSize(fontSize).text('•', MARGIN + 4, y);
    doc
      .fillColor(COLORS.slate700)
      .font('Helvetica')
      .fontSize(fontSize)
      .text(item, MARGIN + 15, y, { width: CONTENT_W - 15, lineGap: 2.2 });
    doc.y += 3.5;
  }
  doc.y += 4;
}

function drawCallout(
  doc: PDFKit.PDFDocument,
  title: string,
  body: string,
  tone: 'info' | 'warning' | 'purple' = 'info',
) {
  const bg = tone === 'warning' ? COLORS.amberSoft : tone === 'purple' ? COLORS.purpleSoft : COLORS.indigoTint;
  const accent = tone === 'warning' ? COLORS.amber : tone === 'purple' ? COLORS.purpleDark : COLORS.blue;

  const titleH = doc.font('Helvetica-Bold').fontSize(9.5).heightOfString(title, { width: CONTENT_W - 28 });
  const bodyH = doc.font('Helvetica').fontSize(8.8).heightOfString(body, {
    width: CONTENT_W - 28,
    lineGap: 2.2,
  });
  const totalH = titleH + bodyH + 22;
  ensureSpace(doc, totalH + 10);

  const y = doc.y + 2;
  doc.save();
  doc.roundedRect(MARGIN, y, CONTENT_W, totalH, 6).fill(bg);
  doc.rect(MARGIN, y, 4, totalH).fill(accent);
  doc.fillColor(accent).font('Helvetica-Bold').fontSize(9.5).text(title, MARGIN + 14, y + 8, {
    width: CONTENT_W - 28,
  });
  doc.fillColor(COLORS.slate700).font('Helvetica').fontSize(8.8).text(body, MARGIN + 14, y + 8 + titleH + 4, {
    width: CONTENT_W - 28,
    lineGap: 2.2,
  });
  doc.restore();
  doc.y = y + totalH + 10;
}

function drawCodeBlock(doc: PDFKit.PDFDocument, label: string, code: string, fontSize = 7.4) {
  const lines = code.trimEnd().split('\n');
  const lineH = fontSize * 1.38;
  const padY = 10;
  const headerH = label ? 18 : 0;

  let lineIdx = 0;
  let chunkIndex = 0;

  while (lineIdx < lines.length) {
    const availH = BOTTOM_LIMIT - doc.y - headerH - padY * 2 - 8;
    const minNeeded = headerH + lineH * 4 + padY * 2;
    if (availH < minNeeded) {
      doc.addPage();
      doc.y = MARGIN + 16;
    }
    const maxLines = Math.max(4, Math.floor((BOTTOM_LIMIT - doc.y - headerH - padY * 2 - 6) / lineH));
    const slice = lines.slice(lineIdx, lineIdx + maxLines);
    const boxH = headerH + slice.length * lineH + padY * 2;
    const startY = doc.y + 2;

    doc.save();
    doc.roundedRect(MARGIN, startY, CONTENT_W, boxH, 5).fill(COLORS.navy);
    if (label) {
      doc.roundedRect(MARGIN, startY, CONTENT_W, headerH, 5).fill('#1E293B');
      doc.rect(MARGIN, startY + headerH - 5, CONTENT_W, 5).fill('#1E293B');
      const chunkLabel = chunkIndex > 0 ? `${label} (continued)` : label;
      doc.fillColor('#93C5FD').font('Helvetica-Bold').fontSize(7.5).text(chunkLabel, MARGIN + 10, startY + 5, {
        width: CONTENT_W - 20,
      });
    }
    let textY = startY + headerH + padY;
    doc.font('Courier').fontSize(fontSize).fillColor('#E2E8F0');
    for (const line of slice) {
      doc.text(line, MARGIN + 10, textY, { width: CONTENT_W - 20, lineBreak: false });
      textY += lineH;
    }
    doc.restore();
    doc.y = startY + boxH + 8;
    lineIdx += slice.length;
    chunkIndex += 1;
  }
}

function drawTable(
  doc: PDFKit.PDFDocument,
  headers: string[],
  rows: string[][],
  colWidths: number[],
  opts?: { fontSize?: number; headerColor?: string },
) {
  const fontSize = opts?.fontSize ?? 8;
  const headerH = 22;
  const padX = 6;
  const padY = 5;

  const drawHeader = (yPos: number) => {
    doc.save();
    doc.rect(MARGIN, yPos, CONTENT_W, headerH).fill(opts?.headerColor ?? COLORS.blueDark);
    let x = MARGIN;
    for (let i = 0; i < headers.length; i++) {
      doc
        .fillColor(COLORS.white)
        .font('Helvetica-Bold')
        .fontSize(fontSize)
        .text(headers[i], x + padX, yPos + 7, { width: colWidths[i] - padX * 2, lineBreak: false });
      x += colWidths[i];
    }
    doc.restore();
    return yPos + headerH;
  };

  ensureSpace(doc, headerH + 28);
  let y = drawHeader(doc.y + 2);

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    let maxH = 0;
    for (let i = 0; i < row.length; i++) {
      const h = doc.font('Helvetica').fontSize(fontSize).heightOfString(row[i], {
        width: colWidths[i] - padX * 2,
        lineGap: 1.5,
      });
      if (h > maxH) maxH = h;
    }
    const rowH = Math.max(18, maxH + padY * 2);

    if (y + rowH > BOTTOM_LIMIT) {
      doc.addPage();
      y = drawHeader(MARGIN + 16);
    }

    doc.save();
    doc.rect(MARGIN, y, CONTENT_W, rowH).fill(r % 2 === 0 ? COLORS.white : COLORS.canvasSoft);
    doc
      .moveTo(MARGIN, y + rowH)
      .lineTo(PAGE_W - MARGIN, y + rowH)
      .lineWidth(0.5)
      .strokeColor(COLORS.slate200)
      .stroke();

    let x = MARGIN;
    for (let i = 0; i < row.length; i++) {
      doc
        .fillColor(i === 0 ? COLORS.slate900 : COLORS.slate700)
        .font(i === 0 ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(fontSize)
        .text(row[i], x + padX, y + padY, {
          width: colWidths[i] - padX * 2,
          lineGap: 1.5,
        });
      x += colWidths[i];
    }
    doc.restore();
    y += rowH;
  }

  doc.y = y + 10;
}

// Vector Arrow Helper
function drawArrow(
  doc: PDFKit.PDFDocument,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color = COLORS.blueDark,
  label?: string,
  labelOffset?: { dx?: number; dy?: number; width?: number },
) {
  doc.save();
  doc.lineWidth(1.2).strokeColor(color).moveTo(x1, y1).lineTo(x2, y2).stroke();
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headLen = 6;
  doc
    .fillColor(color)
    .moveTo(x2, y2)
    .lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6))
    .lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6))
    .closePath()
    .fill();

  if (label) {
    const mx = (x1 + x2) / 2 + (labelOffset?.dx ?? 0);
    const my = (y1 + y2) / 2 + (labelOffset?.dy ?? -10);
    const w = labelOffset?.width ?? 90;
    doc.fillColor(COLORS.slate700).font('Helvetica').fontSize(6.6).text(label, mx - w / 2, my, {
      width: w,
      align: 'center',
    });
  }
  doc.restore();
}

function drawDiagramBox(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  subtitle: string,
  fill: string,
  stroke: string,
  titleColor = COLORS.navy,
) {
  doc.save();
  doc.roundedRect(x, y, w, h, 6).fillAndStroke(fill, stroke);
  const titleFontSize = 8;
  const titleH = doc.font('Helvetica-Bold').fontSize(titleFontSize).heightOfString(title, {
    width: w - 12,
    align: 'center',
    lineGap: 1,
  });
  doc.fillColor(titleColor).font('Helvetica-Bold').fontSize(titleFontSize).text(title, x + 6, y + 7, {
    width: w - 12,
    align: 'center',
    lineGap: 1,
  });
  if (subtitle) {
    const subY = y + 7 + titleH + 3;
    doc.fillColor(COLORS.slate700).font('Helvetica').fontSize(6.6).text(subtitle, x + 6, subY, {
      width: w - 12,
      align: 'center',
      lineGap: 1.3,
    });
  }
  doc.restore();
}

function drawDataStore(doc: PDFKit.PDFDocument, x: number, y: number, w: number, h: number, id: string, label: string) {
  doc.save();
  doc.rect(x, y, w, h).fill(COLORS.white);
  doc
    .lineWidth(1.1)
    .strokeColor(COLORS.purpleDark)
    .moveTo(x, y)
    .lineTo(x + w, y)
    .moveTo(x, y + h)
    .lineTo(x + w, y + h)
    .moveTo(x + 22, y)
    .lineTo(x + 22, y + h)
    .stroke();
  doc.fillColor(COLORS.purpleDark).font('Helvetica-Bold').fontSize(7).text(id, x + 2, y + h / 2 - 4, {
    width: 18,
    align: 'center',
  });
  doc.fillColor(COLORS.slate900).font('Helvetica-Bold').fontSize(7).text(label, x + 25, y + h / 2 - 4.5, {
    width: w - 28,
    align: 'left',
  });
  doc.restore();
}

function drawSystemArchitectureDiagram(doc: PDFKit.PDFDocument) {
  const height = 250;
  ensureSpace(doc, height + 24);
  const startY = doc.y + 4;
  doc.save();
  doc.roundedRect(MARGIN, startY, CONTENT_W, height, 8).fillAndStroke(COLORS.canvasSoft, COLORS.slate200);
  doc
    .fillColor(COLORS.blueDark)
    .font('Helvetica-Bold')
    .fontSize(9)
    .text('Figure 1 — End-to-End System Architecture Flow', MARGIN + 12, startY + 10);
  doc.restore();

  const bw = 132;
  const bh = 56;
  const gapX = 36;
  const x1 = MARGIN + 14;
  const x2 = x1 + bw + gapX;
  const x3 = x2 + bw + gapX;

  const row1Y = startY + 42;
  const row2Y = row1Y + bh + 46;

  // Row 1: Frontend -> Backend -> Preprocessing
  drawDiagramBox(
    doc,
    x1,
    row1Y,
    bw,
    bh,
    '1. Frontend Layer',
    'HTML5 / CSS3 / JS / Bootstrap 5\n(Live: React + Tailwind CSS)',
    COLORS.blueSoft,
    COLORS.blue,
    COLORS.blueDark,
  );
  drawDiagramBox(
    doc,
    x2,
    row1Y,
    bw,
    bh,
    '2. Backend Server',
    'Python Flask Routes & Auth\n(Live: Node.js + Express)',
    COLORS.purpleSoft,
    COLORS.purple,
    COLORS.purpleDark,
  );
  drawDiagramBox(
    doc,
    x3,
    row1Y,
    bw,
    bh,
    '3. Preprocessing',
    'Trim, Normalize Text, Email &\nURL Validation, Salary Parser',
    COLORS.indigoTint,
    COLORS.blueDark,
    COLORS.blueDark,
  );

  // Row 2: Results Dashboard <- Database <- Rule Engine
  drawDiagramBox(
    doc,
    x3,
    row2Y,
    bw,
    bh,
    '4. Rule Engine',
    '10 Weighted Checks, Keyword\nMatching & Score (0–100)',
    COLORS.purpleSoft,
    COLORS.purpleDark,
    COLORS.purpleDark,
  );
  drawDiagramBox(
    doc,
    x2,
    row2Y,
    bw,
    bh,
    '5. Relational DB',
    'MySQL (8 Tables, FK Schema)\n(Live: Cloud SQL PostgreSQL)',
    COLORS.cyanSoft,
    COLORS.cyan,
    '#155E75',
  );
  drawDiagramBox(
    doc,
    x1,
    row2Y,
    bw,
    bh,
    '6. Results & Analytics',
    'Risk Gauge, Warning Signs,\nSaved Jobs & Admin Reports',
    COLORS.greenSoft,
    COLORS.green,
    COLORS.green,
  );

  // Arrows connecting flow (short crisp labels centered inside gapX=36)
  drawArrow(doc, x1 + bw, row1Y + bh / 2, x2, row1Y + bh / 2, COLORS.blueDark, 'JSON', { dy: -11, width: 34 });
  drawArrow(doc, x2 + bw, row1Y + bh / 2, x3, row1Y + bh / 2, COLORS.purpleDark, 'Payload', { dy: -11, width: 34 });
  drawArrow(doc, x3 + bw / 2, row1Y + bh, x3 + bw / 2, row2Y, COLORS.purpleDark, 'Clean Fields', {
    dx: 38,
    dy: -4,
    width: 66,
  });
  drawArrow(doc, x3, row2Y + bh / 2, x2 + bw, row2Y + bh / 2, COLORS.purpleDark, 'Score', { dy: -11, width: 34 });
  drawArrow(doc, x2, row2Y + bh / 2, x1 + bw, row2Y + bh / 2, COLORS.cyan, 'Report', { dy: -11, width: 34 });

  // Secondary feedback arrow (Admin Rules D -> Rule Engine)
  doc.save();
  doc.font('Helvetica').fontSize(7).fillColor(COLORS.slate500).text(
    'Note: External application links never auto-redirect; users must confirm a safety warning modal before leaving the app.',
    MARGIN + 14,
    startY + height - 28,
    { width: CONTENT_W - 28, align: 'center' },
  );
  doc.restore();

  doc.y = startY + height + 12;
}

function drawDfdLevel0(doc: PDFKit.PDFDocument) {
  const height = 185;
  ensureSpace(doc, height + 20);
  const startY = doc.y + 4;
  doc.save();
  doc.roundedRect(MARGIN, startY, CONTENT_W, height, 8).fillAndStroke(COLORS.canvasSoft, COLORS.slate200);
  doc
    .fillColor(COLORS.blueDark)
    .font('Helvetica-Bold')
    .fontSize(9)
    .text('Figure 2 — DFD Level 0 (Context Diagram)', MARGIN + 12, startY + 10);
  doc.restore();

  const cy = startY + 102;
  const cx = MARGIN + CONTENT_W / 2;

  // External Entities
  drawDiagramBox(doc, MARGIN + 18, cy - 30, 108, 60, 'Job Seeker', '(External Entity)\nRegistered / Guest User', COLORS.blueSoft, COLORS.blue, COLORS.blueDark);
  drawDiagramBox(doc, PAGE_W - MARGIN - 126, cy - 30, 108, 60, 'Administrator', '(External Entity)\nSystem Moderator', COLORS.purpleSoft, COLORS.purple, COLORS.purpleDark);

  // Central Process 0.0
  doc.save();
  doc.circle(cx, cy, 52).fillAndStroke(COLORS.white, COLORS.purpleDark);
  doc.lineWidth(1.5).circle(cx, cy, 48).strokeColor(COLORS.blue).stroke();
  doc.fillColor(COLORS.purpleDark).font('Helvetica-Bold').fontSize(8).text('0.0', cx - 35, cy - 22, { width: 70, align: 'center' });
  doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(9).text('JobShield\nVerification\nSystem', cx - 40, cy - 10, { width: 80, align: 'center', lineGap: 1.5 });
  doc.restore();

  // Arrows Left <-> Center
  drawArrow(doc, MARGIN + 126, cy - 14, cx - 52, cy - 14, COLORS.blueDark, 'Job Details / Login', { dy: -11, width: 82 });
  drawArrow(doc, cx - 52, cy + 14, MARGIN + 126, cy + 14, COLORS.green, 'Risk Report & Alerts', { dy: 4, width: 82 });

  // Arrows Center <-> Right
  drawArrow(doc, PAGE_W - MARGIN - 126, cy - 14, cx + 52, cy - 14, COLORS.purpleDark, 'Rule Updates / Mod.', { dy: -11, width: 82 });
  drawArrow(doc, cx + 52, cy + 14, PAGE_W - MARGIN - 126, cy + 14, COLORS.cyan, 'Logs, Stats & Flags', { dy: 4, width: 82 });

  doc.y = startY + height + 12;
}

function drawDfdLevel1(doc: PDFKit.PDFDocument) {
  const height = 278;
  ensureSpace(doc, height + 20);
  const startY = doc.y + 4;
  doc.save();
  doc.roundedRect(MARGIN, startY, CONTENT_W, height, 8).fillAndStroke(COLORS.canvasSoft, COLORS.slate200);
  doc
    .fillColor(COLORS.blueDark)
    .font('Helvetica-Bold')
    .fontSize(9)
    .text('Figure 3 — DFD Level 1 (Major Functional Processes & Data Stores)', MARGIN + 12, startY + 10);
  doc.restore();

  // Left: External Entities
  drawDiagramBox(doc, MARGIN + 14, startY + 52, 78, 52, 'Job Seeker', 'User Inputs', COLORS.blueSoft, COLORS.blue, COLORS.blueDark);
  drawDiagramBox(doc, MARGIN + 14, startY + 188, 78, 52, 'Admin', 'Rules & Mod.', COLORS.purpleSoft, COLORS.purple, COLORS.purpleDark);

  // Center: Processes 1.0–5.0
  const px = MARGIN + 132;
  const pw = 160;
  const ph = 38;
  drawDiagramBox(doc, px, startY + 34, pw, ph, '1.0 Authentication & Profile', 'Verify token / session & RBAC', COLORS.white, COLORS.blue);
  drawDiagramBox(doc, px, startY + 84, pw, ph, '2.0 Job Input & Validation', 'Trim, email/URL check, hash dup.', COLORS.white, COLORS.blue);
  drawDiagramBox(doc, px, startY + 134, pw, ph, '3.0 Rule-Based Detection', 'Apply active weighted checks', COLORS.purpleSoft, COLORS.purpleDark, COLORS.purpleDark);
  drawDiagramBox(doc, px, startY + 184, pw, ph, '4.0 Results, Save & Apply', 'Reports, bookmarks, warn modal', COLORS.white, COLORS.green, COLORS.green);
  drawDiagramBox(doc, px, startY + 230, pw, ph, '5.0 Admin Management', 'Manage users, jobs, rules & logs', COLORS.white, COLORS.purple, COLORS.purpleDark);

  // Right: Data Stores D1–D4
  const dx = MARGIN + 346;
  const dw = 135;
  drawDataStore(doc, dx, startY + 38, dw, 30, 'D1', 'users & admins');
  drawDataStore(doc, dx, startY + 96, dw, 30, 'D2', 'job_ads & results');
  drawDataStore(doc, dx, startY + 150, dw, 30, 'D3', 'detection_rules');
  drawDataStore(doc, dx, startY + 206, dw, 30, 'D4', 'saved, apps & logs');

  // External -> Processes
  drawArrow(doc, MARGIN + 92, startY + 68, px, startY + 53, COLORS.blueDark);
  drawArrow(doc, MARGIN + 92, startY + 82, px, startY + 103, COLORS.blueDark);
  drawArrow(doc, px, startY + 203, MARGIN + 92, startY + 95, COLORS.green);
  drawArrow(doc, MARGIN + 92, startY + 216, px, startY + 249, COLORS.purpleDark);

  // Process -> Process vertical flow
  drawArrow(doc, px + pw / 2, startY + 122, px + pw / 2, startY + 134, COLORS.blueDark);
  drawArrow(doc, px + pw / 2, startY + 172, px + pw / 2, startY + 184, COLORS.purpleDark);

  // Processes <-> Data Stores
  drawArrow(doc, px + pw, startY + 53, dx, startY + 53, COLORS.blueDark);
  drawArrow(doc, px + pw, startY + 103, dx, startY + 108, COLORS.blueDark);
  drawArrow(doc, dx, startY + 165, px + pw, startY + 153, COLORS.purpleDark);
  drawArrow(doc, px + pw, startY + 148, dx, startY + 118, COLORS.purpleDark);
  drawArrow(doc, px + pw, startY + 203, dx, startY + 216, COLORS.green);
  drawArrow(doc, px + pw, startY + 248, dx, startY + 228, COLORS.purpleDark);
  drawArrow(doc, px + pw, startY + 242, dx, startY + 172, COLORS.purpleDark);

  doc.y = startY + height + 12;
}

function drawDfdLevel2(doc: PDFKit.PDFDocument) {
  const height = 248;
  ensureSpace(doc, height + 20);
  const startY = doc.y + 4;
  doc.save();
  doc.roundedRect(MARGIN, startY, CONTENT_W, height, 8).fillAndStroke(COLORS.canvasSoft, COLORS.slate200);
  doc
    .fillColor(COLORS.blueDark)
    .font('Helvetica-Bold')
    .fontSize(9)
    .text('Figure 4 — DFD Level 2 (Decomposition of 3.0 Rule-Based Detection Engine)', MARGIN + 12, startY + 10);
  doc.restore();

  // Left: Input & 3.1
  drawDiagramBox(doc, MARGIN + 14, startY + 58, 114, 58, '3.1 Text & Field\nNormalization', 'Trim, case fold, word\ncount, SHA-256 hash', COLORS.blueSoft, COLORS.blue, COLORS.blueDark);
  drawDataStore(doc, MARGIN + 14, startY + 160, 114, 30, 'D3', 'Active Rules');

  // Middle parallel checks 3.2, 3.3, 3.4
  const mx = MARGIN + 164;
  const mw = 150;
  drawDiagramBox(doc, mx, startY + 34, mw, 48, '3.2 Email & URL Checks', 'Free/disposable domain,\nshorteners, HTTPS, mismatch', COLORS.white, COLORS.purple, COLORS.purpleDark);
  drawDiagramBox(doc, mx, startY + 96, mw, 48, '3.3 Keyword & Fee Checks', 'Registration fee, advance\npayment, urgency terms', COLORS.white, COLORS.purpleDark, COLORS.purpleDark);
  drawDiagramBox(doc, mx, startY + 158, mw, 48, '3.4 Salary & Content Checks', 'Outlier pay, no-exp + high pay,\nmissing company / <30 words', COLORS.white, COLORS.purple, COLORS.purpleDark);

  // Right: Aggregator & Store
  const rx = MARGIN + 350;
  const rw = 131;
  drawDiagramBox(doc, rx, startY + 48, rw, 60, '3.5 Weighted Score\nAggregator', 'Sum points (cap 100)\nClassify 0-20 / 21-50 / 51-100', COLORS.purpleSoft, COLORS.purpleDark, COLORS.purpleDark);
  drawDiagramBox(doc, rx, startY + 146, rw, 50, '3.6 Report Builder', 'Evidence + positives +\nsafety tips + disclaimer', COLORS.greenSoft, COLORS.green, COLORS.green);

  // Arrows
  drawArrow(doc, MARGIN + 128, startY + 76, mx, startY + 58, COLORS.blueDark);
  drawArrow(doc, MARGIN + 128, startY + 88, mx, startY + 120, COLORS.blueDark);
  drawArrow(doc, MARGIN + 128, startY + 100, mx, startY + 182, COLORS.blueDark);
  drawArrow(doc, MARGIN + 128, startY + 175, mx, startY + 190, COLORS.purpleDark, 'rules', { dy: 7, width: 32 });

  drawArrow(doc, mx + mw, startY + 58, rx, startY + 70, COLORS.purpleDark);
  drawArrow(doc, mx + mw, startY + 120, rx, startY + 80, COLORS.purpleDark);
  drawArrow(doc, mx + mw, startY + 182, rx, startY + 90, COLORS.purpleDark);
  drawArrow(doc, rx + rw / 2, startY + 106, rx + rw / 2, startY + 146, COLORS.green, 'Risk Score', { dx: 30, dy: -4, width: 52 });

  doc.save();
  doc.font('Helvetica').fontSize(6.8).fillColor(COLORS.slate500).text(
    'Output persisted to D2 (detection_results) alongside D1 user ownership and D4 activity_logs audit entry.',
    MARGIN + 14,
    startY + height - 22,
    { width: CONTENT_W - 28, align: 'center' },
  );
  doc.restore();

  doc.y = startY + height + 12;
}

async function generatePdf() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const doc = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    bufferPages: true,
    info: {
      Title: 'JobShield – Smart Fake Job Detection and Analytics System',
      Author: 'Project Documentation Engineering',
      Subject: 'Complete Technical & College Project Documentation',
      Keywords: 'JobShield, Fake Job Detection, Rule-Based Verification, Flask, MySQL, PostgreSQL',
    },
  });

  const stream = fs.createWriteStream(OUTPUT_PATH);
  doc.pipe(stream);

  // ================= PAGE 1: COVER PAGE =================
  // Top deep navy-blue gradient simulation
  doc.save();
  doc.rect(0, 0, PAGE_W, PAGE_H).fill(COLORS.white);
  doc.save();
  doc.rect(0, 0, PAGE_W, 430).clip();
  doc.rect(0, 0, PAGE_W, 430).fill(COLORS.navy);
  // Subtle layered geometric blue/purple accents clipped cleanly above divider
  doc.opacity(0.32).circle(510, 90, 170).fill(COLORS.purple);
  doc.opacity(0.24).circle(70, 380, 140).fill(COLORS.blue);
  doc.opacity(0.22).circle(460, 410, 110).fill(COLORS.cyan);
  doc.restore();
  doc.opacity(1);
  // Crisp divider band
  doc.rect(0, 430, PAGE_W, 6).fill(COLORS.purple);
  doc.rect(0, 436, PAGE_W * 0.48, 3).fill(COLORS.cyan);

  // Project Tag
  doc
    .fillColor('#93C5FD')
    .font('Helvetica-Bold')
    .fontSize(10.5)
    .text('PROJECT TECHNICAL DOCUMENTATION', MARGIN, 108, { width: CONTENT_W });

  // Main Title
  doc
    .fillColor(COLORS.white)
    .font('Helvetica-Bold')
    .fontSize(42)
    .text('JobShield', MARGIN, 138, { width: CONTENT_W });

  doc
    .fillColor('#E0E7FF')
    .font('Helvetica-Bold')
    .fontSize(20)
    .text('Smart Fake Job Detection\nand Analytics System', MARGIN, 194, { width: CONTENT_W, lineGap: 4 });

  // Subtitle
  doc
    .fillColor('#CBD5E1')
    .font('Helvetica')
    .fontSize(11.5)
    .text(
      'A deterministic, rule-based verification platform for identifying potentially fraudulent job advertisements, calculating weighted risk scores, and safeguarding candidates—without Machine Learning or black-box AI.',
      MARGIN,
      276,
      { width: CONTENT_W - 30, lineGap: 4 },
    );

  // Technology Stack Strip on white lower half
  doc
    .fillColor(COLORS.purpleDark)
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .text('TARGET SPECIFICATION TECHNOLOGY STACK', MARGIN, 480);

  const stackItems = [
    ['Frontend', 'HTML5 · CSS3 · JavaScript · Bootstrap 5'],
    ['Backend', 'Python · Flask (Blueprints, Sessions, Werkzeug)'],
    ['Database', 'MySQL · MySQL Connector (8 Relational Tables)'],
    ['Analytics', 'Chart.js Visualizations · Weighted Rule Engine'],
  ];
  let sy = 504;
  for (const [k, v] of stackItems) {
    doc.roundedRect(MARGIN, sy, CONTENT_W, 32, 5).fill(COLORS.canvasSoft);
    doc.fillColor(COLORS.blueDark).font('Helvetica-Bold').fontSize(9.5).text(k, MARGIN + 14, sy + 10, { width: 95 });
    doc.fillColor(COLORS.slate700).font('Helvetica').fontSize(9.5).text(v, MARGIN + 115, sy + 10, { width: CONTENT_W - 130 });
    sy += 40;
  }

  // Metadata Box (disable bottom margin auto-break on cover)
  const savedCoverBottom = doc.page.margins.bottom;
  doc.page.margins.bottom = 0;
  doc.roundedRect(MARGIN, 686, CONTENT_W, 92, 6).fill(COLORS.indigoTint);
  doc.rect(MARGIN, 686, 4, 92).fill(COLORS.blue);
  doc.fillColor(COLORS.blueDark).font('Helvetica-Bold').fontSize(9.5).text('DOCUMENT METADATA & IMPLEMENTATION NOTE', MARGIN + 16, 700);
  doc
    .fillColor(COLORS.slate700)
    .font('Helvetica')
    .fontSize(8.8)
    .text('File Name: JobShield_Project_Documentation.pdf   |   Format: ISO A4   |   Version: 1.0', MARGIN + 16, 718);
  doc.text('Prepared Date: December 30, 2026   |   Classification: Complete Academic & Engineering Report', MARGIN + 16, 733);
  doc.text(
    'Note: This document accurately distinguishes the planned Python/Flask/MySQL target blueprint from the live hosted Node.js/Express/PostgreSQL (TrustHire) web application deployed in this workspace.',
    MARGIN + 16,
    748,
    { width: CONTENT_W - 32, lineGap: 2 },
  );
  doc.page.margins.bottom = savedCoverBottom;
  doc.restore();

  // ================= PAGE 2: TABLE OF CONTENTS (PLACEHOLDER) =================
  doc.addPage();
  const tocPageIndex = doc.bufferedPageRange().start + doc.bufferedPageRange().count - 1;
  doc.y = MARGIN + 16;
  doc.fillColor(COLORS.purple).font('Helvetica-Bold').fontSize(9.5).text('NAVIGATION', MARGIN, doc.y);
  doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(20).text('Table of Contents', MARGIN, doc.y + 12);
  doc.moveTo(MARGIN, doc.y + 40).lineTo(PAGE_W - MARGIN, doc.y + 40).lineWidth(1).strokeColor(COLORS.slate200).stroke();

  // ================= SECTION 2: PROJECT ABSTRACT =================
  drawSectionHeading(doc, '02', 'Project Abstract', true);
  drawParagraph(
    doc,
    'Online job portals and social messaging channels have made recruitment faster, yet they have also increased candidate exposure to fraudulent job postings, upfront fee scams, phishing application links, and identity theft. JobShield (branded as TrustHire in the live web header) is a Smart Fake Job Detection and Analytics System engineered to help job seekers evaluate advertisements transparently before sharing personal data or paying money.',
  );
  drawParagraph(
    doc,
    'Unlike opaque machine learning classifiers that require massive labeled datasets and produce hard-to-explain predictions, JobShield relies exclusively on deterministic, rule-based verification. Submitted listings are trimmed, normalized, validated for email syntax and URL safety, checked for duplicate submissions, and evaluated against ten configurable rules covering missing company details, free/disposable recruiter email domains, unrealistic salary claims, registration fee requests, advance payments, missing websites, urgency keywords, unclear duties, entry-level high-pay anomalies, and unverified application links.',
  );
  drawParagraph(
    doc,
    'Each triggered rule contributes a weighted penalty point value to produce a capped 0–100 risk score mapped into three human-readable risk bands: Low Risk (0–20), Medium Risk (21–50), and High Risk (51–100). Results are presented with exact matched evidence, positive verification indicators, actionable safety precautions, saved-job tracking, warning-gated external application links, and an administrative console for dynamic rule management and audit logging.',
  );
  drawCallout(
    doc,
    'Core Transparency Principle',
    'Risk scores generated by JobShield indicate warning signs found by predefined validation rules—they are NOT definitive proof that a job posting is genuine or fraudulent. The platform never guarantees authenticity solely from a low score.',
    'purple',
  );

  // ================= SECTION 3: PROJECT INTRODUCTION =================
  drawSectionHeading(doc, '03', 'Project Introduction');
  drawSubHeading(doc, '3.1 Problem Statement');
  drawParagraph(
    doc,
    'Students, fresh graduates, and active job seekers frequently encounter deceptive job listings distributed via email, Telegram, WhatsApp, and public classified boards. Scammers commonly impersonate reputed companies, use free personal email providers, promise unrealistically high daily or weekly earnings, and request refundable registration fees, equipment deposits, or bank details prior to an interview. Existing job boards rarely expose clear, auditable rule-based breakdowns explaining why a posting warrants caution.',
  );

  drawSubHeading(doc, '3.2 Proposed System');
  drawParagraph(
    doc,
    'The proposed system accepts structured job advertisement fields through a responsive Glassmorphism interface, executes server-side preprocessing and deterministic rule validation, stores all advertisements and detection results in a relational database with foreign-key integrity, and displays an interactive analytics dashboard. Administrators can inspect high-risk queues, moderate flagged records, manage user access, and tune rule weights and keyword lists without changing source code.',
  );

  drawSubHeading(doc, '3.3 Project Objectives');
  drawBullets(doc, [
    'Build a transparent, zero-AI/zero-ML rule engine that explains every point added to a risk score.',
    'Normalize and validate company details, email domains, salary ranges, and HTTP/HTTPS URLs on the server.',
    'Detect duplicate job submissions across records using normalized cryptographic hashing (SHA-256).',
    'Store users, admins, jobs, results, rules, saved jobs, application history, and activity logs in a normalized 8-table relational schema.',
    'Prevent automatic redirection to suspicious external links by displaying an explicit safety confirmation dialog.',
    'Provide separate user and administrator dashboards backed strictly by live database statistics.',
  ]);

  drawSubHeading(doc, '3.4 Scope & Implementation Status Distinction');
  drawParagraph(
    doc,
    'To maintain complete engineering accuracy, Table 1 explicitly separates the planned academic reference stack (Python/Flask/MySQL/Bootstrap 5/Chart.js) from the live full-stack web application currently running inside this hosted workspace.',
  );
  drawTable(
    doc,
    ['Capability / Layer', 'Status', 'Current Live Implementation', 'Target Reference Blueprint'],
    [
      ['10-Rule Detection Engine', 'Completed', 'TypeScript deterministic engine (src/lib/detection-engine.ts)', 'Python module (detection_engine.py)'],
      ['Backend Web Server', 'Completed', 'Node.js + Express (server.ts) on port 3000', 'Python Flask Blueprints (routes/*.py)'],
      ['Relational Database', 'Completed', 'Cloud SQL PostgreSQL (8 tables via Drizzle ORM)', 'MySQL 8.x (8 tables via MySQL Connector)'],
      ['Authentication & RBAC', 'Completed', 'Firebase Google Sign-In + server ID token check + admins table', 'Flask sessions + Werkzeug password hashing'],
      ['Frontend Glassmorphism UI', 'Completed', 'React 19 + Vite + Tailwind CSS v4 (14 SPA pages, TrustHire header)', 'HTML5 + CSS3 + JS + Bootstrap 5 templates'],
      ['Risk Score Visualization', 'Completed', 'Custom animated SVG circular gauge & CSS distribution bar', 'Chart.js interactive doughnut/bar analytics'],
      ['Saved Jobs & Safe Apply Modal', 'Completed', 'PostgreSQL saved_jobs + application_history + warning modal', 'MySQL saved_jobs + warning modal'],
      ['Admin Rule & User Console', 'Completed', 'Dynamic rule weights, keywords, user roles & job moderation', 'Flask admin blueprint (/admin/*)'],
      ['Downloadable PDF Report', 'Completed', 'Generated via PDFKit (docs/JobShield_Project_Documentation.pdf)', 'Server-side PDF export endpoint'],
      ['CSV Export & Password Login', 'Planned', 'Not yet implemented (Google Sign-In used in preview)', 'Flask-Login + CSV analytics download'],
    ],
    [118, 62, 165, 150],
    { fontSize: 7.4 },
  );

  // ================= SECTION 4: TECHNOLOGY STACK =================
  drawSectionHeading(doc, '04', 'Technology Stack', true);
  drawParagraph(
    doc,
    'The target specification for JobShield combines classic web standards with a lightweight Python backend and relational database for portability and college-level maintainability. Below is the complete specification of each technology in the planned stack:',
  );
  drawTable(
    doc,
    ['Technology', 'Layer', 'Purpose in JobShield Specification', 'Live Workspace Equivalent'],
    [
      ['HTML5', 'Frontend Markup', 'Semantic structure for landing, auth, job submission, result, and admin templates.', 'JSX / HTML5 via React 19 + Vite'],
      ['CSS3', 'Styling & Layout', 'Dark navy/purple Glassmorphism cards, backdrop-filter blur, animations, and responsiveness.', 'Tailwind CSS v4 + custom Glassmorphism utilities'],
      ['JavaScript (ES6+)', 'Client Logic', 'Form validation, async API requests, search filtering, modals, and smooth UI states.', 'TypeScript + React hooks'],
      ['Bootstrap 5', 'UI Grid (Target)', 'Responsive grid system, utility classes, modals, and accessible form controls.', 'Tailwind CSS responsive grid (custom)'],
      ['Python 3.x', 'Detection Logic', 'Clean, beginner-friendly rule validation, keyword matching, regex email/URL checks, scoring.', 'TypeScript rule engine (exact 10 rules)'],
      ['Flask', 'Web Framework', 'Modular routing with Blueprints (auth, user, jobs, admin), Jinja2 templates, sessions.', 'Express.js REST API (server.ts)'],
      ['MySQL 8.x', 'Relational DB', 'ACID-compliant storage of 8 normalized tables with foreign keys, constraints, and indexes.', 'Cloud SQL PostgreSQL (identical 8 tables)'],
      ['Chart.js', 'Analytics (Target)', 'Interactive pie/doughnut and bar charts for risk distribution and admin trends.', 'Animated SVG RiskGauge & progress bar'],
    ],
    [90, 82, 188, 135],
    { fontSize: 7.6 },
  );

  drawCallout(
    doc,
    'Why Zero Machine Learning / Zero AI APIs?',
    'Rule-based engines are completely reproducible, run in single-digit milliseconds without paid API quotas or GPU servers, never hallucinate explanations, and allow administrators to audit or adjust every single keyword and point weight directly inside the database.',
    'info',
  );

  // ================= SECTION 5: MODULE DESCRIPTION =================
  drawSectionHeading(doc, '05', 'Module Description');
  drawParagraph(
    doc,
    'JobShield is organized into seven cohesive modules so each responsibility remains isolated, testable, and easy to maintain:',
  );
  drawTable(
    doc,
    ['Module', 'Primary Responsibilities', 'Key Inputs / Outputs', 'Status'],
    [
      [
        '1. User Registration & Login',
        'Account onboarding, session/token verification, profile editing (name, headline, location, phone), logout, and admin RBAC enforcement.',
        'In: Credentials / Google ID token\nOut: Verified session, User/Admin role',
        'Completed\n(Google Auth)',
      ],
      [
        '2. Job Advertisement Input',
        'Structured 10-field form capturing company name, job title, location, salary range, experience, employment type, description, recruiter email, website, and application link.',
        'In: Raw form fields\nOut: Validated JSON payload',
        'Completed',
      ],
      [
        '3. Job Data Preprocessing',
        'Whitespace trimming, line normalization, email regex verification, HTTP/HTTPS URL validation, numeric salary range parsing (USD/INR/EUR/GBP), word count, and SHA-256 duplicate hashing.',
        'In: Raw job payload\nOut: Normalized record + field errors',
        'Completed',
      ],
      [
        '4. Rule-Based Fake Job Detection',
        'Loads active rules dynamically from the database and executes 10 weighted checks covering identity, email domain, salary realism, fees, payments, URLs, keywords, and clarity.',
        'In: Normalized job + DB rules\nOut: Score (0–100), warningSigns[]',
        'Completed',
      ],
      [
        '5. Result Analysis & Analytics',
        'Presents circular risk gauge, risk band classification, matched warning evidence, positive indicators, validation summary, safety tips, and dashboard distribution metrics.',
        'In: Stored detection_results\nOut: Visual report & KPI counts',
        'Completed\n(SVG Gauge)',
      ],
      [
        '6. Job Application & Saved Jobs',
        'Bookmarks promising jobs with personal notes, maintains searchable analysis history, logs external link clicks, and enforces a warning acknowledgement modal prior to opening external URLs.',
        'In: Save / Apply click + ack\nOut: saved_jobs & application_history',
        'Completed',
      ],
      [
        '7. Admin Management',
        'Provides separate admin overview metrics, flagged high-risk queue, registered user role/status controls, job moderation/deletion, dynamic rule & keyword editing, and activity log auditing.',
        'In: Admin actions & rule edits\nOut: Updated DB state + audit log',
        'Completed',
      ],
    ],
    [102, 210, 123, 60],
    { fontSize: 7.4 },
  );

  // ================= SECTION 6: COMPLETE PROJECT FOLDER STRUCTURE =================
  drawSectionHeading(doc, '06', 'Complete Project Folder Structure', true);
  drawParagraph(
    doc,
    'The blueprint below illustrates the modular Python/Flask project organization specified for standalone academic deployment (alongside an explanation of core files). In the current AI Studio runtime, the equivalent modules reside under server.ts, src/db/, src/lib/, src/middleware/, src/components/, and src/pages/.',
  );
  drawCodeBlock(
    doc,
    'Target Reference Flask Directory Structure (smart-fake-job-detection/)',
    `smart-fake-job-detection/
|-- app.py                     # Flask application factory, blueprint registration, CSRF & error handlers
|-- config.py                  # Environment-based configuration (DB host, secret key, session flags)
|-- db.py                      # MySQL Connector pool helper & parameterized query wrapper
|-- detection_engine.py        # Pure Python preprocessing, normalization & 10-rule scoring engine
|-- requirements.txt           # Flask, mysql-connector-python, python-dotenv, Flask-WTF, Werkzeug
|-- schema.sql                 # Complete MySQL DDL for 8 relational tables & initial detection_rules
|-- .env.example               # Placeholder environment variables (no hardcoded secrets)
|-- README.md                  # Local setup, database migration, and deployment instructions
|-- docs/
|   \`-- JobShield_Project_Documentation.pdf
|-- routes/
|   |-- auth.py                # Registration, login, logout, password hashing, session guard
|   |-- user.py                # User dashboard statistics, profile update, activity feed
|   |-- jobs.py                # Job submission, analysis report, history, saved jobs, apply warning
|   \`-- admin.py               # Admin dashboard, manage users, moderate jobs, edit rules/keywords
|-- templates/
|   |-- base.html              # Shared Glassmorphism layout, navbar, flash messages, footer
|   |-- index.html             # Landing page (hero, how it works, rules, safety tips)
|   |-- about.html             # About Us & transparent rule-based scoring explanation
|   |-- login.html             # User & admin login form
|   |-- register.html          # User registration form
|   |-- dashboard.html         # User dashboard KPI cards, Chart.js risk chart & recent activity
|   |-- submit_job.html        # 10-field validated job advertisement submission form
|   |-- result.html            # Circular risk score, warning signs, positives & safety modal
|   |-- history.html           # Searchable job & application history tables
|   |-- saved_jobs.html        # Bookmarked jobs with personal verification notes
|   |-- profile.html           # Profile management screen
|   \`-- admin/
|       |-- dashboard.html     # Admin overview & flagged high-risk queue
|       |-- users.html         # Registered user directory & role/status controls
|       |-- jobs.html          # Moderation & deletion of submitted job records
|       \`-- rules.html         # Dynamic detection rule weights & keyword editor
\`-- static/
    |-- css/style.css          # Dark navy/purple Glassmorphism theme & responsive rules
    |-- js/main.js             # Form checks, Chart.js rendering, warning modal controller
    \`-- images/                # Local optimized illustrations & icons`,
    6.9,
  );

  // ================= SECTION 7: SYSTEM ARCHITECTURE =================
  drawSectionHeading(doc, '07', 'System Architecture');
  drawParagraph(
    doc,
    'JobShield follows a layered, client–server architecture separating presentation, request routing, data preprocessing, deterministic risk evaluation, and relational persistence. Every request passes through server-side authentication and parameterized queries before returning structured JSON or rendered views.',
  );
  drawSystemArchitectureDiagram(doc);

  drawSubHeading(doc, '7.1 Layer Responsibilities');
  drawBullets(doc, [
    'Presentation Layer: Collects job data, displays inline validation errors, visualizes risk scores and rule evidence, and gates external URL clicks behind an acknowledgement modal.',
    'Backend API & Security Layer: Validates session/Bearer tokens, enforces RBAC for administrator routes, logs significant actions into activity_logs, and returns clean sanitized HTTP errors.',
    'Preprocessing Layer: Removes redundant whitespace, checks email/URL syntax, blocks dangerous URL schemes (javascript:, data:), parses salary ranges across currencies, and generates SHA-256 duplicate hashes.',
    'Rule-Based Detection Engine: Reads enabled detection_rules from the database and evaluates all 10 weighted rules deterministically—producing transparent evidence strings for every matched warning.',
    'Relational Database Layer: Maintains ACID integrity across 8 normalized tables with foreign keys, cascading deletes where appropriate, and unique constraints.',
  ]);

  // ================= SECTION 8: DATA FLOW DIAGRAMS =================
  drawSectionHeading(doc, '08', 'Data Flow Diagrams', true);
  drawParagraph(
    doc,
    'The three Data Flow Diagrams (DFD Levels 0, 1, and 2) illustrate how external entities interact with JobShield processes and relational data stores.',
  );
  drawDfdLevel0(doc);
  drawDfdLevel1(doc);
  drawDfdLevel2(doc);

  // ================= SECTION 9: DATABASE DESIGN =================
  drawSectionHeading(doc, '09', 'Database Design', true);
  drawParagraph(
    doc,
    'The relational database schema contains eight normalized tables linking users, administrators, job advertisements, detection results, configurable detection rules, saved jobs, application history, and activity logs. Below is the complete target MySQL 8.x schema (the live Cloud SQL PostgreSQL instance uses the exact same 8 logical tables and relationships via Drizzle ORM).',
  );
  drawCodeBlock(
    doc,
    'MySQL 8.x Schema — schema.sql (All 8 Normalized Tables)',
    `CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  uid VARCHAR(128) NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NULL,           -- Used in Flask/Werkzeug deployment
  full_name VARCHAR(120) NOT NULL DEFAULT 'Job Seeker',
  headline VARCHAR(140) NOT NULL DEFAULT '',
  location VARCHAR(120) NOT NULL DEFAULT '',
  phone VARCHAR(24) NOT NULL DEFAULT '',
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  uid VARCHAR(128) NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  admin_level VARCHAR(40) NOT NULL DEFAULT 'super_admin',
  permissions VARCHAR(120) NOT NULL DEFAULT 'all',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_admins_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE job_advertisements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  company_name VARCHAR(200) NOT NULL,
  job_title VARCHAR(200) NOT NULL,
  job_location VARCHAR(160) NOT NULL,
  salary_range VARCHAR(160) NOT NULL,
  salary_min INT NULL,
  salary_max INT NULL,
  experience_required VARCHAR(120) NOT NULL,
  employment_type VARCHAR(60) NOT NULL,
  job_description TEXT NOT NULL,
  recruiter_email VARCHAR(255) NOT NULL,
  company_website VARCHAR(500) NOT NULL DEFAULT '',
  application_link VARCHAR(500) NOT NULL DEFAULT '',
  normalized_hash CHAR(64) NOT NULL,
  is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  moderation_status ENUM('active', 'flagged', 'reviewed') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_jobs_hash (normalized_hash),
  CONSTRAINT fk_jobs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE detection_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  job_id INT NOT NULL UNIQUE,
  risk_score TINYINT UNSIGNED NOT NULL,
  risk_level ENUM('Low Risk', 'Medium Risk', 'High Risk') NOT NULL,
  classification_message VARCHAR(255) NOT NULL,
  warning_signs JSON NOT NULL,
  positive_indicators JSON NOT NULL,
  safety_precautions JSON NOT NULL,
  validation_summary JSON NOT NULL,
  disclaimer TEXT NOT NULL,
  analyzed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_results_job FOREIGN KEY (job_id) REFERENCES job_advertisements(id) ON DELETE CASCADE
);

CREATE TABLE detection_rules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rule_key VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  category VARCHAR(60) NOT NULL,
  description VARCHAR(400) NOT NULL,
  weight INT NOT NULL DEFAULT 10,
  keywords JSON NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rules_admin FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE saved_jobs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  job_id INT NOT NULL,
  notes VARCHAR(300) NOT NULL DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_saved_user_job (user_id, job_id),
  CONSTRAINT fk_saved_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_saved_job FOREIGN KEY (job_id) REFERENCES job_advertisements(id) ON DELETE CASCADE
);

CREATE TABLE application_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  job_id INT NOT NULL,
  application_link VARCHAR(500) NOT NULL,
  risk_level_at_click VARCHAR(30) NOT NULL,
  warning_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(40) NOT NULL DEFAULT 'opened_link',
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_apps_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_apps_job FOREIGN KEY (job_id) REFERENCES job_advertisements(id) ON DELETE CASCADE
);

CREATE TABLE activity_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  actor_email VARCHAR(255) NOT NULL DEFAULT '',
  action VARCHAR(160) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id INT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);`,
    6.9,
  );

  drawSubHeading(doc, '9.1 Entity Relationships Summary');
  drawTable(
    doc,
    ['Relationship', 'Cardinality', 'Delete Rule', 'Purpose'],
    [
      ['users -> admins', '1 : 0..1', 'CASCADE', 'Grants privileged administrator access to selected accounts.'],
      ['users -> job_advertisements', '1 : N', 'CASCADE', 'Tracks which user submitted each advertisement for ownership checks.'],
      ['job_advertisements -> detection_results', '1 : 1', 'CASCADE', 'Stores the weighted risk score and evidence for each job record.'],
      ['users -> saved_jobs <- job_advertisements', 'M : N (unique pair)', 'CASCADE', 'Allows users to bookmark analyzed jobs once with optional notes.'],
      ['users -> application_history <- job_advertisements', '1 : N', 'CASCADE', 'Records every external link visit and warning acknowledgement.'],
      ['users -> detection_rules (updated_by)', '1 : N', 'SET NULL', 'Preserves rule configuration history if an admin account is removed.'],
      ['users -> activity_logs', '1 : N', 'SET NULL', 'Maintains audit trail for compliance and incident investigation.'],
    ],
    [168, 80, 62, 185],
    { fontSize: 7.4 },
  );

  // ================= SECTION 10: DETECTION LOGIC =================
  drawSectionHeading(doc, '10', 'Detection Logic & Weighted Risk Scoring', true);
  drawParagraph(
    doc,
    'The detection engine executes strictly deterministic checks—zero machine learning, zero TensorFlow/Scikit-learn models, and zero external AI APIs. Every enabled rule loaded from the database evaluates normalized fields and appends an evidence record with its configured weight if triggered.',
  );

  drawTable(
    doc,
    ['Rule Key', 'Category', 'Weight', 'Trigger Condition & Example Indicators'],
    [
      ['missing_company_info', 'Identity', '+15 pts', 'Company name < 3 characters or contains vague terms (confidential, undisclosed, tbd, reputed company, n/a).'],
      ['suspicious_email_domain', 'Contact', '+20 pts', 'Malformed email, free/disposable domain (gmail.com, yahoo.com, protonmail.com, mailinator.com), or domain mismatch vs. company website.'],
      ['unrealistic_salary', 'Compensation', '+15 pts', 'Extreme annualized pay threshold (>= $350k eq.), suspiciously high daily payout, or phrases like "unlimited earning", "guaranteed income", "daily payout".'],
      ['registration_fee', 'Financial Red Flag', '+30 pts', 'Matches registration fee, processing fee, onboarding fee, refundable deposit, ID card fee, training fee, or pay to apply.'],
      ['advance_payment', 'Financial Red Flag', '+30 pts', 'Matches advance payment, wire transfer, Western Union, gift card, bitcoin/USDT, UPI transfer, send money, or upfront equipment purchase.'],
      ['no_company_website', 'Identity', '+10 pts', 'Missing website, invalid URL, or hosted on free/shortened domains (bit.ly, linktr.ee, blogspot.com, wixsite.com).'],
      ['suspicious_keywords', 'Language', '+10 pts', 'Urgency & scam indicators: whatsapp only, telegram only, no interview, guaranteed job, work 2 hours, copy paste job, mystery shopper.'],
      ['unclear_responsibilities', 'Content Quality', '+10 pts', 'Job description has fewer than 30 words or lacks at least 2 role duty terms (responsibilities, requirements, develop, analyze, manage).'],
      ['high_pay_no_experience', 'Compensation', '+15 pts', 'Combines fresher / zero experience / no degree markers with unusually high pay (>= $90k/yr eq. or >= INR 15 LPA eq.).'],
      ['unverified_application_link', 'Link Safety', '+15 pts', 'Missing link, unencrypted http://, raw IP URL, shortened link (bit.ly, tinyurl.com), messaging link (wa.me, t.me), or generic Google Form.'],
    ],
    [118, 76, 46, 255],
    { fontSize: 7.3 },
  );

  drawSubHeading(doc, '10.1 Risk Calculation Formula & Classification Bands');
  drawCodeBlock(
    doc,
    'Deterministic Weighted Scoring Pseudocode',
    `raw_score = sum(rule.weight for rule in active_rules if rule.triggered(normalized_job))
risk_score = min(100, max(0, raw_score))

if risk_score <= 20:
    classification = "Low Risk – No major warning signs detected."
elif risk_score <= 50:
    classification = "Medium Risk – Further verification recommended."
else:
    classification = "High Risk – Multiple suspicious indicators detected."`,
    8,
  );

  drawCallout(
    doc,
    'Important Risk Disclaimer',
    'These results indicate risk based on predefined validation rules, NOT proof that a job is genuine or fake. Never guarantee authenticity based solely on the risk score. Candidates must independently verify employer registration, office location, and interviewer identity.',
    'warning',
  );

  // ================= SECTION 11: APPLICATION WORKFLOW =================
  drawSectionHeading(doc, '11', 'Application Workflow');
  drawBullets(doc, [
    'Step 1 — Onboarding & Authentication: User visits the Landing Page, registers or signs in securely, and completes optional profile details (headline, location, phone).',
    'Step 2 — Job Submission: User opens Analyze Job and fills all 10 form fields (with optional sample-fill buttons in the live preview to test standard vs. suspicious postings).',
    'Step 3 — Server Validation & Duplicate Check: The server trims whitespace, validates email regex and HTTP/HTTPS URL schemes, checks salary min <= max, and computes a SHA-256 hash to detect duplicate postings.',
    'Step 4 — Dynamic Rule Evaluation: All currently enabled detection_rules and keywords are fetched from the database and evaluated against the normalized job record.',
    'Step 5 — Persistence & Audit Logging: Both job_advertisements and detection_results are persisted, and an entry is appended to activity_logs.',
    'Step 6 — Result Report Review: User inspects the circular Risk Gauge (0–100), warning signs with exact evidence, positive indicators, validation summary, and contextual safety tips.',
    'Step 7 — Save or Safely Apply: User can bookmark the job with personal notes, delete the record, or open the external application link only after acknowledging the Safety Warning Modal (recorded in application_history).',
    'Step 8 — Administrative Oversight: Admins inspect platform-wide statistics, review high-risk flagged submissions, update user roles or active status, moderate or delete postings, and tune rule weights/keywords dynamically.',
  ]);

  // ================= SECTION 12: USER INTERFACE DESIGN =================
  drawSectionHeading(doc, '12', 'User Interface Design (Glassmorphism)');
  drawParagraph(
    doc,
    'The interface applies a refined dark navy and purple Glassmorphism design language optimized for high legibility, calm visual hierarchy, and full responsiveness across mobile, tablet, and desktop screens.',
  );
  drawTable(
    doc,
    ['Design Element', 'Specification'],
    [
      ['Color Tokens', 'Canvas #0B1020 · Primary Violet #8B5CF6 · Secondary Cyan #06B6D4 · Success #22C55E · Warning #F59E0B · Danger #EF4444 · Text #F8FAFC.'],
      ['Glass Surfaces', 'Semi-transparent dark slate panels with backdrop-filter: blur(16–22px), 1px soft white hairline borders (rgba(255,255,255,0.08)), rounded corners, subtle hover elevation.'],
      ['Typography', 'Outfit (headings & wordmark), Plus Jakarta Sans (body prose), and JetBrains Mono with tabular numerals for scores, timestamps, weights, and metrics.'],
      ['Navigation Shell', 'Public pages use a clean 3-zone top bar (TrustHire wordmark, 4 navigation links, 1 primary action). Authenticated pages use a 256px desktop sidebar separating Workspace and Administration, collapsing to a slide-over drawer on mobile.'],
      ['Data Visualization', 'Animated circular SVG RiskGauge (live app) and horizontal risk distribution bar; target Flask stack additionally specifies Chart.js doughnut and bar charts.'],
      ['Accessibility', 'Risk states never rely on color alone—each combines an explicit icon (ShieldCheck / AlertTriangle / ShieldAlert), text label, and numeric score.'],
    ],
    [115, 380],
    { fontSize: 7.8 },
  );

  // ================= SECTION 13: FUNCTIONAL & NON-FUNCTIONAL REQUIREMENTS =================
  drawSectionHeading(doc, '13', 'Functional and Non-Functional Requirements', true);
  drawSubHeading(doc, '13.1 Functional Requirements');
  drawBullets(doc, [
    'FR-01: Users shall register, log in, log out, and edit their profile information.',
    'FR-02: Users shall submit job advertisements containing up to 10 structured fields with clear validation messages.',
    'FR-03: The backend shall normalize input text, validate email and URL formats, parse salary ranges, and flag duplicate postings.',
    'FR-04: The rule engine shall compute a deterministic 0–100 risk score using database-stored rule weights and keywords.',
    'FR-05: Users shall view detailed analysis reports with warning signs, positive indicators, and safety precautions.',
    'FR-06: Users shall filter job history by risk band, search text, bookmark jobs with notes, and view application link history.',
    'FR-07: Clicking any external application link shall trigger a safety warning modal before opening the link in a new tab.',
    'FR-08: Administrators shall view platform statistics, moderate/delete jobs, manage users, edit detection rules, and inspect activity logs.',
  ]);
  drawSubHeading(doc, '13.2 Non-Functional Requirements');
  drawBullets(doc, [
    'NFR-01 (Performance): Deterministic rule evaluation completes in < 15 ms per posting without external AI latency.',
    'NFR-02 (Explainability): 100% of risk score points must trace back to an explicit, human-readable rule record.',
    'NFR-03 (Responsive Layout): Seamless usability across 360px mobile, 768px tablet, and 1440px desktop viewports.',
    'NFR-04 (Reliability): Two-layer error handling logs database details server-side while returning clean generic error responses to users.',
    'NFR-05 (Maintainability): Modular separation between routing, database schema, preprocessing, and detection engine.',
    'NFR-06 (Portability): PDF documentation generated in ISO A4 format readable on both mobile and desktop viewers.',
  ]);

  // ================= SECTION 14: SECURITY REQUIREMENTS =================
  drawSectionHeading(doc, '14', 'Security Requirements');
  drawTable(
    doc,
    ['Security Control', 'Live Hosted App (Completed)', 'Flask / MySQL Target Spec'],
    [
      ['Authentication', 'Firebase Google Sign-In; short-lived ID tokens verified cryptographically on every API call via firebase-admin.', 'Werkzeug password hashing (scrypt/pbkdf2) + HTTP-only secure session cookies.'],
      ['Role-Based Access', 'Server middleware checks PostgreSQL admins table before allowing any /api/admin/* route.', 'Flask decorator verifying session role against admins table.'],
      ['SQL Injection Prevention', '100% parameterized queries via Drizzle ORM type-safe builders.', 'Parameterized %s placeholders with mysql-connector-python.'],
      ['XSS & Safe Rendering', 'React automatic text escaping; zero raw HTML injection of user inputs.', 'Jinja2 auto-escaping enabled; strict CSP headers.'],
      ['URL & Link Safety', 'Strict http:/https: parser blocks javascript:/data: schemes; explicit warning modal with noopener noreferrer.', 'Same server URL validation + mandatory warning confirmation view.'],
      ['CSRF & Headers', 'Bearer token header immune to ambient cookie CSRF; X-Content-Type-Options: nosniff & Referrer-Policy.', 'Flask-WTF CSRF tokens on all POST/PUT/DELETE forms.'],
      ['Secrets Hygiene', 'Credentials read strictly from server-side process.env; zero hardcoded API keys or passwords.', 'Secrets stored in server .env excluded from Git.'],
      ['Ownership Checks', 'Users can read, save, apply to, or delete only their own job records unless verified admin.', 'Enforce user_id == current_user.id on every single job route.'],
    ],
    [102, 198, 195],
    { fontSize: 7.4 },
  );

  // ================= SECTION 15: TESTING DOCUMENTATION =================
  drawSectionHeading(doc, '15', 'Testing Documentation', true);
  drawParagraph(
    doc,
    'The test matrix below covers authentication, form validation, preprocessing, rule scoring, database persistence, external link safety, and administrator workflows. Automated verification executed during build confirmed the detection engine produced 0/100 (Low Risk, 6 positive checks) on a standard corporate sample and 100/100 (High Risk, 10 triggered rules) on a high-risk sample.',
  );
  drawTable(
    doc,
    ['ID', 'Module', 'Test Scenario', 'Expected Result', 'Verification'],
    [
      ['TC-01', 'Auth', 'Access /api/dashboard without token', 'HTTP 401 Unauthorized returned; UI redirects to login.', 'Verified (Code)'],
      ['TC-02', 'Auth / RBAC', 'Non-admin user requests /api/admin/overview', 'HTTP 403 Forbidden; UI renders Access Restricted view.', 'Verified (Code)'],
      ['TC-03', 'Submission', 'Submit empty form or invalid email format', 'Inline field error messages displayed; HTTP 400 returned.', 'Verified (Code)'],
      ['TC-04', 'Validation', 'Enter salary range min > max (e.g. 50000 - 20000)', 'Rejected with “minimum cannot be greater than maximum”.', 'Verified (Code)'],
      ['TC-05', 'URL Safety', 'Submit javascript:alert(1) as application link', 'Blocked by parseSafeHttpUrl(); rejected with HTTP 400.', 'Verified (Code)'],
      ['TC-06', 'Detection', 'Standard corporate posting (custom domain, HTTPS, 60+ words)', '0/100 Low Risk, 0 warnings, 6 positive indicators.', 'PASS (Automated)'],
      ['TC-07', 'Detection', 'Risky posting (free email, reg fee, crypto, bit.ly, urgent)', '100/100 High Risk, all 10 warning rules triggered.', 'PASS (Automated)'],
      ['TC-08', 'Duplicate', 'Submit identical company + title + email + location twice', 'SHA-256 hash matches; validationSummary.isDuplicate = true.', 'Verified (Code)'],
      ['TC-09', 'Database', 'Verify all 8 Cloud SQL PostgreSQL tables & columns', 'All 8 tables present with expected data types & FK constraints.', 'PASS (SQL Query)'],
      ['TC-10', 'Safe Apply', 'Click Apply on High-Risk job without checkbox ack', 'API rejects HTTP 400 until warningAcknowledged is true.', 'Verified (Code)'],
      ['TC-11', 'Saved Jobs', 'Bookmark job, add note, refresh page', 'Job & note persist via unique (user_id, job_id) constraint.', 'Verified (Code)'],
      ['TC-12', 'Admin Rules', 'Admin changes rule weight & disables a keyword rule', 'DB row updates; subsequent job analysis uses new weight.', 'Verified (Code)'],
      ['TC-13', 'Build / Types', 'Run Vite production build and TypeScript type check', 'Zero compile errors, zero tsc --noEmit lint errors.', 'PASS (Automated)'],
    ],
    [38, 62, 160, 165, 70],
    { fontSize: 7.2 },
  );

  // ================= SECTION 16: FUTURE ENHANCEMENTS =================
  drawSectionHeading(doc, '16', 'Future Enhancements');
  drawParagraph(
    doc,
    'The following features are explicitly planned for future iterations and are NOT currently implemented in the live workspace:',
  );
  drawBullets(doc, [
    'Interactive Chart.js trend lines displaying weekly high-risk posting spikes for administrators.',
    'Browser extension allowing candidates to highlight and scan job listings directly on external career boards.',
    'WHOIS / DNS domain-age lookup (with strict SSRF protection) to flag newly registered recruiter domains.',
    'Multi-language rule dictionaries covering regional scam phrases beyond English.',
    'Scheduled email digests summarizing flagged high-risk advertisements for college placement cells.',
    'Downloadable CSV and printable individual job analysis reports for academic submissions.',
    'Optional standalone Python/Flask + MySQL Docker packaging alongside the live Node.js deployment.',
  ]);

  // ================= SECTION 17: CONCLUSION =================
  drawSectionHeading(doc, '17', 'Conclusion');
  drawParagraph(
    doc,
    'JobShield – Smart Fake Job Detection and Analytics System demonstrates how transparent, rule-based software engineering can meaningfully reduce candidate exposure to employment scams without relying on opaque AI or machine learning models. By combining strict input normalization, 10 configurable weighted checks, a normalized 8-table relational database, warning-gated external link handling, and role-protected administration, the system delivers actionable, explainable risk analysis inside a modern Glassmorphism web interface.',
  );
  drawParagraph(
    doc,
    'Every risk score presented by the system serves as an informative safeguard rather than proof of authenticity or fraud—empowering students, job seekers, and placement coordinators to verify opportunities critically and avoid common financial and phishing traps.',
  );

  // ================= FILL TABLE OF CONTENTS (PAGE 2) =================
  doc.switchToPage(tocPageIndex);
  const origTocTop = doc.page.margins.top;
  const origTocBottom = doc.page.margins.bottom;
  doc.page.margins.top = 0;
  doc.page.margins.bottom = 0;

  let tocY = MARGIN + 72;
  const fullToc: TocEntry[] = [{ num: '01', title: 'Cover Page', page: 1, level: 1 }, ...tocEntries];
  for (const entry of fullToc) {
    const label = `${entry.num}.  ${entry.title}`;
    const pageStr = String(entry.page);

    doc.save();
    doc.fillColor(COLORS.blueDark).font('Helvetica-Bold').fontSize(9.8).text(label, MARGIN + 6, tocY, {
      width: CONTENT_W - 60,
      lineBreak: false,
    });
    const labelW = doc.widthOfString(label);
    const dotStart = MARGIN + 14 + labelW;
    const dotEnd = PAGE_W - MARGIN - 34;
    if (dotEnd > dotStart + 8) {
      doc
        .moveTo(dotStart, tocY + 8)
        .lineTo(dotEnd, tocY + 8)
        .dash(1, { space: 3 })
        .lineWidth(0.7)
        .strokeColor(COLORS.slate300)
        .stroke();
      doc.undash();
    }
    doc.fillColor(COLORS.purpleDark).font('Helvetica-Bold').fontSize(9.8).text(pageStr, PAGE_W - MARGIN - 28, tocY, {
      width: 24,
      align: 'right',
      lineBreak: false,
    });
    doc.restore();
    tocY += 23;
  }

  // Add helpful TOC note box at bottom of Page 2
  doc.save();
  doc.roundedRect(MARGIN, PAGE_H - 180, CONTENT_W, 88, 6).fill(COLORS.indigoTint);
  doc.rect(MARGIN, PAGE_H - 180, 4, 88).fill(COLORS.purple);
  doc.fillColor(COLORS.purpleDark).font('Helvetica-Bold').fontSize(9).text('How to Read This Documentation', MARGIN + 14, PAGE_H - 166, { lineBreak: false });
  doc
    .fillColor(COLORS.slate700)
    .font('Helvetica')
    .fontSize(8.5)
    .text(
      '• Completed items denote features currently implemented and running inside the live workspace.\n• Target / Planned items denote the Python/Flask/MySQL/Bootstrap 5/Chart.js blueprint specification.\n• All vector architecture and Data Flow Diagrams (Levels 0, 1, and 2) were rendered natively for crisp zoom on both mobile and desktop PDF viewers.',
      MARGIN + 14,
      PAGE_H - 148,
      { width: CONTENT_W - 28, lineGap: 3.2 },
    );
  doc.restore();
  doc.page.margins.top = origTocTop;
  doc.page.margins.bottom = origTocBottom;

  // ================= RUNNING HEADERS & FOOTERS (PAGES 2..N) =================
  const range = doc.bufferedPageRange();
  const totalPages = range.count;
  for (let i = 1; i < totalPages; i++) {
    doc.switchToPage(range.start + i);
    const pageNum = i + 1;
    const savedTop = doc.page.margins.top;
    const savedBottom = doc.page.margins.bottom;
    doc.page.margins.top = 0;
    doc.page.margins.bottom = 0;

    doc.save();
    // Header line
    doc
      .fillColor(COLORS.slate500)
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .text('JobShield – Smart Fake Job Detection and Analytics System', MARGIN, 24, {
        width: CONTENT_W - 115,
        lineBreak: false,
      });
    doc
      .fillColor(COLORS.purple)
      .font('Helvetica')
      .fontSize(7.5)
      .text('Technical Documentation', PAGE_W - MARGIN - 110, 24, {
        width: 110,
        align: 'right',
        lineBreak: false,
      });
    doc
      .moveTo(MARGIN, 37)
      .lineTo(PAGE_W - MARGIN, 37)
      .lineWidth(0.6)
      .strokeColor(COLORS.slate200)
      .stroke();

    // Footer line
    doc
      .moveTo(MARGIN, PAGE_H - 42)
      .lineTo(PAGE_W - MARGIN, PAGE_H - 42)
      .lineWidth(0.6)
      .strokeColor(COLORS.slate200)
      .stroke();
    doc
      .fillColor(COLORS.slate500)
      .font('Helvetica')
      .fontSize(7.5)
      .text('Rule-Based Verification · Risk Score Indicates Warning Signs, Not Proof', MARGIN, PAGE_H - 33, {
        width: CONTENT_W - 90,
        lineBreak: false,
      });
    doc
      .fillColor(COLORS.blueDark)
      .font('Helvetica-Bold')
      .fontSize(7.8)
      .text(`Page ${pageNum} of ${totalPages}`, PAGE_W - MARGIN - 80, PAGE_H - 33, {
        width: 80,
        align: 'right',
        lineBreak: false,
      });
    doc.restore();
    doc.page.margins.top = savedTop;
    doc.page.margins.bottom = savedBottom;
  }

  doc.end();

  await new Promise<void>((resolve, reject) => {
    stream.on('finish', () => resolve());
    stream.on('error', reject);
  });

  const stat = fs.statSync(OUTPUT_PATH);
  console.log(`Generated ${OUTPUT_PATH} (${totalPages} pages, ${stat.size} bytes)`);
}

generatePdf().catch((err) => {
  console.error('PDF generation failed:', err);
  process.exit(1);
});
