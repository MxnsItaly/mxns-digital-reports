const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const repoDir = 'C:/Users/alber/Desktop/Antigravity/AD/Report';
const defPath = path.join(repoDir, 'report_digitale_settembre2026_personalizzato_DEF.html');
const outHtmlPath = path.join(repoDir, 'report_digitale_2026_11_novembre.html');
const outPdfPath = path.join(repoDir, 'mxns_DigitalReport_Novembre26.pdf');
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const defHtml = fs.readFileSync(defPath, 'utf8');

// 1. Extract <head>...</head> and update title
const headMatch = defHtml.match(/^[\s\S]*?<\/head>/);
if (!headMatch) throw new Error('Could not find </head> in DEF HTML');
const headHtml = headMatch[0]
  .replace(
    '<title>Mérieux NutriSciences - Report Digitale Settembre 2026</title>',
    '<title>Mérieux NutriSciences - Report Digitale Novembre 2026</title>'
  )
  .replace(
    '--color-primary: #0b3353;',
    '--color-primary: #0b3353;\n      --mxns-navy: #0b3353;\n      --mxns-blue: #009fe3;'
  );

// 2. Extract Base64 header logo
const logoMatch = defHtml.match(/<img src="(data:image\/png;base64,[^"]+)" class="header-logo"/);
if (!logoMatch) throw new Error('Could not extract header-logo data URI');
const logoDataUri = logoMatch[1];

// 3. Extract Cover SVG and transform "PERIODO: SETTEMBRE 2026" -> "PERIODO: NOVEMBRE 2026"
const coverSvgMatch = defHtml.match(/<svg[\s\S]*?<\/svg>/);
if (!coverSvgMatch) throw new Error('Could not extract cover SVG');
const septCoverSvg = coverSvgMatch[0];

function buildNovemberCoverSvg(svg) {
  const glyphRegex = /<g fill="#545454" fill-opacity="1"><g transform="translate\(([0-9.]+),\s*778\.249388\)"><g><path d="([^"]+)"><\/path><\/g><\/g><\/g>/g;
  const matches = [...svg.matchAll(glyphRegex)];
  if (matches.length !== 21) {
    throw new Error(`Expected 21 glyphs at y=778.249388, found ${matches.length}`);
  }
  const startIdx = matches[0].index;
  const endIdx = matches[matches.length - 1].index + matches[matches.length - 1][0].length;
  const startX = parseFloat(matches[0][1]);
  const textElem = `<text x="${startX.toFixed(2)}" y="778.25" fill="#545454" font-family="'Open Sans', 'Segoe UI', Arial, sans-serif" font-size="14.5" font-weight="700" letter-spacing="1.8">PERIODO: NOVEMBRE 2026</text>`;
  return svg.slice(0, startIdx) + textElem + svg.slice(endIdx);
}

const novCoverSvg = buildNovemberCoverSvg(septCoverSvg);

// 4. SVG Donut Chart helper
function generatePieSvg(slices, size = 100, innerRatio = 0.54) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 6;
  const ir = r * innerRatio;
  let total = slices.reduce((s, x) => s + x.value, 0);
  if (total === 0) total = 1;
  let startAngle = -Math.PI / 2;
  let paths = '';

  slices.forEach(slice => {
    if (slice.value <= 0) return;
    const angle = (slice.value / total) * Math.PI * 2;
    const endAngle = startAngle + angle;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const ix1 = cx + ir * Math.cos(startAngle);
    const iy1 = cy + ir * Math.sin(startAngle);
    const ix2 = cx + ir * Math.cos(endAngle);
    const iy2 = cy + ir * Math.sin(endAngle);
    const largeArc = angle > Math.PI ? 1 : 0;

    if (angle >= Math.PI * 2 - 0.001) {
      paths += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${slice.color}" /><circle cx="${cx}" cy="${cy}" r="${ir}" fill="#ffffff" />`;
    } else {
      const d = [
        `M ${x1} ${y1}`,
        `A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`,
        `L ${ix2} ${iy2}`,
        `A ${ir} ${ir} 0 ${largeArc} 0 ${ix1} ${iy1}`,
        'Z'
      ].join(' ');
      paths += `<path d="${d}" fill="${slice.color}" stroke="#ffffff" stroke-width="2"></path>`;
    }
    startAngle = endAngle;
  });

  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${paths}</svg>`;
}

// 5. SVG 5-Month Bar Chart for Slide 5 (Expert Partners Web: Lug - Nov 2026)
function generateFiveMonthBarSvg(items) {
  const maxVal = Math.max(...items.map(i => i.val), 1);
  const maxH = 50;
  const baseY = 60;
  const xs = [20, 85, 150, 215, 280];
  const bars = items.map((it, idx) => {
    const h = (it.val / maxVal) * maxH;
    const y = baseY - h;
    const x = xs[idx];
    return `
          <rect x="${x}" y="${y}" width="40" height="${h}" rx="4" fill="${it.color}"></rect>
          <text x="${x + 20}" y="${y - 4}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#0b3353">${it.val}</text>
          <text x="${x + 20}" y="76" text-anchor="middle" font-size="11" font-weight="700" fill="#556980">${it.label}</text>`;
  }).join('');
  return `<svg width="340" height="82" viewBox="0 0 340 82">${bars}\n    </svg>`;
}

// Prepare LinkedIn November 2026 Charts (from fae04bf2.xls)
const donutSeniority = generatePieSvg([
  { value: 20906, color: '#0b3353' },
  { value: 12064, color: '#88bf3a' },
  { value: 3371, color: '#f5a623' }
], 100);

const donutSettori = generatePieSvg([
  { value: 5206, color: '#0b3353' },
  { value: 4191, color: '#88bf3a' },
  { value: 2460, color: '#f5a623' },
  { value: 2384, color: '#009fe3' }
], 100);

const donutFunzioni = generatePieSvg([
  { value: 8601, color: '#0b3353' },
  { value: 4190, color: '#88bf3a' },
  { value: 4074, color: '#f5a623' },
  { value: 3168, color: '#009fe3' }
], 100);

const donutCitta = generatePieSvg([
  { value: 4375, color: '#0b3353' },
  { value: 3381, color: '#88bf3a' },
  { value: 3287, color: '#f5a623' },
  { value: 2277, color: '#009fe3' }
], 100);

// Matomo Nov 2026 Sources & Devices Charts (Segmento Italy /it/ id=22 depurato)
const donutSources = generatePieSvg([
  { value: 8238, color: '#0b3353' },
  { value: 5301, color: '#009fe3' },
  { value: 4079, color: '#88bf3a' },
  { value: 341, color: '#f5a623' },
  { value: 169, color: '#7ab5db' }
], 110);

const donutDevices = generatePieSvg([
  { value: 9175, color: '#0b3353' },
  { value: 8634, color: '#88bf3a' },
  { value: 284, color: '#009fe3' }
], 110);

// Expert Partners Web 5-Month Bar Chart (Lug - Nov 2026, idSite=8)
const epBarSvg = generateFiveMonthBarSvg([
  { label: 'Lug', val: 486, color: '#7ab5db' },
  { label: 'Ago', val: 411, color: '#7ab5db' },
  { label: 'Set', val: 742, color: '#7ab5db' },
  { label: 'Ott', val: 466, color: '#009fe3' },
  { label: 'Nov', val: 560, color: '#0b3353' }
]);

// 6. Extract Tail Scripts (Admin Lock Pill + Modal + Studio Script) from DEF HTML
const tailStart = defHtml.indexOf('<!-- Admin Floating Lock Pill -->');
let tailHtml = '';
if (tailStart !== -1) {
  tailHtml = defHtml.slice(tailStart).replace(
    "a.download = 'report_digitale_settembre2026_personalizzato_DEF.html';",
    "a.download = 'report_digitale_2026_11_novembre.html';"
  );
} else {
  const scriptIdx = defHtml.lastIndexOf('<script>');
  const adminPillElements = `
  <!-- Admin Floating Lock Pill -->
  <div id="admin-lock-pill" onclick="handleLockPillClick()">
    <span id="admin-lock-icon">🔒</span>
    <span id="admin-lock-label">Sola Lettura (Admin Lock)</span>
  </div>

  <!-- Admin PIN Modal -->
  <div id="admin-modal-overlay" onclick="closeAdminModal(event)">
    <div class="admin-modal-card" onclick="event.stopPropagation()">
      <div class="admin-modal-title">
        <span>🔐 Sblocco Modifica Report</span>
      </div>
      <p class="admin-modal-sub">Inserisci il PIN amministratore per abilitare la modifica del testo e la personalizzazione dei blocchi.</p>
      <input type="password" id="adminPinInput" class="admin-modal-input" placeholder="PIN Amministratore" onkeydown="if(event.key==='Enter') verifyAdminPin()">
      <div id="adminPinError" style="color:#ef4444; font-size:0.75rem; margin-top:-10px; margin-bottom:12px; display:none; font-weight:600;">PIN non corretto. Riprova.</div>
      <div class="admin-modal-actions">
        <button class="admin-modal-btn btn-cancel" onclick="closeAdminModalDirect()">Annulla</button>
        <button class="admin-modal-btn btn-unlock" onclick="verifyAdminPin()">Sblocca</button>
      </div>
    </div>
  </div>
`;
  tailHtml = adminPillElements + defHtml.slice(scriptIdx).replace(
    "a.download = 'report_digitale_settembre2026_personalizzato_DEF.html';",
    "a.download = 'report_digitale_2026_11_novembre.html';"
  );
}

// Helpers for header/footer
function headerBand(title, subtitle, badge) {
  return `      <div class="header-band drag-block" draggable="false">
        <div class="header-left">
          <img src="${logoDataUri}" class="header-logo" alt="Logo">
          <div class="header-title-box">
            <h1 contenteditable="false" spellcheck="false">${title}</h1>
            <p contenteditable="false" spellcheck="false">${subtitle}</p>
          </div>
        </div>
        <div class="header-badge" contenteditable="false" spellcheck="false">${badge}</div>
      </div>`;
}

function footerBand(pageNum) {
  return `      <div class="footer-band drag-block" draggable="false">
        <span contenteditable="false" spellcheck="false">Mérieux NutriSciences Italia</span>
        <span contenteditable="false" spellcheck="false">Pagina ${pageNum} di 14</span>
      </div>`;
}

const studioControlsHtml = `
  <div id="studio-topbar">
    <div class="st-brand">✨ MXNS REPORT STUDIO • NOVEMBRE 2026</div>
    <div class="st-actions">
      <button class="st-btn" id="sidebar-toggle-btn" onclick="toggleSidebar()">⚙️ Spaziature &amp; Layout</button>
      <button class="st-btn" onclick="window.print()">🖨️ Stampa / Salva PDF</button>
      <button class="st-btn st-btn-green" onclick="saveCompleteHtml()">💾 Salva HTML</button>
    </div>
  </div>

  <div id="studio-sidebar" class="collapsed">
    <div class="sb-header">
      <span>CONTROLLO SPAZIATURE &amp; TESTI</span>
      <button class="bt-btn" onclick="toggleSidebar()">✕</button>
    </div>
    <div class="sb-content">
      <div class="sb-field">
        <div class="sb-field-row"><span>Distanza tra Blocchi</span><span id="val-gap">36px</span></div>
        <input type="range" class="sb-range" min="10" max="48" value="36" oninput="updateGap(this.value)">
      </div>
      <div class="sb-field">
        <div class="sb-field-row"><span>Margine Verticale Pagina</span><span id="val-padding-v">40px</span></div>
        <input type="range" class="sb-range" min="14" max="50" value="40" oninput="updatePagePaddingV(this.value)">
      </div>
      <div class="sb-field">
        <div class="sb-field-row"><span>Padding Interno Card</span><span id="val-card-padding">26px</span></div>
        <input type="range" class="sb-range" min="8" max="34" value="26" oninput="updateCardPadding(this.value)">
      </div>
      <div class="sb-field">
        <div class="sb-field-row"><span>Dimensione Base Testo</span><span id="val-font-size">15px</span></div>
        <input type="range" class="sb-range" min="11" max="17" value="15" oninput="updateFontSize(this.value)">
      </div>
    </div>
  </div>
