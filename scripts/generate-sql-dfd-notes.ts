import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';

const OUTPUT_DIR = path.resolve(process.cwd(), 'docs');
const OUTPUT_PATH = path.join(OUTPUT_DIR, 'JobShield_SQL_DFD_Notes.pdf');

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
  green: '#15803D',
  greenSoft: '#DCFCE7',
  white: '#FFFFFF',
  canvasSoft: '#F8FAFC',
  indigoTint: '#EEF2FF',
  slate900: '#0F172A',
  slate700: '#334155',
  slate500: '#64748B',
  slate200: '#E2E8F0',
};

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 44;
const CONTENT_W = PAGE_W - MARGIN * 2;

function withFixedMargins(doc: PDFKit.PDFDocument, fn: () => void) {
  const prevTop = doc.page.margins.top;
  const prevBottom = doc.page.margins.bottom;
  doc.page.margins.top = 0;
  doc.page.margins.bottom = 0;
  try {
    fn();
  } finally {
    doc.page.margins.top = prevTop;
    doc.page.margins.bottom = prevBottom;
  }
}

function drawHeaderBand(doc: PDFKit.PDFDocument, pageTitle: string, subtitle: string) {
  withFixedMargins(doc, () => {
    doc.save();
    doc.rect(0, 0, PAGE_W, 76).fill(COLORS.navy);
    doc.rect(0, 76, PAGE_W, 3.5).fill(COLORS.purple);
    doc.fillColor('#93C5FD').font('Helvetica-Bold').fontSize(7.6).text('JOBSHIELD | QUICK STUDY & VIVA NOTES', MARGIN, 19, { lineBreak: false });
    doc.fillColor(COLORS.white).font('Helvetica-Bold').fontSize(19).text(pageTitle, MARGIN, 32, { lineBreak: false });
    doc.fillColor('#CBD5E1').font('Helvetica').fontSize(8.4).text(subtitle, MARGIN, 56, { lineBreak: false });
    doc.restore();
  });
  doc.y = 94;
}

function drawFooter(doc: PDFKit.PDFDocument, pageNum: number, totalPages: number) {
  withFixedMargins(doc, () => {
    doc.save();
    doc.moveTo(MARGIN, PAGE_H - 36).lineTo(PAGE_W - MARGIN, PAGE_H - 36).lineWidth(0.6).strokeColor(COLORS.slate200).stroke();
    doc.fillColor(COLORS.slate500).font('Helvetica').fontSize(7.5).text('JobShield - SQL & DFD Short Notes (Rule-Based System)', MARGIN, PAGE_H - 27, { lineBreak: false });
    doc.fillColor(COLORS.blueDark).font('Helvetica-Bold').fontSize(7.5).text(`Page ${pageNum} of ${totalPages}`, PAGE_W - MARGIN - 80, PAGE_H - 27, { width: 80, align: 'right', lineBreak: false });
    doc.restore();
  });
}

function drawSectionTitle(doc: PDFKit.PDFDocument, text: string, gapTop = 4, gapBottom = 17) {
  const y = doc.y + gapTop;
  doc.save();
  doc.rect(MARGIN, y + 1, 3.5, 12).fill(COLORS.purple);
  doc.fillColor(COLORS.blueDark).font('Helvetica-Bold').fontSize(10.4).text(text, MARGIN + 10, y, { width: CONTENT_W - 10, lineBreak: false });
  doc.restore();
  doc.y = y + gapBottom;
}

