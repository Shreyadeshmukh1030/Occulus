/**
 * Occulus — Clinical Charting Engine
 * Native SVG & Canvas Interactive Medical Visualizations
 * High-precision ophthalmology metrics and distribution rendering
 */

const RetinaCharts = {
  // Activity Timeline Line/Area Chart with dynamic live data support
  renderActivityChart(containerId, seriesData) {
    const el = document.getElementById(containerId);
    if (!el) return;

    let data = [];
    let labels = [];

    if (seriesData && Array.isArray(seriesData) && seriesData.length > 0) {
      if (typeof seriesData[0] === 'object' && seriesData[0] !== null) {
        data = seriesData.map(item => item.count !== undefined ? Number(item.count) : (item.val || 0));
        labels = seriesData.map(item => {
          if (item.day) {
            // E.g. "2026-10-28" -> "Oct 28"
            const parts = item.day.split('-');
            if (parts.length === 3) {
              const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
              const mIdx = parseInt(parts[1], 10) - 1;
              return `${monthNames[mIdx] || parts[1]} ${parseInt(parts[2], 10)}`;
            }
            return item.day;
          }
          return item.label || '';
        });
      } else {
        data = seriesData.map(Number);
        labels = data.map((_, i) => `D${i + 1}`);
      }
    }

    // Default 7-day fallback if empty
    if (data.length === 0) {
      data = [18, 24, 21, 35, 29, 44, 38];
      labels = ["Oct 22", "Oct 23", "Oct 24", "Oct 25", "Oct 26", "Oct 27", "Oct 28"];
    }

    const maxVal = Math.max(...data, 10);
    const max = Math.ceil(maxVal * 1.25);
    const w = el.clientWidth || 560;
    const h = 200;
    const padX = 42;
    const padY = 28;

    const points = data.map((val, i) => {
      const x = padX + (i / Math.max(1, data.length - 1)) * (w - padX * 2);
      const y = h - padY - (val / max) * (h - padY * 2);
      return { x, y, val, label: labels[i] };
    });

    let pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const mx = (p0.x + p1.x) / 2;
      pathD += ` C ${mx} ${p0.y}, ${mx} ${p1.y}, ${p1.x} ${p1.y}`;
    }

    const areaD = `${pathD} L ${points[points.length - 1].x} ${h - padY} L ${points[0].x} ${h - padY} Z`;

    const dotsSvg = points.map(p => `
      <g class="chart-point-group" tabindex="0">
        <circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#3E2ED1" stroke="#FFFFFF" stroke-width="2.5" style="transition: transform 0.15s ease, r 0.15s ease; cursor: pointer;">
          <title>${p.label}: ${p.val} Screenings Ingested</title>
        </circle>
        <circle cx="${p.x}" cy="${p.y}" r="8" fill="rgba(62, 46, 209, 0.12)" class="chart-pulse-ring"/>
      </g>
    `).join('');

    const axisSvg = labels.map((l, i) => {
      const x = padX + (i / Math.max(1, data.length - 1)) * (w - padX * 2);
      return `<text x="${x}" y="${h - 8}" font-size="10.5" fill="#64748B" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="600">${l}</text>`;
    }).join('');

    const gridLines = [
      { y: padY, label: `${max}` },
      { y: padY + (h - padY * 2) / 2, label: `${Math.round(max / 2)}` },
      { y: h - padY, label: "0" }
    ].map(g => `
      <g>
        <line x1="${padX}" y1="${g.y}" x2="${w - padX}" y2="${g.y}" stroke="#E2E8F0" stroke-width="1" stroke-dasharray="${g.y === h - padY ? 'none' : '3 3'}"/>
        <text x="${padX - 8}" y="${g.y + 3}" font-size="9.5" fill="#94A3B8" text-anchor="end" font-weight="500">${g.label}</text>
      </g>
    `).join('');

    el.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" style="width: 100%; height: 100%; overflow: visible;" role="img" aria-label="Screening ingestion volume trend line chart">
        <defs>
          <linearGradient id="clinicalAreaGrad_${containerId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#6154D9" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#3E2ED1" stop-opacity="0.01"/>
          </linearGradient>
        </defs>
        ${gridLines}
        <path d="${areaD}" fill="url(#clinicalAreaGrad_${containerId})"/>
        <path d="${pathD}" fill="none" stroke="#3E2ED1" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round"/>
        ${dotsSvg}
        ${axisSvg}
      </svg>
    `;
  },

  // Longitudinal Patient Health Trend Chart
  renderTrendChart(containerId, series) {
    const el = document.getElementById(containerId);
    if (!el) return;

    const data = series || [
      { date: "Jun 2026", score: 61 },
      { date: "Jul 2026", score: 68 },
      { date: "Aug 2026", score: 79 },
      { date: "Sep 2026", score: 93 }
    ];

    const w = el.clientWidth || 540;
    const h = 220;
    const padX = 50;
    const padY = 30;

    const points = data.map((d, i) => {
      const x = padX + (i / Math.max(1, data.length - 1)) * (w - padX * 2);
      const y = h - padY - (d.score / 100) * (h - padY * 2);
      return { x, y, score: d.score, date: d.date };
    });

    let pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const mx = (p0.x + p1.x) / 2;
      pathD += ` C ${mx} ${p0.y}, ${mx} ${p1.y}, ${p1.x} ${p1.y}`;
    }

    const dotsSvg = points.map(p => `
      <g>
        <circle cx="${p.x}" cy="${p.y}" r="5.5" fill="#DC2626" stroke="#FFFFFF" stroke-width="2.5"/>
        <text x="${p.x}" y="${p.y - 12}" font-size="11" font-weight="700" fill="#0F172A" text-anchor="middle">${p.score}%</text>
        <text x="${p.x}" y="${h - 8}" font-size="11" fill="#64748B" text-anchor="middle" font-weight="500">${p.date}</text>
      </g>
    `).join('');

    el.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" style="width: 100%; height: 100%;">
        <!-- Clinical Threshold guide at 50% -->
        <line x1="${padX}" y1="${h/2}" x2="${w - padX}" y2="${h/2}" stroke="#F59E0B" stroke-dasharray="4 4" stroke-width="1.5"/>
        <text x="${w - padX}" y="${h/2 - 6}" font-size="9" font-weight="600" fill="#F59E0B" text-anchor="end">Detection Threshold (50%)</text>
        
        <path d="${pathD}" fill="none" stroke="#DC2626" stroke-width="3" stroke-linecap="round"/>
        ${dotsSvg}
      </svg>
    `;
  },

  // Disease Prevalence Bars with live database counts support
  renderDistributionBars(containerId, conditionCounts, totalCount) {
    const el = document.getElementById(containerId);
    if (!el) return;

    let items = [];

    if (conditionCounts && typeof conditionCounts === 'object') {
      const total = totalCount || Object.values(conditionCounts).reduce((a, b) => a + (Number(b) || 0), 0) || 125;
      
      const config = [
        { key: "Diabetes", name: "Diabetic Retinopathy", color: "#DC2626" },
        { key: "Glaucoma", name: "Glaucoma Suspicion", color: "#D97706" },
        { key: "Cataract", name: "Cataract", color: "#7C3AED" },
        { key: "AMD", name: "Age-Related Macular Degeneration", color: "#DB2777" },
        { key: "Hypertension", name: "Hypertensive Retinopathy", color: "#6154D9" }
      ];

      items = config.map(cfg => {
        const count = conditionCounts[cfg.key] || 0;
        const pct = total > 0 ? ((count / total) * 100).toFixed(1) : 0;
        return {
          name: cfg.name,
          count: count,
          pct: parseFloat(pct),
          color: cfg.color
        };
      });
    }

    if (items.length === 0) {
      items = [
        { name: "Diabetic Retinopathy", pct: 37.5, color: "#DC2626", count: 48 },
        { name: "Glaucoma Suspicion", pct: 21.8, color: "#D97706", count: 28 },
        { name: "Cataract", pct: 18.7, color: "#7C3AED", count: 24 },
        { name: "Age-Related Macular Degeneration", pct: 14.8, color: "#DB2777", count: 19 },
        { name: "Hypertensive Retinopathy", pct: 10.9, color: "#6154D9", count: 14 }
      ];
    }

    // Sort descending by percentage
    items.sort((a, b) => b.pct - a.pct);

    el.innerHTML = items.map(item => `
      <div style="margin-bottom: 0.95rem;">
        <div style="display: flex; justify-content: space-between; align-items: baseline; font-size: 0.8rem; font-weight: 600; margin-bottom: 0.35rem;">
          <span style="color: #1E293B; display: flex; align-items: center; gap: 6px;">
            <span style="width: 8px; height: 8px; border-radius: 50%; background: ${item.color}; display: inline-block;"></span>
            ${item.name}
          </span>
          <span style="color: #64748B; font-size: 0.76rem; font-family: monospace;">
            <strong style="color: #0F172A;">${item.count}</strong> cases &bull; ${item.pct}%
          </span>
        </div>
        <div style="width: 100%; height: 7px; background: #F1F5F9; border-radius: 999px; overflow: hidden;">
          <div style="width: ${Math.min(100, item.pct * 2)}%; height: 100%; background: ${item.color}; border-radius: 999px; transition: width 0.4s ease;"></div>
        </div>
      </div>
    `).join('');
  }
};