`;

// 7. Build all 14 slides
const bodyHtml = `<body>
${studioControlsHtml}
  <div class="report-container" id="report-root">

    <!-- ==================== SLIDE 1: OFFICIAL COVER ==================== -->
    <div class="page page-cover drag-block" id="slide-1" draggable="false">
      ${novCoverSvg}
    </div>

    <!-- ==================== SLIDE 2: SUMMARY (PANORAMICA CANALI) ==================== -->
    <div class="page" id="slide-2">
${headerBand('SUMMARY', 'Panoramica Canali Digital - Novembre 2026', 'REPORT MENSILE')}

      <div class="page-content" id="page-content-2">
        <div class="drag-block comm-box" style="background: #eef6fc; border-left: 4.5px solid var(--color-cyan); padding: 12px 18px; font-size: 12px; color: #1c3d5a;" draggable="false">
          Il mese di <strong>novembre 2026</strong> conferma una forte espansione di traffico e interazioni: su <strong>LinkedIn</strong> spiccano gli eventi live (Making Cosmetics, Ecomondo, FiEurope) e l'accelerazione di <strong>Expert Partners (+25.8% impression)</strong>; l'<strong>Email Marketing</strong> tocca <strong>99.209 email consegnate</strong> con <strong>2.553 clic unici (+216.75%)</strong>; sul <strong>Sito Web (/it/ depurato)</strong> le visite salgono a <strong>18.128 (+57.84%)</strong> con <strong>29.885 pagine viste (+32.97%)</strong>.
        </div>

        <!-- 3 KPI Highlights Row -->
        <div class="grid-3 drag-block" draggable="false">
          <div class="card card-hero" style="text-align:center; padding:12px;">
            <div style="font-size:10px; font-weight:800; color:#556980; text-transform:uppercase;">LINKEDIN IMPRESSION (CORP)</div>
            <div style="font-size:26px; font-weight:900; color:var(--color-primary); margin:2px 0;">65.848</div>
            <span class="trend-pill trend-neutral">-25.05% vs Ott (EP +25.8%)</span>
          </div>
          <div class="card card-green" style="text-align:center; padding:12px;">
            <div style="font-size:10px; font-weight:800; color:#556980; text-transform:uppercase;">EMAIL APERTURE UNICHE</div>
            <div style="font-size:26px; font-weight:900; color:var(--color-primary); margin:2px 0;">15.376</div>
            <span class="trend-pill trend-up">2.553 Clic Unici (+216.8%)</span>
          </div>
          <div class="card card-orange" style="text-align:center; padding:12px;">
            <div style="font-size:10px; font-weight:800; color:#556980; text-transform:uppercase;">SITO WEB VISITE (/IT/)</div>
            <div style="font-size:26px; font-weight:900; color:var(--color-primary); margin:2px 0;">18.128</div>
            <span class="trend-pill trend-up">+57.84% vs Ott depurato</span>
          </div>
        </div>

        <!-- 1. LinkedIn Card -->
        <div class="pill-card drag-block" draggable="false">
          <div class="pill-badge">Linkedin</div>
          <table class="data-table">
            <thead>
              <tr>
                <th>Metrica (Pagina Corporate)</th>
                <th class="num">Ottobre</th>
                <th class="num">Novembre</th>
                <th class="num">Variazione</th>
                <th style="text-align:center; width:45px;">Stato</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Nuovi follower (Corporate + 22 Expert Partners)</td>
                <td class="num">463</td>
                <td class="num"><b>434</b></td>
                <td class="num"><span class="trend-pill trend-neutral">-6.26%</span></td>
                <td style="text-align:center; color:#2e7d32; font-weight:800;">✓</td>
              </tr>
              <tr>
                <td>Post totali pubblicati</td>
                <td class="num">26</td>
                <td class="num"><b>25</b></td>
                <td class="num"><span class="trend-pill trend-neutral">-3.85%</span></td>
                <td style="text-align:center; color:#2e7d32; font-weight:800;">✓</td>
              </tr>
              <tr class="highlight-row">
                <td>Impression totali (Corporate)</td>
                <td class="num">87.856</td>
                <td class="num"><b>65.848</b></td>
                <td class="num"><span class="trend-pill trend-neutral">-25.05%</span></td>
                <td style="text-align:center; color:#f5a623; font-weight:800;">•</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- 2. Mail Card -->
        <div class="pill-card drag-block" draggable="false">
          <div class="pill-badge cyan">Mail</div>
          <table class="data-table">
            <thead>
              <tr>
                <th>Metrica (SendGrid)</th>
                <th class="num">Ottobre</th>
                <th class="num">Novembre</th>
                <th class="num">Variazione</th>
                <th style="text-align:center; width:45px;">Stato</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Campagne inviate</td>
                <td class="num">12</td>
                <td class="num"><b>11</b></td>
                <td class="num"><span class="trend-pill trend-neutral">-8.33%</span></td>
                <td style="text-align:center; color:#2e7d32; font-weight:800;">✓</td>
              </tr>
              <tr>
                <td>Email consegnate</td>
                <td class="num">96.942</td>
                <td class="num"><b>99.209</b></td>
                <td class="num"><span class="trend-pill trend-up">+2.34%</span></td>
                <td style="text-align:center; color:#2e7d32; font-weight:800;">✓</td>
              </tr>
              <tr class="highlight-row">
                <td>Aperture uniche (Open Rate 15.50%)</td>
                <td class="num">15.844</td>
                <td class="num"><b>15.376</b></td>
                <td class="num"><span class="trend-pill trend-neutral">-2.95%</span></td>
                <td style="text-align:center; color:#2e7d32; font-weight:800;">✓</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- 3. Website Card -->
        <div class="pill-card drag-block" draggable="false">
          <div class="pill-badge green">Website</div>
          <table class="data-table">
            <thead>
              <tr>
                <th>Metrica (Matomo Segmento /it/ Depurato)</th>
                <th class="num">Ottobre</th>
                <th class="num">Novembre</th>
                <th class="num">Variazione</th>
                <th style="text-align:center; width:45px;">Stato</th>
              </tr>
            </thead>
            <tbody>
              <tr class="highlight-row">
                <td>Visite</td>
                <td class="num">11.485</td>
                <td class="num"><b>18.128</b></td>
                <td class="num"><span class="trend-pill trend-up">+57.84%</span></td>
                <td style="text-align:center; color:#2e7d32; font-weight:800;">✓</td>
              </tr>
              <tr>
                <td>Azioni per visita</td>
                <td class="num">3.6</td>
                <td class="num"><b>2.6</b></td>
                <td class="num"><span class="trend-pill trend-neutral">-27.78%</span></td>
                <td style="text-align:center; color:#2e7d32; font-weight:800;">✓</td>
              </tr>
              <tr>
                <td>Bounce rate</td>
                <td class="num">37.0%</td>
                <td class="num"><b>56.0%</b></td>
                <td class="num"><span class="trend-pill trend-neutral">+19.0 pt</span></td>
                <td style="text-align:center; color:#f5a623; font-weight:800;">•</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

${footerBand(2)}
    </div>

    <!-- ==================== SLIDE 3: SUMMARY BUSINESS UNITS ==================== -->
    <div class="page" id="slide-3">