function drawTable(
  doc: PDFKit.PDFDocument,
  headers: string[],
  rows: string[][],
  colWidths: number[],
  fontSize = 7.4,
  padY = 3.5,
  headerH = 18,
  afterGap = 8,
) {
  const padX = 5.5;
  let y = doc.y;

  withFixedMargins(doc, () => {
    doc.save();
    doc.rect(MARGIN, y, CONTENT_W, headerH).fill(COLORS.blueDark);
    let x = MARGIN;
    for (let i = 0; i < headers.length; i++) {
      doc.fillColor(COLORS.white).font('Helvetica-Bold').fontSize(fontSize).text(headers[i], x + padX, y + (headerH - fontSize) / 2, {
        width: colWidths[i] - padX * 2,
        lineBreak: false,
      });
      x += colWidths[i];
    }
    doc.restore();
    y += headerH;

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      let maxH = 0;
      for (let i = 0; i < row.length; i++) {
        const h = doc.font(i === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(fontSize).heightOfString(row[i], {
          width: colWidths[i] - padX * 2,
          lineGap: 1.2,
        });
        if (h > maxH) maxH = h;
      }
      const rowH = Math.max(15, maxH + padY * 2);
      doc.save();
      doc.rect(MARGIN, y, CONTENT_W, rowH).fill(r % 2 === 0 ? COLORS.white : COLORS.canvasSoft);
      doc.moveTo(MARGIN, y + rowH).lineTo(PAGE_W - MARGIN, y + rowH).lineWidth(0.5).strokeColor(COLORS.slate200).stroke();
      let cx = MARGIN;
      for (let i = 0; i < row.length; i++) {
        doc.fillColor(i === 0 ? COLORS.slate900 : COLORS.slate700).font(i === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(fontSize).text(row[i], cx + padX, y + padY, {
          width: colWidths[i] - padX * 2,
          lineGap: 1.2,
        });
        cx += colWidths[i];
      }
      doc.restore();
      y += rowH;
    }
  });

  doc.y = y + afterGap;
}

function drawCodeBlock(doc: PDFKit.PDFDocument, label: string, code: string) {
  const fontSize = 6.9;
  const lineH = 9.5;
  const lines = code.trimEnd().split('\n');
  const headerH = 14;
  const padY = 5.5;
  const boxH = headerH + lines.length * lineH + padY * 2;
  const startY = doc.y;

  withFixedMargins(doc, () => {
    doc.save();
    doc.roundedRect(MARGIN, startY, CONTENT_W, boxH, 4.5).fill(COLORS.navy);
    doc.roundedRect(MARGIN, startY, CONTENT_W, headerH, 4.5).fill('#1E293B');
    doc.rect(MARGIN, startY + headerH - 4.5, CONTENT_W, 4.5).fill('#1E293B');
    doc.fillColor('#93C5FD').font('Helvetica-Bold').fontSize(6.9).text(label, MARGIN + 9, startY + 3.8, { lineBreak: false });
    let ty = startY + headerH + padY;
    doc.font('Courier').fontSize(fontSize).fillColor('#E2E8F0');
    for (const line of lines) {
      doc.text(line, MARGIN + 9, ty, { width: CONTENT_W - 18, lineBreak: false });
      ty += lineH;
    }
    doc.restore();
  });

  doc.y = startY + boxH + 7;
}

function drawArrow(
  doc: PDFKit.PDFDocument,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color = COLORS.blueDark,
  label?: string,
  dx = 0,
  dy = -10,
  width = 80,
) {
  withFixedMargins(doc, () => {
    doc.save();
    doc.lineWidth(1.15).strokeColor(color).moveTo(x1, y1).lineTo(x2, y2).stroke();
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const head = 5.2;
    doc
      .fillColor(color)
      .moveTo(x2, y2)
      .lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6))
      .lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6))
      .closePath()
      .fill();
    if (label) {
      const mx = (x1 + x2) / 2 + dx;
      const my = (y1 + y2) / 2 + dy;
      doc.fillColor(COLORS.slate700).font('Helvetica-Bold').fontSize(6.3).text(label, mx - width / 2, my, { width, align: 'center', lineBreak: false });
    }
    doc.restore();
  });
}