${headerBand('SUMMARY BUSINESS UNITS', 'Pagine Più Visitate per Settore (Dati Matomo Analytics - Novembre 2026)', 'BU WEBSITE METRICS')}

      <div class="page-content" id="page-content-3">
        <!-- BU Visual Share Progress Bars -->
        <div class="card card-navy drag-block" style="padding: 12px 16px;" draggable="false">
          <div style="font-size:11.5px; font-weight:800; color:var(--color-primary); margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
            <span>Distribuzione Visualizzazioni Totali per Business Unit</span>
            <span style="color:var(--color-cyan); font-weight:700; font-size:11px;">Totale Top Pagine BU: 2.094</span>
          </div>
          <div style="display:flex; flex-direction:column; gap:5.5px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <div style="width:175px; font-size:11px; font-weight:700; color:var(--color-primary);">Food Safety &amp; Quality</div>
              <div style="flex:1; background:#eef3f8; height:10px; border-radius:5px; overflow:hidden;">
                <div style="width:47.4%; background:#0b3353; height:100%; border-radius:5px;"></div>
              </div>
              <div style="width:95px; text-align:right; font-size:11px; font-weight:800; color:var(--color-primary);">993 <span style="font-weight:600; font-size:10px; color:#556980;">(47.4%)</span></div>
            </div>

            <div style="display:flex; align-items:center; gap:8px;">
              <div style="width:175px; font-size:11px; font-weight:700; color:var(--color-primary);">Environmental Services</div>
              <div style="flex:1; background:#eef3f8; height:10px; border-radius:5px; overflow:hidden;">
                <div style="width:23.0%; background:#88bf3a; height:100%; border-radius:5px;"></div>
              </div>
              <div style="width:95px; text-align:right; font-size:11px; font-weight:800; color:var(--color-primary);">482 <span style="font-weight:600; font-size:10px; color:#556980;">(23.0%)</span></div>
            </div>

            <div style="display:flex; align-items:center; gap:8px;">
              <div style="width:175px; font-size:11px; font-weight:700; color:var(--color-primary);">Pharma &amp; Cosmetics</div>
              <div style="flex:1; background:#eef3f8; height:10px; border-radius:5px; overflow:hidden;">
                <div style="width:19.1%; background:#009fe3; height:100%; border-radius:5px;"></div>
              </div>
              <div style="width:95px; text-align:right; font-size:11px; font-weight:800; color:var(--color-primary);">399 <span style="font-weight:600; font-size:10px; color:#556980;">(19.1%)</span></div>
            </div>

            <div style="display:flex; align-items:center; gap:8px;">
              <div style="width:175px; font-size:11px; font-weight:700; color:var(--color-primary);">Packaging Hub</div>
              <div style="flex:1; background:#eef3f8; height:10px; border-radius:5px; overflow:hidden;">
                <div style="width:5.7%; background:#f5a623; height:100%; border-radius:5px;"></div>
              </div>
              <div style="width:95px; text-align:right; font-size:11px; font-weight:800; color:var(--color-primary);">119 <span style="font-weight:600; font-size:10px; color:#556980;">(5.7%)</span></div>
            </div>

            <div style="display:flex; align-items:center; gap:8px;">
              <div style="width:175px; font-size:11px; font-weight:700; color:var(--color-primary);">Food Supplements</div>
              <div style="flex:1; background:#eef3f8; height:10px; border-radius:5px; overflow:hidden;">
                <div style="width:4.8%; background:#546e7a; height:100%; border-radius:5px;"></div>
              </div>
              <div style="width:95px; text-align:right; font-size:11px; font-weight:800; color:var(--color-primary);">101 <span style="font-weight:600; font-size:10px; color:#556980;">(4.8%)</span></div>
            </div>
          </div>
        </div>

        <!-- Top 2 BU: Food & Pharma -->
        <div class="grid-2 drag-block" draggable="false">
          <!-- FOOD -->
          <div class="pill-card" style="padding: 11px 14px;">
            <div class="pill-badge" style="font-size:10.5px; padding:2px 9px; left:12px;">FOOD</div>
            <div class="tree-header" style="margin-top:2px;">
              <span>Pagine Più Visitate</span>
              <span>Visualizzazioni</span>
            </div>
            <div class="tree-row"><span>Focolaio Salmonella pomodorini</span><strong class="tree-val">448</strong></div>
            <div class="tree-row"><span>Food Safety &amp; Quality (Hub)</span><strong class="tree-val">241</strong></div>
            <div class="tree-row"><span>Servizi per aziende alimentari</span><strong class="tree-val">113</strong></div>
            <div class="tree-row"><span>Settori industria alimentare</span><strong class="tree-val">110</strong></div>
            <div class="tree-row"><span>MOSH &amp; MOAH negli alimenti</span><strong class="tree-val">81</strong></div>
          </div>

          <!-- PHARMA & COSMETICS -->
          <div class="pill-card" style="padding: 11px 14px;">
            <div class="pill-badge cyan" style="font-size:10.5px; padding:2px 9px; left:12px;">PHARMA &amp; COSMETICS</div>
            <div class="tree-header" style="margin-top:2px;">
              <span>Pagine Più Visitate</span>
              <span>Visualizzazioni</span>
            </div>
            <div class="tree-row"><span>Pharma &amp; Healthcare (Hub)</span><strong class="tree-val">201</strong></div>
            <div class="tree-row"><span>Servizi Farmaceutici &amp; GMP</span><strong class="tree-val">85</strong></div>
            <div class="tree-row"><span>Cosmetici &amp; Personal Care</span><strong class="tree-val">60</strong></div>
            <div class="tree-row"><span>Skin Care Viso &amp; Corpo</span><strong class="tree-val">53</strong></div>
            <div class="tree-row"><span>Webinar E&amp;L ICH Q3E / USP 665</span><strong class="tree-val">31</strong></div>
          </div>
        </div>

        <!-- Bottom 3 BU: Environmental, Packaging, Food Supplements -->
        <div class="grid-3 drag-block" draggable="false">
          <!-- ENVIRONMENTAL -->
          <div class="pill-card" style="padding: 10px 12px;">
            <div class="pill-badge green" style="font-size:9.5px; padding:2px 8px; left:10px;">ENVIRONMENTAL</div>
            <div class="tree-header" style="font-size:10.5px; margin-top:2px;">
              <span>Pagine Web</span>
              <span>Vis.</span>
            </div>
            <div class="tree-row"><span>Acqua e Ambiente</span><strong class="tree-val">287</strong></div>
            <div class="tree-row"><span>Analisi dell'Acqua</span><strong class="tree-val">97</strong></div>
            <div class="tree-row"><span>Analisi PFAS</span><strong class="tree-val">37</strong></div>
            <div class="tree-row"><span>Analisi Terreno</span><strong class="tree-val">33</strong></div>
            <div class="tree-row"><span>Servizi Ambientali</span><strong class="tree-val">28</strong></div>
          </div>

          <!-- PACKAGING -->
          <div class="pill-card" style="padding: 10px 12px;">
            <div class="pill-badge orange" style="font-size:9.5px; padding:2px 8px; left:10px;">PACKAGING</div>
            <div class="tree-header" style="font-size:10.5px; margin-top:2px;">
              <span>Pagine Web</span>
              <span>Vis.</span>
            </div>
            <div class="tree-row"><span>Packaging Hub</span><strong class="tree-val">75</strong></div>
            <div class="tree-row"><span>Webinar PPWR Cosmetico</span><strong class="tree-val">99</strong></div>
            <div class="tree-row"><span>Food Contact (MOCA)</span><strong class="tree-val">48</strong></div>
            <div class="tree-row"><span>Servizi Packaging</span><strong class="tree-val">33</strong></div>
            <div class="tree-row"><span>Servizi PPWR</span><strong class="tree-val">23</strong></div>
          </div>

          <!-- FOOD SUPPLEMENTS -->
          <div class="pill-card" style="padding: 10px 12px;">
            <div class="pill-badge" style="background:#546e7a; font-size:9.5px; padding:2px 8px; left:10px;">FOOD SUPPL.</div>
            <div class="tree-header" style="font-size:10.5px; margin-top:2px;">
              <span>Pagine Web</span>
              <span>Vis.</span>
            </div>
            <div class="tree-row"><span>Food Supplements Hub</span><strong class="tree-val">58</strong></div>
            <div class="tree-row"><span>Studi Shelf Life (FSC)</span><strong class="tree-val">19</strong></div>
            <div class="tree-row"><span>Corso Integratori</span><strong class="tree-val">14</strong></div>
            <div class="tree-row"><span>Stabilità &amp; Shelf Life</span><strong class="tree-val">13</strong></div>
            <div class="tree-row"><span>Biodisponibilità in vitro</span><strong class="tree-val">8</strong></div>
          </div>
        </div>

        <!-- Summary BU Callout -->
        <div class="comm-box drag-block" draggable="false">
          <strong>Sintesi Esecutiva Traffico BU:</strong> <strong>Food Safety</strong> guida il presidio verticale con <strong>993 visualizzazioni</strong> (47.4%), sostenuto dalla coda lunga su <em>Salmonella pomodorini</em> (448) e <em>MOSH &amp; MOAH</em> (81). In evidenza <strong>Cosmetici &amp; Personal Care (113 vis. combinate)</strong> e <strong>Webinar PPWR Cosmetico (99)</strong> trainati da <em>Making Cosmetics / in-Vitality</em>, insieme ad <strong>Environmental (482)</strong> e <strong>Pharma (399)</strong>.
        </div>
      </div>

${footerBand(3)}
    </div>

    <!-- ==================== SLIDE 4: LINKEDIN CORPORATE & DEMOGRAPHICS ==================== -->
    <div class="page" id="slide-4">
${headerBand('LINKEDIN', 'Attività Editoriale, Eventi (Making Cosmetics, Ecomondo, FiEurope) &amp; Demografia Follower', 'LINKEDIN METRICS')}

      <div class="page-content" id="page-content-4">
        <!-- 3 Big KPI Stat Cards -->
        <div class="grid-3 drag-block" draggable="false">
          <div class="card card-hero" style="text-align:center; padding:10px 12px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Nuovi Follower</div>
            <div style="font-size:24px; font-weight:900; color:var(--color-primary); margin:1px 0;">434</div>
            <span class="trend-pill trend-neutral">-6.26% vs Ott</span>
          </div>
          <div class="card card-green" style="text-align:center; padding:10px 12px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Post Pubblicati</div>
            <div style="font-size:24px; font-weight:900; color:var(--color-primary); margin:1px 0;">25</div>
            <span class="trend-pill trend-neutral">-3.85% vs Ott</span>
          </div>
          <div class="card card-orange" style="text-align:center; padding:10px 12px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Impression Totali</div>
            <div style="font-size:24px; font-weight:900; color:var(--color-primary); margin:1px 0;">65.848</div>
            <span class="trend-pill trend-neutral">-25.05% vs Ott</span>
          </div>
        </div>

        <!-- RIGA 1: SEZIONE EDITORIALE -->
        <div class="card card-hero drag-block" style="padding: 11px 15px;" draggable="false">
          <div style="font-size:11.5px; font-weight:800; color:var(--color-primary); margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
            <span>TOP POST EDITORIALI, FIERE INTERNAZIONALI &amp; CAMPUS RESANA</span>
            <span style="font-size:10px; color:var(--color-cyan); font-weight:700;">Dati LinkedIn Ufficiali (10.363 Clic • 850 Reazioni)</span>
          </div>
          
          <div class="grid-2" style="gap:12px; align-items:stretch;">
            <table class="data-table" style="font-size:10px;">
              <thead>
                <tr>
                  <th style="width:20px;"></th>
                  <th>Data</th>
                  <th>Tipo</th>
                  <th>Topic &amp; Evento</th>
                  <th class="num">Views</th>
                </tr>
              </thead>
              <tbody>
                <tr class="highlight-row">
                  <td style="color:var(--color-cyan); font-weight:900;">[in]</td>
                  <td>26/11</td>
                  <td><span class="trend-pill trend-up">Fiera</span></td>
                  <td><b>Making Cosmetics | in-Vitality 2026 (2.834 clic)</b></td>
                  <td class="num"><b>7.255</b></td>
                </tr>
                <tr>
                  <td style="color:var(--color-cyan); font-weight:900;">[in]</td>
                  <td>04/11</td>
                  <td><span class="trend-pill trend-up">Fiera</span></td>
                  <td><b>Live da Ecomondo 2026 (2.915 clic • Eng 56.6%)</b></td>
                  <td class="num"><b>5.304</b></td>
                </tr>
                <tr>
                  <td style="color:var(--color-cyan); font-weight:900;">[in]</td>
                  <td>18/11</td>
                  <td><span class="trend-pill trend-up">Fiera</span></td>
                  <td><b>Live from FiEurope 2026 Frankfurt (995 clic)</b></td>
                  <td class="num"><b>3.451</b></td>
                </tr>
                <tr>
                  <td style="color:var(--color-cyan); font-weight:900;">[in]</td>
                  <td>09/11</td>
                  <td><span class="trend-pill trend-neutral">Lab</span></td>
                  <td><b>Nuovi accreditamenti PFAS e TFA (34 reaz.)</b></td>
                  <td class="num"><b>3.277</b></td>
                </tr>
                <tr>
                  <td style="color:var(--color-cyan); font-weight:900;">[in]</td>
                  <td>24/11</td>
                  <td><span class="trend-pill trend-up">Doc</span></td>
                  <td><b>Nuovo Campus Europeo Resana (702 clic • 37.9%)</b></td>
                  <td class="num"><b>1.995</b></td>
                </tr>
              </tbody>
            </table>

            <div style="background:#f4f8fc; border-left:4px solid var(--color-cyan); padding:10px 12px; border-radius:6px; font-size:11px; line-height:1.4; display:flex; flex-direction:column; justify-content:center;">
              <strong>Focus Strategico &amp; Performance Post:</strong>
              <div style="margin-top:3px; color:#2c4058;">
                Le attivazioni fieristiche dominano il mese: <strong>Making Cosmetics</strong> (7.255 views, 2.834 clic), <strong>Ecomondo</strong> (5.304 views, 56.6% engagement) e <strong>FiEurope Francoforte</strong> (3.451 views). Ottima trazione anche sugli approfondimenti tecnici (<em>N-nitrosammine</em> 3.102, <em>Stirene MOCA</em> 2.815) e sul documento dedicato al <strong>Campus Europeo di Resana</strong> (37.9% engagement).
              </div>
            </div>
          </div>
        </div>

        <!-- RIGA 2: SEZIONE DEMOGRAFICA A CHIASMO -->
        <div class="card card-navy drag-block" style="padding: 11px 15px;" draggable="false">
          <div style="font-size:11.5px; font-weight:800; color:var(--color-primary); margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
            <span>COMPOSIZIONE DEMOGRAFICA DELLA COMMUNITY (Seniority &amp; Settori)</span>
            <span style="font-size:10px; color:#556980; font-weight:700;">Profilo Utenti Connessi</span>
          </div>

          <div class="grid-2" style="gap:12px; align-items:center;">
            <div style="background:#f9fbfe; border-left:4px solid var(--color-primary); padding:10px 12px; border-radius:6px; font-size:11px; line-height:1.4;">
              <strong>Analisi Demografica della Community:</strong>
              <div style="margin-top:3px; color:#2c4058;">
                La community consolida oltre <strong>434 nuovi follower</strong> a novembre con un profilo altamente qualificato: oltre il <strong>42.5% ricopre ruoli Senior o Amministrativi</strong>. I settori trainanti confermano i core business (<strong>Farmaceutico 5.2K, Biotecnologie 4.2K, Istruzione/Ricerca 2.5K, Food 2.4K</strong>), con forte concentrazione su <strong>Milano, Torino, Padova e Treviso</strong>.
              </div>
            </div>

            <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 6px;">
              <!-- 1. Seniority -->
              <div style="background:#ffffff; border-radius:6px; padding:5px 7px; border:1px solid #d8e5f2; display:flex; align-items:center; gap:6px;">
                ${donutSeniority}
                <div style="font-size:9px; display:flex; flex-direction:column; gap:1.5px;">
                  <div style="font-weight:800; color:var(--color-primary); font-size:9px;">Seniority</div>
                  <div><b style="color:#0b3353;">57.5%</b> Base</div>
                  <div><b style="color:#88bf3a;">33.2%</b> Senior</div>
                  <div><b style="color:#f5a623;">9.3%</b> Admin</div>
                </div>
              </div>

              <!-- 2. Settori -->
              <div style="background:#ffffff; border-radius:6px; padding:5px 7px; border:1px solid #d8e5f2; display:flex; align-items:center; gap:6px;">
                ${donutSettori}
                <div style="font-size:8.5px; display:flex; flex-direction:column; gap:1px;">
                  <div style="font-weight:800; color:var(--color-primary); font-size:9px;">Settori</div>
                  <div><b style="color:#0b3353;">5.2K</b> Pharma</div>
                  <div><b style="color:#88bf3a;">4.2K</b> Biotech</div>
                  <div><b style="color:#f5a623;">2.5K</b> Lab/Univ</div>
                  <div><b style="color:#009fe3;">2.4K</b> Food</div>
                </div>
              </div>

              <!-- 3. Funzioni -->
              <div style="background:#ffffff; border-radius:6px; padding:5px 7px; border:1px solid #d8e5f2; display:flex; align-items:center; gap:6px;">
                ${donutFunzioni}
                <div style="font-size:8.5px; display:flex; flex-direction:column; gap:1px;">
                  <div style="font-weight:800; color:var(--color-primary); font-size:9px;">Funzioni</div>
                  <div><b style="color:#0b3353;">8.6K</b> Ricerca</div>
                  <div><b style="color:#88bf3a;">4.2K</b> Ops</div>
                  <div><b style="color:#f5a623;">4.1K</b> QA/QC</div>
                  <div><b style="color:#009fe3;">3.2K</b> Sales</div>
                </div>
              </div>

              <!-- 4. Citta -->
              <div style="background:#ffffff; border-radius:6px; padding:5px 7px; border:1px solid #d8e5f2; display:flex; align-items:center; gap:6px;">
                ${donutCitta}
                <div style="font-size:8.5px; display:flex; flex-direction:column; gap:1px;">
                  <div style="font-weight:800; color:var(--color-primary); font-size:9px;">Top Città</div>
                  <div><b style="color:#0b3353;">4.4K</b> Milano</div>
                  <div><b style="color:#88bf3a;">3.4K</b> Torino</div>
                  <div><b style="color:#f5a623;">3.3K</b> Padova</div>
                  <div><b style="color:#009fe3;">2.3K</b> Treviso</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="comm-box drag-block" draggable="false">
          <strong>Key Highlights:</strong> Dopo il picco straordinario di ottobre legato all'inaugurazione di Resana, novembre mantiene una solida base organica (<strong>65.848 impression</strong>, <strong>10.363 clic</strong>, <strong>850 reazioni</strong>) con tassi di interesse superiori al 30% su fiere e caroselli tecnici.
        </div>
      </div>