function drawBox(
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
  withFixedMargins(doc, () => {
    doc.save();
    doc.roundedRect(x, y, w, h, 6).fillAndStroke(fill, stroke);
    const titleH = doc.font('Helvetica-Bold').fontSize(7.8).heightOfString(title, { width: w - 10, align: 'center', lineGap: 1 });
    const subH = subtitle ? doc.font('Helvetica').fontSize(6.4).heightOfString(subtitle, { width: w - 10, align: 'center', lineGap: 1.2 }) : 0;
    const totalTextH = titleH + (subtitle ? subH + 2.5 : 0);
    const startTextY = y + Math.max(5, (h - totalTextH) / 2);

    doc.fillColor(titleColor).font('Helvetica-Bold').fontSize(7.8).text(title, x + 5, startTextY, { width: w - 10, align: 'center', lineGap: 1 });
    if (subtitle) {
      doc.fillColor(COLORS.slate700).font('Helvetica').fontSize(6.4).text(subtitle, x + 5, startTextY + titleH + 2.5, { width: w - 10, align: 'center', lineGap: 1.2 });
    }
    doc.restore();
  });
}

function drawDataStore(doc: PDFKit.PDFDocument, x: number, y: number, w: number, h: number, id: string, label: string) {
  withFixedMargins(doc, () => {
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
    doc.fillColor(COLORS.purpleDark).font('Helvetica-Bold').fontSize(6.9).text(id, x + 2, y + h / 2 - 3.5, { width: 18, align: 'center', lineBreak: false });
    doc.fillColor(COLORS.slate900).font('Helvetica-Bold').fontSize(6.9).text(label, x + 26, y + h / 2 - 3.5, { width: w - 29, lineBreak: false });
    doc.restore();
  });
}

function drawBullets(doc: PDFKit.PDFDocument, items: string[], fontSize = 8.0, itemGap = 3.5) {
  withFixedMargins(doc, () => {
    for (const item of items) {
      const h = doc.font('Helvetica').fontSize(fontSize).heightOfString(item, { width: CONTENT_W - 14, lineGap: 1.6 });
      const y = doc.y;
      doc.save();
      doc.circle(MARGIN + 4.5, y + fontSize * 0.45, 1.8).fill(COLORS.purple);
      doc.restore();
      doc.fillColor(COLORS.slate700).font('Helvetica').fontSize(fontSize).text(item, MARGIN + 12, y, { width: CONTENT_W - 12, lineGap: 1.6 });
      doc.y = y + h + itemGap;
    }
  });
  doc.y += 4;
}

async function generate() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const doc = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    bufferPages: true,
    info: {
      Title: 'JobShield - SQL & DFD Short Notes',
      Subject: 'Quick revision sheet for SQL schema, queries, and DFD Levels 0, 1, and 2',
    },
  });

  const stream = fs.createWriteStream(OUTPUT_PATH);
  doc.pipe(stream);

  // ================= PAGE 1: SQL SHORT NOTES =================
  drawHeaderBand(doc, 'SQL Database Short Notes', '8-table relational schema, keys, relationships, and essential queries (MySQL / PostgreSQL)');

  drawSectionTitle(doc, '1. The 8 Normalized Tables', 2, 16);
  drawTable(
    doc,
    ['Table Name', 'Primary Key', 'Foreign Keys & Constraints', 'Purpose'],
    [
      ['users', 'id (PK)', 'uid UNIQUE, email UNIQUE', 'Registered accounts, profile details, role & active flag.'],
      ['admins', 'id (PK)', 'user_id (FK -> users, UNIQUE)', 'Grants admin privileges separately from regular users.'],
      ['job_advertisements', 'id (PK)', 'user_id (FK -> users), idx normalized_hash', '10-field job submission, moderation status & duplicate hash.'],
      ['detection_results', 'id (PK)', 'job_id (FK -> job_advertisements, UNIQUE)', 'Stores risk_score (0-100), risk_level, warnings & indicators JSON.'],
      ['detection_rules', 'id (PK)', 'rule_key UNIQUE, updated_by (FK -> users)', 'Admin-editable weights, keywords JSON & enabled toggles.'],
      ['saved_jobs', 'id (PK)', 'user_id FK, job_id FK, UNIQUE(user_id, job_id)', 'Bookmarked jobs with optional personal notes.'],
      ['application_history', 'id (PK)', 'user_id FK, job_id FK', 'Logs external link opens & safety warning acknowledgement.'],
      ['activity_logs', 'id (PK)', 'user_id (FK -> users, ON DELETE SET NULL)', 'Audit trail of submissions, saves, rule edits & moderation.'],
    ],
    [104, 56, 168, 179.28],
    7.0,
    3.0,
    17,
    8,
  );

  drawSectionTitle(doc, '2. Core Relationships Summary', 2, 16);
  drawBullets(
    doc,
    [
      '1 : 0..1  |  users -> admins (an account may optionally hold an administrator record; CASCADE on delete).',
      '1 : N     |  users -> job_advertisements (one user submits many jobs; ownership checked on every route).',
      '1 : 1     |  job_advertisements -> detection_results (each job maps to exactly one scored analysis report).',
      'M : N     |  users <-> saved_jobs <-> job_advertisements (UNIQUE pair prevents duplicate bookmarks).',
      '1 : N     |  users -> application_history <- job_advertisements (tracks every external application click).',
      '1 : N     |  users -> detection_rules (updated_by) & activity_logs (SET NULL preserves audit history).',
    ],
    7.7,
    2.6,
  );

  drawSectionTitle(doc, '3. Essential SQL Queries (Parameterized for Security)', 3, 16);
  drawCodeBlock(
    doc,
    "A. Fetch a user's analyzed jobs joined with detection results",
    `SELECT j.id, j.company_name, j.job_title, r.risk_score, r.risk_level, j.created_at
FROM job_advertisements j
INNER JOIN detection_results r ON r.job_id = j.id
WHERE j.user_id = %s
ORDER BY j.created_at DESC;`,
  );

  drawCodeBlock(
    doc,
    'B. Dashboard Risk Breakdown Counts (Low / Medium / High)',
    `SELECT r.risk_level, COUNT(*) AS total
FROM detection_results r
INNER JOIN job_advertisements j ON j.id = r.job_id
WHERE j.user_id = %s
GROUP BY r.risk_level;`,
  );

  drawCodeBlock(
    doc,
    'C. Duplicate Job Check via SHA-256 Normalized Hash',
    `SELECT id FROM job_advertisements
WHERE normalized_hash = %s
ORDER BY created_at DESC LIMIT 1;`,
  );

  drawCodeBlock(
    doc,
    'D. Admin: Update Detection Rule Weight & Keywords',
    `UPDATE detection_rules
SET weight = %s, keywords = %s, is_enabled = %s, updated_by = %s, updated_at = NOW()
WHERE id = %s;`,
  );

  // Soft Key Tip Box
  const tipY = doc.y + 4;
  const tipH = 60;
  withFixedMargins(doc, () => {
    doc.save();
    doc.roundedRect(MARGIN, tipY, CONTENT_W, tipH, 6).fill(COLORS.indigoTint);
    doc.rect(MARGIN, tipY, 3.5, tipH).fill(COLORS.blue);
    doc.fillColor(COLORS.blueDark).font('Helvetica-Bold').fontSize(8.2).text('Key SQL Best Practices Used in JobShield / TrustHire', MARGIN + 12, tipY + 8, { lineBreak: false });
    doc.fillColor(COLORS.slate700).font('Helvetica').fontSize(7.4).text(
      '- Always use parameterized queries (%s in MySQL / Drizzle ORM builders in PostgreSQL) to block SQL injection.\n- Use ON DELETE CASCADE on child job/result rows and ON DELETE SET NULL on audit logs so history survives account removal.\n- Live hosted workspace runs Cloud SQL PostgreSQL (TrustHire UI); target academic reference blueprint uses MySQL 8.x.',
      MARGIN + 12,
      tipY + 21,
      { width: CONTENT_W - 22, lineGap: 2.2 },
    );
    doc.restore();
  });
  doc.y = tipY + tipH;

  console.log(`Page 1 content ended at y=${doc.y.toFixed(1)} (limit ~798)`);

  // ================= PAGE 2: DFD LEVEL 0 & LEVEL 1 =================
  doc.addPage();
  drawHeaderBand(doc, 'DFD Short Notes (Levels 0 & 1)', 'Data Flow Diagram symbols, Context Diagram, and major system processes');

  drawSectionTitle(doc, '1. Standard DFD Symbol Legend', 2, 16);
  drawTable(
    doc,
    ['Symbol', 'Meaning', 'Example in JobShield'],
    [
      ['Rectangle (Box)', 'External Entity - source or sink of data outside the system.', 'Job Seeker (User), Administrator'],
      ['Circle / Rounded Box', 'Process - transforms input data into output data.', '0.0 JobShield, 2.0 Validation, 3.0 Detection'],
      ['Open-Ended Bar (D1-D4)', 'Data Store - persistent relational table group.', 'D1 users/admins, D2 jobs/results, D3 rules'],
      ['Directed Arrow', 'Data Flow - movement of named data between components.', 'Job Details, Risk Report, Rule Updates'],
    ],
    [120, 215, 172.28],
    7.5,
    3.5,
    18,
    10,
  );

  // DFD Level 0 Box
  const d0Y = doc.y;
  const d0H = 186;
  withFixedMargins(doc, () => {
    doc.save();
    doc.roundedRect(MARGIN, d0Y, CONTENT_W, d0H, 8).fillAndStroke(COLORS.canvasSoft, COLORS.slate200);
    doc.fillColor(COLORS.blueDark).font('Helvetica-Bold').fontSize(9.4).text('DFD Level 0 - Context Diagram', MARGIN + 12, d0Y + 10, { lineBreak: false });
    doc.restore();
  });

  const cy = d0Y + 102;
  const cx = MARGIN + CONTENT_W / 2;
  drawBox(doc, MARGIN + 16, cy - 28, 108, 56, 'Job Seeker', '(External Entity)\nUser / Candidate', COLORS.blueSoft, COLORS.blue, COLORS.blueDark);
  drawBox(doc, PAGE_W - MARGIN - 124, cy - 28, 108, 56, 'Administrator', '(External Entity)\nModerator', COLORS.purpleSoft, COLORS.purple, COLORS.purpleDark);

  withFixedMargins(doc, () => {
    doc.save();
    doc.circle(cx, cy, 48).fillAndStroke(COLORS.white, COLORS.purpleDark);
    doc.lineWidth(1.3).circle(cx, cy, 44).strokeColor(COLORS.blue).stroke();
    doc.fillColor(COLORS.purpleDark).font('Helvetica-Bold').fontSize(7.8).text('0.0', cx - 35, cy - 21, { width: 70, align: 'center' });
    doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(8.5).text('JobShield\nVerification\nSystem', cx - 38, cy - 10, { width: 76, align: 'center', lineGap: 1.5 });
    doc.restore();
  });

  drawArrow(doc, MARGIN + 124, cy - 12, cx - 48, cy - 12, COLORS.blueDark, 'Job Details / Login', 0, -10, 86);
  drawArrow(doc, cx - 48, cy + 12, MARGIN + 124, cy + 12, COLORS.green, 'Risk Score & Warnings', 0, 5, 86);
  drawArrow(doc, PAGE_W - MARGIN - 124, cy - 12, cx + 48, cy - 12, COLORS.purpleDark, 'Rule Updates / Mod.', 0, -10, 86);
  drawArrow(doc, cx + 48, cy + 12, PAGE_W - MARGIN - 124, cy + 12, COLORS.cyan, 'Logs, Stats & Flags', 0, 5, 86);

  // DFD Level 1 Box
  const d1Y = d0Y + d0H + 16;
  const d1H = 290;
  withFixedMargins(doc, () => {
    doc.save();
    doc.roundedRect(MARGIN, d1Y, CONTENT_W, d1H, 8).fillAndStroke(COLORS.canvasSoft, COLORS.slate200);
    doc.fillColor(COLORS.blueDark).font('Helvetica-Bold').fontSize(9.4).text('DFD Level 1 - Core Sub-Processes & Data Stores', MARGIN + 12, d1Y + 10, { lineBreak: false });
    doc.restore();
  });

  drawBox(doc, MARGIN + 14, d1Y + 54, 78, 50, 'Job Seeker', 'Inputs / Views', COLORS.blueSoft, COLORS.blue, COLORS.blueDark);
  drawBox(doc, MARGIN + 14, d1Y + 196, 78, 50, 'Admin', 'Rules & Mod.', COLORS.purpleSoft, COLORS.purple, COLORS.purpleDark);

  const px = MARGIN + 132;
  const pw = 166;
  const ph = 38;
  drawBox(doc, px, d1Y + 34, pw, ph, '1.0 Auth & Profile', 'Verify token / session & RBAC', COLORS.white, COLORS.blue);
  drawBox(doc, px, d1Y + 86, pw, ph, '2.0 Input & Validation', 'Trim, email/URL check, hash dup.', COLORS.white, COLORS.blue);
  drawBox(doc, px, d1Y + 138, pw, ph, '3.0 Rule-Based Detection', 'Apply 10 weighted rules (0-100)', COLORS.purpleSoft, COLORS.purpleDark, COLORS.purpleDark);
  drawBox(doc, px, d1Y + 190, pw, ph, '4.0 Results, Save & Apply', 'Reports, bookmarks, warn modal', COLORS.white, COLORS.green, COLORS.green);
  drawBox(doc, px, d1Y + 238, pw, ph, '5.0 Admin Management', 'Users, jobs, rules & audit logs', COLORS.white, COLORS.purple, COLORS.purpleDark);

  const dx = MARGIN + 354;
  const dw = 138;
  drawDataStore(doc, dx, d1Y + 38, dw, 30, 'D1', 'users & admins');
  drawDataStore(doc, dx, d1Y + 98, dw, 30, 'D2', 'job_ads & results');
  drawDataStore(doc, dx, d1Y + 152, dw, 30, 'D3', 'detection_rules');
  drawDataStore(doc, dx, d1Y + 212, dw, 30, 'D4', 'saved, apps & logs');

  drawArrow(doc, MARGIN + 92, d1Y + 70, px, d1Y + 53, COLORS.blueDark);
  drawArrow(doc, MARGIN + 92, d1Y + 84, px, d1Y + 105, COLORS.blueDark);
  drawArrow(doc, px, d1Y + 209, MARGIN + 92, d1Y + 96, COLORS.green);
  drawArrow(doc, MARGIN + 92, d1Y + 221, px, d1Y + 257, COLORS.purpleDark);
  drawArrow(doc, px + pw / 2, d1Y + 124, px + pw / 2, d1Y + 138, COLORS.blueDark);
  drawArrow(doc, px + pw / 2, d1Y + 176, px + pw / 2, d1Y + 190, COLORS.purpleDark);

  drawArrow(doc, px + pw, d1Y + 53, dx, d1Y + 53, COLORS.blueDark);
  drawArrow(doc, px + pw, d1Y + 105, dx, d1Y + 110, COLORS.blueDark);
  drawArrow(doc, dx, d1Y + 167, px + pw, d1Y + 157, COLORS.purpleDark);
  drawArrow(doc, px + pw, d1Y + 150, dx, d1Y + 120, COLORS.purpleDark);
  drawArrow(doc, px + pw, d1Y + 209, dx, d1Y + 222, COLORS.green);
  drawArrow(doc, px + pw, d1Y + 256, dx, d1Y + 234, COLORS.purpleDark);
  drawArrow(doc, px + pw, d1Y + 250, dx, d1Y + 174, COLORS.purpleDark);

  doc.y = d1Y + d1H + 14;
  drawBullets(
    doc,
    [
      "Level 0 gives the bird's-eye view: one single process (0.0) exchanging data with Job Seeker and Administrator.",
      'Level 1 breaks 0.0 into 5 functional modules (1.0 to 5.0) connected to 4 grouped relational data stores (D1 to D4).',
      'Every data flow carries named business data and enforces authentication before touching D1-D4.',
    ],
    7.9,
    3.0,
  );
  console.log(`Page 2 content ended at y=${doc.y.toFixed(1)} (limit ~798)`);

  // ================= PAGE 3: DFD LEVEL 2 & QUICK VIVA Q&A =================
  doc.addPage();
  drawHeaderBand(doc, 'DFD Level 2 & Quick Viva Notes', 'Detailed decomposition of 3.0 Rule-Based Detection Engine and exam-ready summary');

  const d2Y = doc.y + 4;
  const d2H = 248;
  withFixedMargins(doc, () => {
    doc.save();
    doc.roundedRect(MARGIN, d2Y, CONTENT_W, d2H, 8).fillAndStroke(COLORS.canvasSoft, COLORS.slate200);
    doc.fillColor(COLORS.blueDark).font('Helvetica-Bold').fontSize(9.4).text('DFD Level 2 - Inside Process 3.0 (Rule-Based Detection Engine)', MARGIN + 12, d2Y + 10, { lineBreak: false });
    doc.restore();
  });

  drawBox(doc, MARGIN + 14, d2Y + 56, 118, 58, '3.1 Text & Field\nNormalization', 'Trim spaces, case fold,\nword count, SHA-256 hash', COLORS.blueSoft, COLORS.blue, COLORS.blueDark);
  drawDataStore(doc, MARGIN + 14, d2Y + 162, 118, 30, 'D3', 'Active Rules');

  const mx = MARGIN + 168;
  const mw = 154;
  drawBox(doc, mx, d2Y + 34, mw, 48, '3.2 Email & URL Checks', 'Free/disposable domain,\nshorteners, HTTPS, mismatch', COLORS.white, COLORS.purple, COLORS.purpleDark);
  drawBox(doc, mx, d2Y + 96, mw, 48, '3.3 Keyword & Fee Checks', 'Registration fee, advance\npayment, urgency phrases', COLORS.white, COLORS.purpleDark, COLORS.purpleDark);
  drawBox(doc, mx, d2Y + 158, mw, 48, '3.4 Salary & Content Checks', 'High pay outlier, no-exp+pay,\nvague company / <30 words', COLORS.white, COLORS.purple, COLORS.purpleDark);

  const rx = MARGIN + 358;
  const rw = 134;
  drawBox(doc, rx, d2Y + 48, rw, 58, '3.5 Weighted Score\nAggregator', 'Sum triggered weights\nCap at 100 (0-20/21-50/51-100)', COLORS.purpleSoft, COLORS.purpleDark, COLORS.purpleDark);
  drawBox(doc, rx, d2Y + 148, rw, 50, '3.6 Report Builder', 'Warnings + positives +\nsafety tips + disclaimer', COLORS.greenSoft, COLORS.green, COLORS.green);

  drawArrow(doc, MARGIN + 132, d2Y + 74, mx, d2Y + 58, COLORS.blueDark);
  drawArrow(doc, MARGIN + 132, d2Y + 86, mx, d2Y + 120, COLORS.blueDark);
  drawArrow(doc, MARGIN + 132, d2Y + 98, mx, d2Y + 182, COLORS.blueDark);
  drawArrow(doc, MARGIN + 132, d2Y + 177, mx, d2Y + 190, COLORS.purpleDark, 'rules', 0, 7, 36);

  drawArrow(doc, mx + mw, d2Y + 58, rx, d2Y + 70, COLORS.purpleDark);
  drawArrow(doc, mx + mw, d2Y + 120, rx, d2Y + 78, COLORS.purpleDark);
  drawArrow(doc, mx + mw, d2Y + 182, rx, d2Y + 88, COLORS.purpleDark);
  drawArrow(doc, rx + rw / 2, d2Y + 106, rx + rw / 2, d2Y + 148, COLORS.green, 'Risk Score', 30, -4, 52);

  withFixedMargins(doc, () => {
    doc.save();
    doc.font('Helvetica').fontSize(6.8).fillColor(COLORS.slate500).text(
      'Final report written to D2 (detection_results) and logged inside D4 (activity_logs).',
      MARGIN + 14,
      d2Y + d2H - 20,
      { width: CONTENT_W - 28, align: 'center', lineBreak: false },
    );
    doc.restore();
  });

  doc.y = d2Y + d2H + 16;
  drawSectionTitle(doc, 'Risk Scoring Bands (Quick Reference)', 2, 16);
  drawTable(
    doc,
    ['Score Range', 'Risk Level', 'Displayed Message', 'Recommended Action'],
    [
      ['0 - 20', 'Low Risk', 'No major warning signs detected.', 'Still verify employer independently before sharing IDs.'],
      ['21 - 50', 'Medium Risk', 'Further verification recommended.', 'Check corporate domain, website & interview process.'],
      ['51 - 100', 'High Risk', 'Multiple suspicious indicators detected.', 'Strong caution; never pay upfront fees or send crypto/UPI.'],
    ],
    [66, 72, 178, 191.28],
    7.5,
    3.5,
    18,
    10,
  );

  drawSectionTitle(doc, 'Short Viva / Exam Q&A', 4, 17);
  drawBullets(
    doc,
    [
      'Q: Why does JobShield avoid Machine Learning?  A: Rule-based checks are 100% explainable, deterministic, fast, and require no training datasets or AI APIs - every point cites the exact triggered rule.',
      'Q: How are duplicate job submissions detected?  A: A SHA-256 hash of normalized (company + title + recruiter_email + location) is queried against job_advertisements.normalized_hash.',
      'Q: What is the difference between DFD Level 0, 1, and 2?  A: Level 0 shows system boundaries; Level 1 expands major modules and data stores; Level 2 zooms into the detection engine (Process 3.0).',
      'Q: Why is saved_jobs a separate table?  A: It models a Many-to-Many relationship between users and job_advertisements with UNIQUE(user_id, job_id) to prevent duplicate bookmarks.',
      'Q: Does a Low Risk score prove a job is genuine?  A: No. Risk scores indicate warning signs found by predefined rules, never proof of authenticity or fraud.',
    ],
    8.0,
    4.0,
  );

  // Disclaimer Box
  const discY = doc.y + 10;
  const discH = 52;
  withFixedMargins(doc, () => {
    doc.save();
    doc.roundedRect(MARGIN, discY, CONTENT_W, discH, 6).fill(COLORS.purpleSoft);
    doc.rect(MARGIN, discY, 3.5, discH).fill(COLORS.purpleDark);
    doc.fillColor(COLORS.purpleDark).font('Helvetica-Bold').fontSize(8.1).text('Important Disclaimer & Stack Note', MARGIN + 12, discY + 8, { lineBreak: false });
    doc.fillColor(COLORS.slate700).font('Helvetica').fontSize(7.4).text(
      'Risk scores are indicators of warning signs only and NOT proof that a job posting is fraudulent or genuine. Live web application runs Node.js + Express + React + Cloud SQL PostgreSQL (TrustHire); academic target specification uses Python/Flask + MySQL 8.x + Bootstrap 5 + Chart.js.',
      MARGIN + 12,
      discY + 21,
      { width: CONTENT_W - 22, lineGap: 2.0 },
    );
    doc.restore();
  });
  doc.y = discY + discH;

  console.log(`Page 3 content ended at y=${doc.y.toFixed(1)} (limit ~798)`);

  // Add footers
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    drawFooter(doc, i + 1, range.count);
  }

  doc.end();
  await new Promise<void>((resolve, reject) => {
    stream.on('finish', resolve);
    stream.on('error', reject);
  });

  const stat = fs.statSync(OUTPUT_PATH);
  console.log(`Generated ${OUTPUT_PATH} (${range.count} pages, ${stat.size} bytes)`);
}

generate().catch((err) => {
  console.error(err);
  process.exit(1);
});