${footerBand(4)}
    </div>

    <!-- ==================== SLIDE 5: EXPERT PARTNERS ==================== -->
    <div class="page" id="slide-5">
${headerBand('EXPERT PARTNERS', 'Performance Piattaforma LinkedIn Showcase &amp; Sezione Web Dedicata (Novembre 2026)', 'LINKEDIN &amp; WEB')}

      <div class="page-content" id="page-content-5">
        <!-- 4 Stat Boxes -->
        <div class="grid-4 drag-block" draggable="false">
          <div class="card card-hero" style="text-align:center; padding:10px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Impression LinkedIn</div>
            <div style="font-size:23px; font-weight:900; color:var(--color-primary); margin-top:2px;">13.349</div>
            <span class="trend-pill trend-up">+25.8% vs Ott</span>
          </div>
          <div class="card card-green" style="text-align:center; padding:10px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Reazioni &amp; Clic</div>
            <div style="font-size:23px; font-weight:900; color:var(--color-primary); margin-top:2px;">184 / 417</div>
            <span class="trend-pill trend-up">+27.8% Reazioni MoM</span>
          </div>
          <div class="card card-navy" style="text-align:center; padding:10px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Nuovi Follower</div>
            <div style="font-size:23px; font-weight:900; color:var(--color-primary); margin-top:2px;">22</div>
            <span class="trend-pill trend-up">12 Post Pubblicati</span>
          </div>
          <div class="card card-orange" style="text-align:center; padding:10px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Web /it/expert-partners</div>
            <div style="font-size:23px; font-weight:900; color:var(--color-primary); margin-top:2px;">560</div>
            <span class="trend-pill trend-up">+20.2% Vis. vs Ott (466)</span>
          </div>
        </div>

        <!-- LinkedIn EP Top Posts -->
        <div class="card card-hero drag-block" style="padding:11px 15px;" draggable="false">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
            <span style="font-size:11.5px; font-weight:800; color:var(--color-primary);">TOP CONTENUTI LINKEDIN SHOWCASE EXPERT PARTNERS (NOVEMBRE 2026)</span>
            <span class="trend-pill trend-up">3 Diffusioni (+62.5% MoM)</span>
          </div>
          <table class="data-table" style="font-size:10px;">
            <thead>
              <tr>
                <th>Data</th>
                <th>Formato</th>
                <th>Topic / Contenuto Pubblicato</th>
                <th class="num">Impression</th>
                <th class="num">Clic</th>
                <th class="num">Engagement</th>
              </tr>
            </thead>
            <tbody>
              <tr class="highlight-row">
                <td>26/11</td>
                <td>Immagine</td>
                <td><b>EFSA: valutazione rischi tossine di Alternaria in alimenti e mangimi</b></td>
                <td class="num"><b>3.588</b></td>
                <td class="num"><b>107</b></td>
                <td class="num">4.43%</td>
              </tr>
              <tr>
                <td>10/11</td>
                <td>Articolo</td>
                <td><b>Difetti di prodotto nel settore alimentare (396 letture articolo)</b></td>
                <td class="num"><b>1.522</b></td>
                <td class="num">63</td>
                <td class="num">5.78%</td>
              </tr>
              <tr>
                <td>17/11</td>
                <td>Articolo</td>
                <td><b>Allergeni Alimentari: oltre 100 allerte Safety HUD (438 letture)</b></td>
                <td class="num"><b>1.453</b></td>
                <td class="num">45</td>
                <td class="num">4.96%</td>
              </tr>
              <tr>
                <td>03/11</td>
                <td>Articolo</td>
                <td><b>Grano geneticamente modificato con più Nicotianamina (FSANZ)</b></td>
                <td class="num"><b>1.322</b></td>
                <td class="num">37</td>
                <td class="num">4.77%</td>
              </tr>
              <tr>
                <td>18/11</td>
                <td>Immagine</td>
                <td><b>Gestione non conformità e verifiche on-site presso GDO, HoReCa e fornitori</b></td>
                <td class="num">805</td>
                <td class="num">13</td>
                <td class="num">2.86%</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Web Expert Partners 5-Month Trend & Note -->
        <div class="card card-green drag-block" style="padding:11px 15px;" draggable="false">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span style="font-size:11.5px; font-weight:800; color:var(--color-primary);">TRAFFICO WEB /it/expert-partners/ — TREND 5 MESI (LUG–NOV 2026)</span>
            <span class="trend-pill trend-up">560 Pagine Viste a Novembre</span>
          </div>
          <div class="grid-2" style="gap:12px; align-items:center;">
            <div style="display:flex; justify-content:center; background:#f8fbf6; border-radius:8px; padding:8px; border:1px solid #d9ebd0;">
              ${epBarSvg}
            </div>
            <div style="font-size:10.8px; line-height:1.45; color:#2c4058;">
              <strong>Crescita Reale &amp; Controprova Anti-Bot (idSite=9):</strong><br/>
              Il traffico su <code>/it/expert-partners/</code> sale a <strong>560 visualizzazioni</strong> (<strong>+20.2% vs 466 di ottobre</strong>) su 497 visite. La controprova su <em>idSite=9 (Cookies Accepted)</em> conferma un trend organico positivo: <strong>202 pagine viste vs 195 di ottobre (+3.6%)</strong>. Top sottosezioni: <em>Safety HUD</em> (42), <em>Sensory</em> (38), <em>Regolatorio/Etichettatura</em> (31), <em>Regulatory Update</em> (29).
            </div>
          </div>
        </div>
      </div>

${footerBand(5)}
    </div>

    <!-- ==================== SLIDE 6: EMAIL MARKETING ==================== -->
    <div class="page" id="slide-6">
${headerBand('EMAIL MARKETING &amp; MASS MAILING', 'Performance Campagne SendGrid &amp; Oggetti Ufficiali (Novembre 2026)', 'SENDGRID ANALYTICS')}

      <div class="page-content" id="page-content-6">
        <!-- 4 Key Metrics Cards -->
        <div class="grid-4 drag-block" draggable="false">
          <div class="card card-navy" style="text-align:center; padding:9px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Campagne Inviate</div>
            <div style="font-size:23px; font-weight:900; color:var(--color-primary); margin-top:2px;">11</div>
            <span class="trend-pill trend-neutral">-8.3% vs Ott</span>
          </div>
          <div class="card card-hero" style="text-align:center; padding:9px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Email Consegnate</div>
            <div style="font-size:23px; font-weight:900; color:var(--color-cyan); margin-top:2px;">99.209</div>
            <span class="trend-pill trend-up">+2.3% vs Ott</span>
          </div>
          <div class="card card-green" style="text-align:center; padding:9px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Aperture Uniche</div>
            <div style="font-size:23px; font-weight:900; color:var(--color-primary); margin-top:2px;">15.376</div>
            <span class="trend-pill trend-up">Open Rate 15.50%</span>
          </div>
          <div class="card card-orange" style="text-align:center; padding:9px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Clic Unici</div>
            <div style="font-size:23px; font-weight:900; color:var(--color-primary); margin-top:2px;">2.553</div>
            <span class="trend-pill trend-up">+216.7% vs Ott (CTOR 16.6%)</span>
          </div>
        </div>

        <!-- Real Top Campaigns Table (All 11 November Campaigns) -->
        <div class="card card-hero drag-block" style="padding:10px 14px;" draggable="false">
          <div style="font-size:11.5px; font-weight:800; color:var(--color-primary); margin-bottom:5px; display:flex; justify-content:space-between; align-items:center;">
            <span>ELENCO UFFICIALE CAMPAGNE SENDGRID INVIATE A NOVEMBRE 2026</span>
            <span style="font-size:9.5px; color:var(--color-cyan); font-weight:700;">Dati Ufficiali SendGrid (11 Invii)</span>
          </div>
          <table class="data-table" style="font-size:9.8px;">
            <thead>
              <tr>
                <th style="padding:5px 8px;">Nome / Oggetto Campagna</th>
                <th class="num" style="padding:5px 8px;">Data</th>
                <th class="num" style="padding:5px 8px;">Consegnate</th>
                <th class="num" style="padding:5px 8px;">Aperture Uniche</th>
                <th class="num" style="padding:5px 8px;">Open Rate</th>
                <th class="num" style="padding:5px 8px;">Clic Unici</th>
              </tr>
            </thead>
            <tbody>
              ${[
                ['Agenda - Dicembre 2026', '30/11', '29.053', '4.698', '16.17%', '—', true],
                ['Free Webinar | Life Cycle Assessment (LCA) "Farm To Fork"', '11/11', '14.018', '2.609', '18.61%', '602', true],
                ['Mérieux NutriSciences @ Marca', '19/11', '13.385', '2.351', '17.56%', '533', false],
                ['Envi - Corso Conai', '03/11', '12.373', '902', '7.29%', '268', false],
                ['Food Industry Highlights - Q3 2026', '26/11', '11.744', '2.977', '25.35%', '479', true],
                ['Food - I nuovi corsi di dicembre di MxNS Training', '03/11', '11.494', '905', '7.87%', '210', false],
                ['Free webinar | Extractables &amp; Leachables in practice', '05/11', '4.073', '647', '15.89%', '375', false],
                ['Pharma - I nuovi corsi di dicembre di MxNS Training', '03/11', '2.369', '153', '6.46%', '80', false],
                ['LAST DAYS TO SUBSCRIBE - Webinar | PPWR &amp; Cosmetic Packaging', '11/11', '251', '52', '20.72%', '6', false],
                ['Safety HUD - Nuovo pannello Statistics (IT)', '05/11', '245', '36', '14.69%', '—', false],
                ['Safety HUD: A brand new enhanced Statistic view (EN)', '05/11', '204', '46', '22.55%', '—', false]
              ].map(([n, d, del, op, or, cl, hi]) => `
              <tr${hi ? ' class="highlight-row"' : ''}>
                <td style="padding:4.5px 8px;"><b>${n}</b></td>
                <td class="num" style="padding:4.5px 8px;">${d}</td>
                <td class="num" style="padding:4.5px 8px;">${del}</td>
                <td class="num" style="padding:4.5px 8px;"><b>${op}</b></td>
                <td class="num" style="padding:4.5px 8px;"><b>${or}</b></td>
                <td class="num" style="padding:4.5px 8px;"><b>${cl}</b></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>

        <div class="grid-2 drag-block" draggable="false">
          <div class="comm-box" style="font-size:11px; padding:9px 13px;">
            <strong>Volumi &amp; Qualità Newsletter:</strong> Con <strong>99.209 email recapitate</strong> (+2.3% MoM), spiccano <em>Food Industry Highlights Q3 2026</em> (<strong>25.35% Open Rate</strong>, 479 clic) e la <em>Agenda Dicembre 2026</em> (4.698 aperture uniche).
          </div>
          <div class="comm-box" style="border-left-color:var(--color-green); font-size:11px; padding:9px 13px;">
            <strong>Exploit dei Clic (+216.7% MoM):</strong> I clic unici salgono da 806 a <strong>2.553</strong> (CTOR 16.6%) grazie ai webinar <em>LCA Farm to Fork</em> (602 clic), <em>E&amp;L in practice</em> (375 clic, CTR 9.21%), <em>Marca</em> (533) e ai corsi <em>MxNS Training</em> (558 clic totali).
          </div>
        </div>
      </div>

${footerBand(6)}
    </div>

    <!-- ==================== SLIDE 7: WEBSITE OVERVIEW & AVANZAMENTO ==================== -->
    <div class="page" id="slide-7">
${headerBand('WEBSITE: OVERVIEW &amp; AVANZAMENTO', 'Panoramica Traffico (rilevato da tool Matomo) &amp; Stato Avanzamento Sezioni Web', 'MATOMO &amp; DEVELOPMENT')}

      <div class="page-content" id="page-content-7">
        <!-- 4 Stat Boxes -->
        <div class="grid-4 drag-block" draggable="false">
          <div class="card" style="text-align:center; padding:10px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Visite Totali</div>
            <div style="font-size:22px; font-weight:900; color:var(--color-primary); margin-top:2px;">18.128</div>
            <span class="trend-pill trend-up">+57.84% vs Ott depurato</span>
          </div>
          <div class="card" style="text-align:center; padding:10px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Visualizzazioni</div>
            <div style="font-size:22px; font-weight:900; color:var(--color-primary); margin-top:2px;">29.885</div>
            <span class="trend-pill trend-up">+32.97% Pagine Viste</span>
          </div>
          <div class="card" style="text-align:center; padding:10px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Durata Media</div>
            <div style="font-size:22px; font-weight:900; color:var(--color-primary); margin-top:2px;">2m 00s</div>
            <span class="trend-pill trend-neutral">2.6 Azioni / Visita</span>
          </div>
          <div class="card" style="text-align:center; padding:10px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Bounce Rate</div>
            <div style="font-size:22px; font-weight:900; color:var(--color-primary); margin-top:2px;">56.0%</div>
            <span class="trend-pill trend-neutral">+19.0 pt vs Ott</span>
          </div>
        </div>

        <!-- SEZIONE 1: CONFRONTO MENSILE TRAFFICO SITO -->
        <div class="card card-green drag-block" style="padding:12px 16px;" draggable="false">
          <div style="font-size:12px; font-weight:800; color:var(--color-primary); margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
            <span>CONFRONTO PERFORMANCE MENSILE (Ottobre vs Novembre Depurati)</span>
            <span style="font-size:10.5px; color:#2e7d32; font-weight:700;">Dati Matomo Analytics (Segmento Italy /it/ id=22)</span>
          </div>

          <div class="grid-2" style="gap:12px; align-items:center;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Metrica</th>
                  <th class="num">Ottobre</th>
                  <th class="num">Novembre</th>
                  <th class="num">Variazione</th>
                </tr>
              </thead>
              <tbody>
                <tr class="highlight-row">
                  <td><b>Visite Totali</b></td>
                  <td class="num">11.485</td>
                  <td class="num"><b>18.128</b></td>
                  <td class="num"><span class="trend-pill trend-up">+57.84%</span></td>
                </tr>
                <tr>
                  <td><b>Azioni / Visita</b></td>
                  <td class="num">3.6</td>
                  <td class="num"><b>2.6</b></td>
                  <td class="num"><span class="trend-pill trend-neutral">-27.78%</span></td>
                </tr>
                <tr>
                  <td><b>Bounce rate</b></td>
                  <td class="num">37.0%</td>
                  <td class="num"><b>56.0%</b></td>
                  <td class="num"><span class="trend-pill trend-neutral">+19.0 pt</span></td>
                </tr>
                <tr>
                  <td><b>Pagine Viste Totali</b></td>
                  <td class="num">22.475</td>
                  <td class="num"><b>29.885</b></td>
                  <td class="num"><span class="trend-pill trend-up">+32.97%</span></td>
                </tr>
              </tbody>
            </table>

            <div style="background:#f4fbf6; border-left:4px solid var(--color-green); padding:10px 12px; border-radius:6px; font-size:11px; line-height:1.4;">
              <strong>Key Takeaway sul Traffico:</strong>
              <div style="margin-top:3px; color:#2c4058;">
                Sul perimetro depurato (esclusi URL tecnici/bot), novembre cresce del <strong>+57.84% nelle visite (18.128)</strong> e del <strong>+32.97% nelle pagine viste (29.885)</strong>. Il boom delle <strong>Campagne DEM (5.301 visite)</strong> e l'atterraggio diretto sul calendario corsi MxNS Training spiegano il bounce rate al 56%.
              </div>
            </div>
          </div>
        </div>

        <!-- SEZIONE 2: STATO DI AVANZAMENTO RILASCIO SEZIONI -->
        <div class="card card-hero drag-block" style="padding:12px 16px;" draggable="false">
          <div style="font-size:12px; font-weight:800; color:var(--color-primary); margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
            <span>STATO AVANZAMENTO RILASCIO PAGINE WEB (%)</span>
            <span style="font-size:10.5px; color:var(--color-cyan); font-weight:700;">Stato Sviluppo Portale</span>
          </div>

          <div class="grid-2" style="gap:12px; align-items:center;">
            <div style="display:flex; flex-direction:column; gap:5px;">
              ${[
                ['Blog &amp; Insight', 100, '#88bf3a'],
                ['Food &amp; Safety Hub', 100, '#88bf3a'],
                ['Food Supplement', 100, '#88bf3a'],
                ['Packaging Hub', 100, '#88bf3a'],
                ['Expert Partners', 100, '#88bf3a'],
                ['Academy / Corsi', 95, '#009fe3'],
                ['Portale Clienti', 90, '#009fe3'],
                ['Sostenibilità', 80, '#f5a623'],
                ['Pharma &amp; Healthcare', 60, '#e74c3c']
              ].map(([lbl, pct, col]) => `
                <div style="display:flex; align-items:center; gap:8px;">
                  <div style="width:135px; font-size:10.5px; font-weight:700; color:var(--color-primary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${lbl}</div>
                  <div style="flex:1; background:#eef3f8; height:8.5px; border-radius:5px; overflow:hidden;">
                    <div style="width:${pct}%; background:${col}; height:100%; border-radius:5px;"></div>
                  </div>
                  <div style="width:34px; text-align:right; font-size:10.5px; font-weight:800; color:var(--color-primary);">${pct}%</div>
                </div>`).join('')}
            </div>

            <div style="background:#f4f8fc; border-left:4px solid var(--color-cyan); padding:10px 12px; border-radius:6px; font-size:11px; line-height:1.4;">
              <strong>Roadmap Digitale &amp; Priorità Rilasci Q4:</strong>
              <div style="margin-top:3px; color:#2c4058;">
                Le sezioni core operano al 100%, mentre <em>Academy / Corsi</em> (95%, oltre 8.400 hit sul calendario) e <em>Portale Clienti</em> (90%) raggiungono la piena maturità operativa. Proseguono i rilasci su <em>Sostenibilità</em> (80%) e <em>Pharma &amp; Healthcare</em> (60%).
              </div>
            </div>
          </div>
        </div>

        <div class="comm-box drag-block" style="font-size:11.5px; padding:10px 14px;" draggable="false">
          <strong>Sintesi Esecutiva:</strong> L'ecosistema web assorbe efficacemente l'impennata di traffico proveniente da newsletter e campagne di fine anno, con <strong>1.899 outlink</strong> e <strong>188 ricerche interne</strong> registrate nel mese.
        </div>
      </div>

${footerBand(7)}
    </div>

    <!-- ==================== SLIDE 8: SORGENTI, DISPOSITIVI & TOP PAGINE ==================== -->
    <div class="page" id="slide-8">
${headerBand('WEBSITE: SORGENTI, DISPOSITIVI &amp; TOP PAGINE', 'Canali di Acquisizione, Dispositivi &amp; Pagine Più Visitate (Matomo Novembre 2026)', 'ACQUISITION &amp; TOP PAGES')}

      <div class="page-content" id="page-content-8">
        <!-- TOP: 2 Donut Cards for Sources & Devices -->
        <div class="grid-2 drag-block" draggable="false">
          <!-- Sources Card -->
          <div class="pill-card" style="padding: 11px 14px;">
            <div class="pill-badge" style="font-size:10.5px; padding:2px 9px; left:12px;">SORGENTI DI TRAFFICO</div>
            <div class="chart-box" style="margin-top:2px; gap:12px;">
              ${donutSources}
              <div class="chart-legend" style="flex:1; font-size:10.5px;">
                <div class="legend-item" style="gap:8px; white-space:nowrap;"><div class="legend-left"><div class="legend-dot" style="background:#0b3353;"></div><span>Ingressi Diretti</span></div><span class="legend-val">8.238 (45.4%)</span></div>
                <div class="legend-item" style="gap:8px; white-space:nowrap;"><div class="legend-left"><div class="legend-dot" style="background:#009fe3;"></div><span>Campagne (UTM)</span></div><span class="legend-val">5.301 (29.2%)</span></div>
                <div class="legend-item" style="gap:8px; white-space:nowrap;"><div class="legend-left"><div class="legend-dot" style="background:#88bf3a;"></div><span>Motori Ricerca</span></div><span class="legend-val">4.079 (22.5%)</span></div>
                <div class="legend-item" style="gap:8px; white-space:nowrap;"><div class="legend-left"><div class="legend-dot" style="background:#f5a623;"></div><span>Siti Referenti</span></div><span class="legend-val">341 (1.9%)</span></div>
                <div class="legend-item" style="gap:8px; white-space:nowrap;"><div class="legend-left"><div class="legend-dot" style="background:#7ab5db;"></div><span>AI &amp; Social</span></div><span class="legend-val">169 (0.9%)</span></div>
              </div>
            </div>
          </div>

          <!-- Devices Card -->
          <div class="pill-card" style="padding: 11px 14px;">
            <div class="pill-badge green" style="font-size:10.5px; padding:2px 9px; left:12px;">DISPOSITIVI UTILIZZATI</div>
            <div class="chart-box" style="margin-top:2px; gap:12px;">
              ${donutDevices}
              <div class="chart-legend" style="flex:1; font-size:10.5px;">
                <div class="legend-item" style="gap:8px; white-space:nowrap;"><div class="legend-left"><div class="legend-dot" style="background:#0b3353;"></div><span>Desktop</span></div><span class="legend-val">9.175 (50.6%)</span></div>
                <div class="legend-item" style="gap:8px; white-space:nowrap;"><div class="legend-left"><div class="legend-dot" style="background:#88bf3a;"></div><span>Smartphone / Phablet</span></div><span class="legend-val">8.634 (47.6%)</span></div>
                <div class="legend-item" style="gap:8px; white-space:nowrap;"><div class="legend-left"><div class="legend-dot" style="background:#009fe3;"></div><span>Tablet</span></div><span class="legend-val">284 (1.6%)</span></div>
              </div>
            </div>
          </div>
        </div>

        <!-- MIDDLE: TOP 10 PAGES TABLE -->
        <div class="card card-hero drag-block" style="padding: 11px 14px;" draggable="false">
          <div style="font-size:11.5px; font-weight:800; color:var(--color-primary); margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
            <span>TOP 10 PAGINE PIÙ VISITATE (Dati Ufficiali Matomo Novembre 2026)</span>
            <span style="font-size:10px; color:var(--color-cyan); font-weight:700;">29.885 Visualizzazioni Totali</span>
          </div>
          <div class="grid-2" style="gap:10px;">
            <table class="data-table" style="font-size:10px;">
              <thead>
                <tr>
                  <th style="width:20px;">#</th>
                  <th>URL Pagina (/it/...)</th>
                  <th class="num">Vis.</th>
                  <th class="num">T. Medio</th>
                </tr>
              </thead>
              <tbody>
                <tr class="highlight-row"><td><b>1</b></td><td><b>/it/ (Homepage Italia)</b></td><td class="num"><b>14.119</b></td><td class="num">25s</td></tr>
                <tr class="highlight-row"><td><b>2</b></td><td><b>/mxns-training/calendario-corsi/</b></td><td class="num"><b>8.448</b></td><td class="num">46s</td></tr>
                <tr><td>3</td><td><b>/lavora-con-noi/</b></td><td class="num">1.221</td><td class="num">1m 16s</td></tr>
                <tr><td>4</td><td><b>/contact/ (Moduli Contatto)</b></td><td class="num">886</td><td class="num">1m 35s</td></tr>
                <tr><td>5</td><td><b>/chi-siamo/</b></td><td class="num">819</td><td class="num">1m 21s</td></tr>
              </tbody>
            </table>

            <table class="data-table" style="font-size:10px;">
              <thead>
                <tr>
                  <th style="width:20px;">#</th>
                  <th>URL Pagina (/it/...)</th>
                  <th class="num">Vis.</th>
                  <th class="num">T. Medio</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>6</td><td><b>/portale-clienti/</b></td><td class="num">753</td><td class="num">1m 06s</td></tr>
                <tr><td>7</td><td><b>/careers-at-merieux-nutrisciences/</b></td><td class="num">740</td><td class="num">1m 31s</td></tr>
                <tr class="highlight-row"><td><b>8</b></td><td><b>/salmonella-nei-pomodorini/</b></td><td class="num"><b>448</b></td><td class="num">37s</td></tr>
                <tr><td>9</td><td><b>/acqua-e-ambiente/</b></td><td class="num">287</td><td class="num">33s</td></tr>
                <tr><td>10</td><td><b>/food-safety-quality/</b></td><td class="num">241</td><td class="num">1m 04s</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- BOTTOM: COMMENTARY BOXES -->
        <div class="grid-2 drag-block" draggable="false">
          <div class="comm-box" style="font-size:11px; padding:9px 13px;">
            <strong>Esplosione Campagne (29.2%) &amp; Mobile (47.6%):</strong> Le visite da <strong>Campagne UTM</strong> salgono a <strong>5.301</strong> (29.2% del traffico), affiancate da <strong>111 visite da AI Assistants</strong> (+659 azioni) e da una quota Mobile/Phablet al 47.6%.
          </div>
          <div class="comm-box" style="border-left-color:var(--color-green); font-size:11px; padding:9px 13px;">
            <strong>Traino Formazione &amp; Contatti:</strong> Il <strong>Calendario Corsi MxNS Training</strong> balza al 2° posto assoluto con <strong>8.448 visualizzazioni</strong>, mentre <code>/contact/</code> mantiene un'ottima permanenza media di 1m 35s (886 vis.).
          </div>
        </div>
      </div>

${footerBand(8)}
    </div>

    <!-- ==================== SLIDE 9: BLOG & ARTICOLI EDITORIALI ==================== -->
    <div class="page" id="slide-9">
${headerBand('WEBSITE: BLOG', 'Visualizzazioni Mensili (Set–Nov 2026) &amp; Top 15 Articoli Più Letti (Matomo)', 'BLOG ANALYTICS')}

      <div class="page-content" id="page-content-9">
        <!-- Blog Trend Card -->
        <div class="card card-hero drag-block" style="padding: 11px 15px; background: linear-gradient(180deg, #ffffff 0%, #f9fcff 100%);" draggable="false">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <div>
              <div style="font-size:12px; font-weight:800; color:var(--color-primary);">TREND VISUALIZZAZIONI BLOG - TRIMESTRE SET–NOV 2026</div>
              <div style="font-size:10px; color:#556980;">Totale visualizzazioni Top 15 articoli scientifici ed approfondimenti normativi</div>
            </div>
            <div style="background:var(--color-primary); color:#ffffff; padding:3px 10px; border-radius:12px; font-size:10.5px; font-weight:800;">
              TOTALE TRIMESTRE: 3.401 VISUALIZZAZIONI
            </div>
          </div>

          <div class="grid-3">
            <!-- Settembre -->
            <div style="background:#ffffff; border:1.5px solid #d4e3f0; border-radius:8px; padding:8px 12px; text-align:center; box-shadow:0 2px 5px rgba(0,0,0,0.02);">
              <div style="font-size:9.5px; font-weight:700; color:#556980; text-transform:uppercase;">SETTEMBRE 2026</div>
              <div style="font-size:22px; font-weight:900; color:#556980; margin:1px 0;">818</div>
              <div style="font-size:9.5px; color:#7a8b99; font-weight:600;">Base autunnale</div>
            </div>

            <!-- Ottobre -->
            <div style="background:#ffffff; border:1.5px solid #d4e3f0; border-radius:8px; padding:8px 12px; text-align:center; box-shadow:0 2px 5px rgba(0,0,0,0.02);">
              <div style="font-size:9.5px; font-weight:700; color:var(--color-primary); text-transform:uppercase;">OTTOBRE 2026</div>
              <div style="font-size:22px; font-weight:900; color:var(--color-primary); margin:1px 0;">1.725</div>
              <div style="font-size:9.5px; color:#88bf3a; font-weight:700;">Picco Salmonella (+110.9%)</div>
            </div>

            <!-- Novembre -->
            <div style="background:#ffffff; border:1.5px solid #009fe3; border-radius:8px; padding:8px 12px; text-align:center; box-shadow:0 2px 8px rgba(0,159,227,0.12);">
              <div style="font-size:9.5px; font-weight:800; color:var(--color-cyan); text-transform:uppercase;">NOVEMBRE 2026</div>
              <div style="font-size:24px; font-weight:900; color:var(--color-cyan); margin:1px 0;">858</div>
              <span class="trend-pill trend-up">+4.9% vs Settembre</span>
            </div>
          </div>
        </div>

        <!-- Full Top 15 Blog Articles Table -->
        <div class="card card-navy drag-block" style="padding: 10px 14px;" draggable="false">
          <div style="font-size:11.5px; font-weight:800; color:var(--color-primary); margin-bottom:5px; display:flex; justify-content:space-between; align-items:center;">
            <span>TOP 15 ARTICOLI BLOG PIÙ LETTI (Dati Matomo Settembre, Ottobre, Novembre 2026)</span>
            <span style="color:var(--color-cyan); font-weight:700; font-size:10px;">Ripartizione Mensile</span>
          </div>
          <table class="data-table" style="font-size:9.5px;">
            <thead>
              <tr>
                <th style="width:22px;">#</th>
                <th>Titolo Articolo</th>
                <th class="num">Settembre</th>
                <th class="num">Ottobre</th>
                <th class="num">Novembre</th>
                <th class="num">Totale 3M</th>
              </tr>
            </thead>
            <tbody>
              ${[
                [1, 'Nuovo focolaio di salmonella nei pomodorini in Italia: prevenzione, rischi e soluzioni analitiche', 0, 1042, 448, 1490, true],
                [2, 'Cosa sono MOSH e MOAH negli alimenti? Rischi, fonti e la nuova proposta di limiti UE', 89, 107, 81, 277, true],
                [3, 'Food Contact Materials: conformità MOCA', 62, 39, 75, 176, true],
                [4, 'Frutta a guscio e frutta secca: sicurezza e controlli', 57, 53, 47, 157, false],
                [5, 'Regolamento (UE) 2026/1825: nuovi limiti per i contaminanti di processo', 108, 40, 0, 148, false],
                [6, 'Nuova sede per il laboratorio di Volpiano', 68, 65, 0, 133, false],
                [7, 'Bisfenolo A: 2026 anno di scadenze importanti', 71, 36, 25, 132, false],
                [8, 'Mérieux NutriSciences: una storia in costante evoluzione', 0, 66, 56, 122, false],
                [9, 'Amianto e fibre naturali: analisi e normativa', 45, 24, 31, 100, false],
                [10, 'Test Ecotossicologici e monitoraggio ambientale', 61, 19, 19, 99, false],
                [11, 'Alcaloidi chinolizidinici nei lupini: rischio emergente per la sicurezza alimentare', 38, 28, 24, 90, false],
                [12, 'Cosa succede quando un prodotto alimentare viene ritirato o richiamato dal mercato?', 31, 30, 23, 84, false],
                [13, 'Cadmio e Piombo, UE aggiorna i livelli massimi nei prodotti alimentari', 29, 41, 0, 70, false],
                [14, 'Tossine Alternaria negli alimenti: evidenze dai sistemi di allerta e rischi', 20, 21, 20, 61, false],
                [15, 'Monitoraggio Legionella: guida definitiva 2026', 20, 16, 9, 45, false]
              ].map(([idx, title, sep, oct, nov, tot, hi]) => `
                <tr${hi ? ' class="highlight-row"' : ''}>
                  <td><b>${idx}</b></td>
                  <td style="max-width:340px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"><b>${title}</b></td>
                  <td class="num">${sep}</td>
                  <td class="num">${oct.toLocaleString('it-IT')}</td>
                  <td class="num"><b>${nov.toLocaleString('it-IT')}</b></td>
                  <td class="num"><b>${tot.toLocaleString('it-IT')}</b></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>

        <div class="comm-box drag-block" style="font-size:11.5px;" draggable="false">
          <strong>Analisi Performance Blog:</strong> Dopo il picco eccezionale di ottobre, novembre si attesta a <strong>858 letture</strong> sui Top 15 articoli (+4.9% su settembre). In forte crescita i contenuti su <strong>Food Contact Materials / MOCA (75 vis., +92.3% MoM)</strong> e <strong>Amianto &amp; fibre naturali (31 vis.)</strong>, mentre resta alta la coda lunga su <em>Salmonella nei pomodorini (448)</em> e <em>MOSH &amp; MOAH (81)</em>.
        </div>
      </div>

${footerBand(9)}
    </div>

    <!-- ==================== SLIDE 10: CONVERSIONI - LEAD GENERATION & MXNS SHOP ==================== -->
    <div class="page" id="slide-10">
${headerBand('website: CONVERSIONI &amp; E-COMMERCE', 'Richieste da Sito Web, Moduli Inviati &amp; Ordini Mxns Shop (Novembre 2026)', 'LEADS &amp; SHOP E-COMMERCE')}

      <div class="page-content" id="page-content-10">
        <!-- SECTION 1: INBOUND LEADS & BROCHURE -->
        <div class="card card-hero drag-block" style="padding: 11px 15px;" draggable="false">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:6px;">
            <div style="white-space:nowrap;">
              <span style="font-size:11.5px; font-weight:800; color:var(--color-primary);">RICHIESTE DA SITO &amp; MODULI CONTATTO (NOVEMBRE 2026)</span>
              <span style="font-size:10px; color:#556980; margin-left:6px;"><b>91 Moduli Inviati</b> (Google Sheet Ufficiale)</span>
            </div>
            <a href="https://docs.google.com/spreadsheets/d/1A0Qa8UwK3Vgw4y5aFWijE2aO4L7eCUm96UQY53HfVVE/edit?gid=0#gid=0" target="_blank" class="action-btn" style="white-space:nowrap; flex-shrink:0;">
              APRI GOOGLE SHEET RICHIESTE ↗
            </a>
          </div>

          <!-- 4 Inbound Leads Stat Badges -->
          <div class="grid-4" style="margin-bottom:6px;">
            <div style="background:#f4f8fc; border:1px solid #d0e3f2; border-radius:6px; padding:6px 8px; text-align:center;">
              <div style="font-size:9px; color:#556980; font-weight:800;">MODULI NOVEMBRE</div>
              <div style="font-size:17px; font-weight:900; color:var(--color-primary);">91 Invii</div>
            </div>
            <div style="background:#f4f8fc; border:1px solid #d0e3f2; border-radius:6px; padding:6px 8px; text-align:center;">
              <div style="font-size:9px; color:#556980; font-weight:800;">TOP SETTORE LEAD</div>
              <div style="font-size:17px; font-weight:900; color:#2e7d32;">Food (28) / Envi (12)</div>
            </div>
            <div style="background:#f4f8fc; border:1px solid #d0e3f2; border-radius:6px; padding:6px 8px; text-align:center;">
              <div style="font-size:9px; color:#556980; font-weight:800;">CUMULATO LUG-NOV</div>
              <div style="font-size:17px; font-weight:900; color:var(--color-primary);">499 Lead Totali</div>
            </div>
            <div style="background:#f4f8fc; border:1px solid #d0e3f2; border-radius:6px; padding:6px 8px; text-align:center;">
              <div style="font-size:9px; color:#556980; font-weight:800;">VISITE CONVERTITE</div>
              <div style="font-size:17px; font-weight:900; color:var(--color-cyan);">293 (299 Conv.)</div>
            </div>
          </div>

          <table class="data-table" style="font-size:10px;">
            <thead>
              <tr>
                <th>Data</th>
                <th>Nome &amp; Cognome</th>
                <th>Azienda</th>
                <th>Email</th>
                <th>Tipologia Richiesta</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>30/11/2026</td>
                <td><b>Thomas Adams</b></td>
                <td>Portfolio Concentrate Solutions (PepsiCo)</td>
                <td>THOMAS.ADAMS1@PEPSICO.COM</td>
                <td><span class="trend-pill trend-up">Form Contatto Food</span></td>
              </tr>
              <tr>
                <td>30/11/2026</td>
                <td><b>Alessandro Bozzini</b></td>
                <td>AgriBio s.r.l.</td>
                <td>oilandfats@agribiosrl.com</td>
                <td><span class="trend-pill trend-up">Form Contatto Cosmetics</span></td>
              </tr>
              <tr>
                <td>30/11/2026</td>
                <td><b>Riccardo Delendati</b></td>
                <td>Wonder spa</td>
                <td>rdelendati@gmail.com</td>
                <td><span class="trend-pill trend-up">Form Contatto Environment</span></td>
              </tr>
              <tr>
                <td>30/11/2026</td>
                <td><b>Francesco Salvatore</b></td>
                <td>Stabilimento Chimico Farmaceutico Militare</td>
                <td>francesco.salvatore@aid.difesa.it</td>
                <td><span class="trend-pill trend-up">Form Contatto Pharma</span></td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- SECTION 2: MXNS SHOP E-COMMERCE -->
        <div class="card card-navy drag-block" style="padding: 11px 15px;" draggable="false">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:6px;">
            <div style="white-space:nowrap;">
              <span style="font-size:11.5px; font-weight:800; color:var(--color-primary);">MXNS SHOP E-COMMERCE (SET–NOV 2026)</span>
              <span style="font-size:10px; color:#556980; margin-left:6px;"><b>24 Ordini 3M</b> | Fatturato 3M: <b>€4.899,52</b></span>
            </div>
            <a href="https://docs.google.com/spreadsheets/d/1mPcaZltY4TFqkTpcmSqzR_n6DlKhqK2d5Dj6N6P00ig/edit?gid=0#gid=0" target="_blank" class="action-btn" style="white-space:nowrap; flex-shrink:0;">
              APRI GOOGLE SHEET SHOP ↗
            </a>
          </div>

          <!-- 4 Shop Stat Badges -->
          <div class="grid-4" style="margin-bottom:6px;">
            <div style="background:#f4f8fc; border:1px solid #d0e3f2; border-radius:6px; padding:6px 8px; text-align:center;">
              <div style="font-size:9px; color:#556980; font-weight:800;">ORDINI NOVEMBRE</div>
              <div style="font-size:17px; font-weight:900; color:var(--color-primary);">7 (€1.472,54)</div>
            </div>
            <div style="background:#f4f8fc; border:1px solid #d0e3f2; border-radius:6px; padding:6px 8px; text-align:center;">
              <div style="font-size:9px; color:#556980; font-weight:800;">VARIAZIONE VS SET</div>
              <div style="font-size:17px; font-weight:900; color:#2e7d32;">+23.0% Fatturato</div>
            </div>
            <div style="background:#f4f8fc; border:1px solid #d0e3f2; border-radius:6px; padding:6px 8px; text-align:center;">
              <div style="font-size:9px; color:#556980; font-weight:800;">SCONTRINO MEDIO NOV.</div>
              <div style="font-size:17px; font-weight:900; color:var(--color-primary);">€210,36</div>
            </div>
            <div style="background:#f4f8fc; border:1px solid #d0e3f2; border-radius:6px; padding:6px 8px; text-align:center;">
              <div style="font-size:9px; color:#556980; font-weight:800;">TOTALE YTD 2026</div>
              <div style="font-size:17px; font-weight:900; color:var(--color-cyan);">90 Ord. (€16.253)</div>
            </div>
          </div>

          <table class="data-table" style="font-size:10px;">
            <thead>
              <tr>
                <th>Mese</th>
                <th class="num">N. Ordini</th>
                <th class="num">Fatturato Netto</th>
                <th>Servizi &amp; Matrici Più Vendute</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><b>Settembre 2026</b></td>
                <td class="num">8</td>
                <td class="num">€1.196,82</td>
                <td>Analisi Chim. &amp; Microbiol. + PFAS, Amianto Massivo, Acqua SMART</td>
              </tr>
              <tr>
                <td><b>Ottobre 2026</b></td>
                <td class="num">9</td>
                <td class="num">€2.230,16</td>
                <td>Analisi Chim. &amp; Microbiol. + PFAS (2x €427), Metalli Pesanti, Macronutrienti</td>
              </tr>
              <tr class="highlight-row">
                <td><b>Novembre 2026</b></td>
                <td class="num"><b>7</b></td>
                <td class="num"><b>€1.472,54</b></td>
                <td><b>Analisi Chim. &amp; Microbiol. + PFAS (2x €427), Analisi PFAS (2x €183), Acqua SMART, Amianto</b></td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="comm-box drag-block" style="font-size:11.5px;" draggable="false">
          <strong>Sintesi Conversioni:</strong> A novembre i moduli contatto raggiungono <strong>91 richieste qualificate</strong> (Food 28, Environment 12, P&amp;H 8, Pharma 7, Cosmetics 6) con <strong>293 visite convertite</strong> su Matomo. Su <strong>Mxns Shop</strong>, i pacchetti <em>PFAS</em> continuano a guidare il fatturato (<strong>€1.472,54</strong> su 7 ordini, raggiungendo 90 ordini YTD).
        </div>
      </div>

${footerBand(10)}
    </div>

    <!-- ==================== SLIDE 11: COPERTURA GEOGRAFICA ==================== -->
    <div class="page" id="slide-11">
${headerBand('WEBSITE: COPERTURA GEOGRAFICA', 'Distribuzione Geografica Utenti &amp; Qualità di Navigazione (Matomo Novembre 2026)', 'GEOGRAPHY')}

      <div class="page-content" id="page-content-11">
        <!-- Regional Highlights Grid -->
        <div class="grid-3 drag-block" draggable="false">
          <div class="card card-hero" style="text-align:center; padding:12px;">
            <div style="font-size:10px; font-weight:800; color:#556980; text-transform:uppercase;">NORD ITALIA</div>
            <div style="font-size:26px; font-weight:900; color:var(--color-primary); margin:2px 0;">76.8%</div>
            <span class="trend-pill trend-up">Lombardia &amp; Veneto Leader</span>
          </div>
          <div class="card card-green" style="text-align:center; padding:12px;">
            <div style="font-size:10px; font-weight:800; color:#556980; text-transform:uppercase;">CENTRO ITALIA</div>
            <div style="font-size:26px; font-weight:900; color:var(--color-primary); margin:2px 0;">14.1%</div>
            <span class="trend-pill trend-neutral">Lazio &amp; Toscana (1.453 vis.)</span>
          </div>
          <div class="card card-orange" style="text-align:center; padding:12px;">
            <div style="font-size:10px; font-weight:800; color:#556980; text-transform:uppercase;">SUD &amp; ISOLE</div>
            <div style="font-size:26px; font-weight:900; color:var(--color-primary); margin:2px 0;">9.2%</div>
            <span class="trend-pill trend-neutral">Campania, Sicilia &amp; Puglia</span>
          </div>
        </div>

        <!-- Geographic Table -->
        <div class="card card-navy drag-block" style="padding:12px 16px;" draggable="false">
          <div style="font-size:11.5px; font-weight:800; color:var(--color-primary); margin-bottom:6px;">TOP CITTÀ ITALIANE PER VOLUME DI VISITE E QUALITÀ DI NAVIGAZIONE</div>
          <table class="data-table">
            <thead>
              <tr>
                <th>Città / Regione</th>
                <th>Nazione</th>
                <th class="num">Visite</th>
                <th class="num">Azioni / Visita</th>
                <th class="num">Bounce Rate</th>
              </tr>
            </thead>
            <tbody>
              <tr class="highlight-row"><td><b>Milano, Lombardia</b></td><td>Italia</td><td class="num">1.834</td><td class="num">2.6</td><td class="num">55.7%</td></tr>
              <tr><td><b>Roma, Lazio</b></td><td>Italia</td><td class="num">774</td><td class="num">2.8</td><td class="num">47.2%</td></tr>
              <tr><td><b>Bologna, Emilia-Romagna</b></td><td>Italia</td><td class="num">609</td><td class="num">2.1</td><td class="num">59.6%</td></tr>
              <tr><td><b>Torino, Piemonte</b></td><td>Italia</td><td class="num">545</td><td class="num">2.2</td><td class="num">58.3%</td></tr>
              <tr><td><b>Padova, Veneto</b></td><td>Italia</td><td class="num">441</td><td class="num">3.4</td><td class="num">42.6%</td></tr>
              <tr class="highlight-row"><td><b>Romano d'Ezzelino / Area Bassano, Veneto</b></td><td>Italia</td><td class="num">385</td><td class="num"><b>5.1</b></td><td class="num"><b>22.6%</b></td></tr>
              <tr><td><b>Firenze, Toscana</b></td><td>Italia</td><td class="num">292</td><td class="num">3.6</td><td class="num">39.4%</td></tr>
              <tr><td><b>Vicenza, Veneto</b></td><td>Italia</td><td class="num">207</td><td class="num">2.9</td><td class="num">44.9%</td></tr>
            </tbody>
          </table>
        </div>

        <div class="comm-box drag-block" style="border-left-color:var(--color-green); font-size:11.5px;" draggable="false">
          <strong>Distribuzione Territoriale:</strong> A livello regionale la <strong>Lombardia (3.366 visite)</strong> e il <strong>Veneto (2.451 visite)</strong> guidano gli accessi nazionali, seguiti da <strong>Emilia-Romagna (1.303)</strong>, <strong>Piemonte (878)</strong> e <strong>Lazio (858)</strong>. Massima qualità di navigazione nell'area di Bassano/Resana (<strong>5.1 azioni/visita</strong>, bounce 22.6%) e a Firenze (3.6 azioni/visita).
        </div>
      </div>

${footerBand(11)}
    </div>

    <!-- ==================== SLIDE 12: SEO KEYWORDS ==================== -->
    <div class="page" id="slide-12">
${headerBand('website: SEO &amp; SEARCH INTENT', 'Query Google Search Console &amp; Looker Studio (Top 20 Keywords - Novembre 2026)', 'SEARCH CONSOLE')}

      <div class="page-content" id="page-content-12">
        <!-- 4 GSC KPI Cards -->
        <div class="grid-4 drag-block" draggable="false">
          <div class="card card-navy" style="text-align:center; padding:10px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Impression Google</div>
            <div style="font-size:22px; font-weight:900; color:var(--color-primary); margin-top:2px;">159.6K</div>
            <span class="trend-pill trend-neutral">-10.6% MoM (159.633)</span>
          </div>
          <div class="card card-hero" style="text-align:center; padding:10px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Clic Organici</div>
            <div style="font-size:22px; font-weight:900; color:var(--color-cyan); margin-top:2px;">4.5K</div>
            <span class="trend-pill trend-neutral">-27.1% MoM (4.484)</span>
          </div>
          <div class="card card-green" style="text-align:center; padding:10px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">CTR Medio</div>
            <div style="font-size:22px; font-weight:900; color:var(--color-primary); margin-top:2px;">2.81%</div>
            <span class="trend-pill trend-neutral">-18.4% MoM</span>
          </div>
          <div class="card card-orange" style="text-align:center; padding:10px;">
            <div style="font-size:9.5px; font-weight:800; color:#556980; text-transform:uppercase;">Brand CTR Peak</div>
            <div style="font-size:22px; font-weight:900; color:var(--color-primary); margin-top:2px;">36.1%</div>
            <span class="trend-pill trend-up">Query "merieux"</span>
          </div>
        </div>

        <!-- 20 Keywords Table SENZA CATEGORIE -->
        <div class="card card-hero drag-block" style="padding: 11px 15px;" draggable="false">
          <div style="font-size:11.5px; font-weight:800; color:var(--color-primary); margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
            <span>TOP 20 KEYWORDS PER VOLUME DI IMPRESSION (Google Search Console - Novembre 2026)</span>
            <span style="font-size:10px; color:var(--color-cyan); font-weight:700;">Dati Organici Ufficiali</span>
          </div>

          <div class="grid-2" style="gap: 12px;">
            <table class="data-table" style="font-size:10.5px;">
              <thead>
                <tr>
                  <th style="width:22px;">#</th>
                  <th>Keyword / Query di Ricerca</th>
                  <th class="num">Impression</th>
                </tr>
              </thead>
              <tbody>
                <tr class="highlight-row"><td><b>1</b></td><td><b>thc</b></td><td class="num"><b>4.864</b></td></tr>
                <tr class="highlight-row"><td><b>2</b></td><td><b>halal</b></td><td class="num"><b>2.427</b></td></tr>
                <tr class="highlight-row"><td><b>3</b></td><td><b>ogni prodotto medico autorizzato ...</b></td><td class="num"><b>2.005</b></td></tr>
                <tr><td>4</td><td><b>microplastiche</b></td><td class="num">1.759</td></tr>
                <tr><td>5</td><td><b>pomodorini salmonella</b></td><td class="num">1.377</td></tr>
                <tr><td>6</td><td><b>salmonella pomodori</b></td><td class="num">1.326</td></tr>
                <tr><td>7</td><td><b>staphylococcus aureus</b></td><td class="num">1.110</td></tr>
                <tr><td>8</td><td><b>bisfenolo a</b></td><td class="num">1.038</td></tr>
                <tr><td>9</td><td><b>chelab</b></td><td class="num">825</td></tr>
                <tr><td>10</td><td><b>merieux nutrisciences</b></td><td class="num">761</td></tr>
              </tbody>
            </table>

            <table class="data-table" style="font-size:10.5px;">
              <thead>
                <tr>
                  <th style="width:22px;">#</th>
                  <th>Keyword / Query di Ricerca</th>
                  <th class="num">Impression</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>11</td><td><b>pomodori salmonella</b></td><td class="num">756</td></tr>
                <tr><td>12</td><td><b>rasff</b></td><td class="num">728</td></tr>
                <tr><td>13</td><td><b>merieux</b></td><td class="num">687</td></tr>
                <tr><td>14</td><td><b>pmc</b></td><td class="num">687</td></tr>
                <tr><td>15</td><td><b>frutta a guscio</b></td><td class="num">685</td></tr>
                <tr><td>16</td><td><b>salmonella pomodorini</b></td><td class="num">656</td></tr>
                <tr><td>17</td><td><b>chelab resana</b></td><td class="num">649</td></tr>
                <tr><td>18</td><td><b>ergot</b></td><td class="num">607</td></tr>
                <tr><td>19</td><td><b>inaz merieux</b></td><td class="num">524</td></tr>
                <tr><td>20</td><td><b>nitrosammine</b></td><td class="num">470</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="comm-box drag-block" style="font-size:11.5px;" draggable="false">
          <strong>Search Intent &amp; Posizionamento:</strong> A novembre crescono le query su <em>halal (+35.9%)</em>, <em>microplastiche (+17.8%)</em>, <em>pmc (+46.2%)</em> e <em>salmonella pomodori (+194.7%)</em>, oltre a nuovi picchi informazionali su <em>staphylococcus aureus (1.110)</em>. Le query di brand (<em>merieux</em>, <em>merieux nutrisciences</em>, <em>chelab resana</em>) generano <strong>881 clic organici</strong> con CTR dal 19.6% al 36.1%.
        </div>
      </div>

${footerBand(12)}
    </div>

    <!-- ==================== SLIDE 13: RECAP & CONCLUSION ==================== -->
    <div class="page" id="slide-13">
${headerBand('RECAP &amp; CONCLUSION', 'Sintesi Strategica dei Risultati Digitali &amp; Prossime Azioni (Novembre 2026)', 'STRATEGIC REVIEW')}

      <div class="page-content" id="page-content-13">
        <!-- Key Takeaways Card -->
        <div class="card card-hero drag-block" style="padding: 13px 16px;" draggable="false">
          <div style="font-size:12px; font-weight:800; color:var(--color-primary); margin-bottom:8px;">KEY TAKEAWAYS DI NOVEMBRE 2026</div>
          <div style="display:flex; flex-direction:column; gap:8px; font-size:11.5px; line-height:1.45; color:#2c4058;">
            <div>• <strong>Traffico web &amp; Formazione in forte espansione:</strong> Sul segmento <code>/it/</code> depurato, il portale raggiunge <strong>18.128 visite (+57.84%)</strong> e <strong>29.885 pagine viste (+32.97%)</strong>, trainato dalle campagne DEM e dal calendario corsi MxNS Training (8.448 hit).</div>
            <div>• <strong>Exploit clic Email Marketing (+216.7%):</strong> Con <strong>99.209 email consegnate</strong> e <strong>15.376 aperture uniche</strong>, i clic unici triplicano a <strong>2.553</strong> grazie a webinar verticali (LCA, E&amp;L) e fiere (Marca).</div>
            <div>• <strong>LinkedIn trainato da Fiere &amp; Expert Partners:</strong> Ottimo engagement su <em>Making Cosmetics</em> (7.255 imp), <em>Ecomondo</em> (5.304 imp, 56.6% eng) e <em>FiEurope</em> (3.451 imp); la pagina <strong>Expert Partners</strong> cresce del <strong>+25.8%</strong> su LinkedIn (13.349 imp) e del <strong>+20.2%</strong> sul web (560 vis.).</div>
            <div>• <strong>Lead Generation &amp; E-Commerce solidi:</strong> <strong>91 moduli contatto qualificati</strong> (499 cumulati Lug–Nov), 293 visite convertite su Matomo e <strong>€1.472,54 di fatturato su Mxns Shop</strong> (90 ordini YTD).</div>
          </div>
        </div>

        <!-- Next Steps Card -->
        <div class="card card-green drag-block" style="padding: 13px 16px;" draggable="false">
          <div style="font-size:12px; font-weight:800; color:var(--color-primary); margin-bottom:8px;">NEXT STEPS &amp; PRIORITÀ OPERATIVE (DICEMBRE 2026)</div>
          <div style="display:flex; flex-direction:column; gap:8px; font-size:11.5px; line-height:1.45; color:#2c4058;">
            <div>1. <strong>Follow-up post-fiere &amp; chiusura Q4:</strong> Capitalizzare i contatti raccolti a <em>Ecomondo</em>, <em>FiEurope</em> e <em>Making Cosmetics</em> con campagne DEM mirate su Packaging PPWR, Food Contact e PFAS.</div>
            <div>2. <strong>Ottimizzazione SEO &amp; CTR su query ad alto volume:</strong> Migliorare meta-title e CTA sui contenuti ad alta visibilità informazionale (<em>thc</em>, <em>halal</em>, <em>microplastiche</em>, <em>staphylococcus aureus</em>) per incrementare il CTR organico.</div>
            <div>3. <strong>Pulizia tracciamento Matomo:</strong> Applicare un filtro di esclusione sugli URL tecnici/bot (<code>api.aws.parking.godaddy.com</code>) per stabilizzare il bounce rate reale del segmento Italia.</div>
          </div>
        </div>

        <!-- Closing Contact Box -->
        <div class="card card-navy drag-block" style="padding: 12px 18px; text-align:center;" draggable="false">
          <div style="font-size:13px; font-weight:800; color:var(--color-primary);">Mérieux NutriSciences Italia • Digital Marketing Intelligence</div>
          <div style="font-size:11px; color:#556980; margin-top:3px;">Per ulteriori approfondimenti o estrazioni personalizzate:</div>
          <a href="mailto:marketing-italy@mxns.com" style="font-size:15px; font-weight:800; color:var(--color-cyan); text-decoration:none; margin-top:2px; display:inline-block;">
            marketing-italy@mxns.com
          </a>
        </div>
      </div>

${footerBand(13)}
    </div>

    <!-- ==================== SLIDE 14: RETROCOPERTINA ==================== -->
    <div class="page page-cover drag-block" id="slide-14" draggable="false">
      ${novCoverSvg}
    </div>

  </div>

${tailHtml}`;

const finalHtml = headHtml + '\n' + bodyHtml;
fs.writeFileSync(outHtmlPath, finalHtml, 'utf8');
console.log('Saved November HTML:', outHtmlPath, 'bytes:', Buffer.byteLength(finalHtml));

// Render PDF via headless Chrome
const fileUri = 'file:///' + outHtmlPath.replace(/\\/g, '/');
const cmd = `"${chromePath}" --headless=new --disable-gpu --allow-file-access-from-files --no-pdf-header-footer --print-to-pdf="${outPdfPath}" "${fileUri}"`;
console.log('Rendering PDF via Chrome...');
execSync(cmd);

const pdfBytes = fs.readFileSync(outPdfPath, 'latin1');
const pageMatches = pdfBytes.match(/\/Type\s*\/Page\b/g);
console.log('Generated November PDF:', outPdfPath, 'pages:', pageMatches ? pageMatches.length : 0);
