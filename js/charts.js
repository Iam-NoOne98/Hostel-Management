/* ==========================================================================
   HostelPortal — Lightweight Pure-SVG Chart Renderers
   Zero external chart dependencies. Crisp at any DPI & responsive via viewBox.
   ========================================================================== */
(function (window) {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Grouped vertical bar chart (e.g., Resolved vs Open by category)
   * items: [{ label, primary, secondary }]
   */
  function renderGroupedBars(container, items, opts) {
    if (!container) return;
    opts = opts || {};
    var colorA = opts.colorA || '#D9F36A';
    var colorB = opts.colorB || '#C9B1F0';
    var maxVal = 1;
    items.forEach(function (it) {
      if (it.primary > maxVal) maxVal = it.primary;
      if (it.secondary > maxVal) maxVal = it.secondary;
    });
    var w = 640;
    var h = 230;
    var padX = 28;
    var padTop = 18;
    var padBot = 36;
    var plotH = h - padTop - padBot;
    var step = (w - padX * 2) / Math.max(items.length, 1);

    var grid = '';
    for (var g = 0; g <= 3; g++) {
      var gy = padTop + (plotH / 3) * g;
      grid += '<line x1="' + padX + '" y1="' + gy.toFixed(1) + '" x2="' + (w - padX) + '" y2="' + gy.toFixed(1) + '" stroke="var(--chart-grid)" stroke-width="1"/>';
    }

    var bars = items.map(function (it, idx) {
      var cx = padX + step * idx + step / 2;
      var bw = Math.min(20, step * 0.24);
      var h1 = (it.primary / maxVal) * plotH;
      var h2 = (it.secondary / maxVal) * plotH;
      var y1 = padTop + plotH - h1;
      var y2 = padTop + plotH - h2;
      var label = it.label.length > 10 ? it.label.slice(0, 9) + '…' : it.label;
      return (
        '<g>' +
          '<rect x="' + (cx - bw - 3).toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + bw + '" height="' + Math.max(h1, 2).toFixed(1) + '" rx="6" fill="' + colorA + '"><title>' + esc(it.label) + ' Resolved: ' + it.primary + '</title></rect>' +
          '<rect x="' + (cx + 3).toFixed(1) + '" y="' + y2.toFixed(1) + '" width="' + bw + '" height="' + Math.max(h2, 2).toFixed(1) + '" rx="6" fill="' + colorB + '"><title>' + esc(it.label) + ' Open: ' + it.secondary + '</title></rect>' +
          '<text x="' + cx.toFixed(1) + '" y="' + (h - 12) + '" text-anchor="middle" fill="var(--on-surface-muted)" font-size="11.5" font-family="Instrument Sans, Segoe UI, sans-serif">' + esc(label) + '</text>' +
        '</g>'
      );
    }).join('');

    container.innerHTML =
      '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="' + esc(opts.ariaLabel || 'Grouped bar chart') + '">' +
        grid + bars +
      '</svg>';
  }

  /**
   * Donut chart with center KPI text
   * segments: [{ label, value, color }]
   */
  function renderDonut(container, segments, centerTop, centerSub, size) {
    if (!container) return;
    var s = size || 168;
    var cx = s / 2;
    var cy = s / 2;
    var r = s * 0.37;
    var stroke = s * 0.135;
    var circ = 2 * Math.PI * r;
    var total = segments.reduce(function (acc, seg) { return acc + seg.value; }, 0);

    var rings = '';
    if (total <= 0) {
      rings = '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="var(--chart-grid)" stroke-width="' + stroke + '"/>';
    } else {
      var offset = 0;
      segments.forEach(function (seg) {
        if (seg.value <= 0) return;
        var len = (seg.value / total) * circ;
        rings += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + seg.color +
          '" stroke-width="' + stroke + '" stroke-dasharray="' + len.toFixed(2) + ' ' + circ.toFixed(2) +
          '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')">' +
          '<title>' + esc(seg.label) + ': ' + seg.value + '</title></circle>';
        offset += len;
      });
    }

    container.innerHTML =
      '<svg viewBox="0 0 ' + s + ' ' + s + '" width="' + s + '" height="' + s + '" role="img" aria-label="' + esc(centerTop + ' ' + centerSub) + '">' +
        rings +
        '<text x="' + cx + '" y="' + (cy - 2) + '" text-anchor="middle" fill="var(--on-surface)" font-size="24" font-weight="700" font-family="Alata, Segoe UI, sans-serif">' + esc(centerTop) + '</text>' +
        '<text x="' + cx + '" y="' + (cy + 16) + '" text-anchor="middle" fill="var(--on-surface-muted)" font-size="11.5" font-family="Instrument Sans, Segoe UI, sans-serif">' + esc(centerSub) + '</text>' +
      '</svg>';
  }

  /**
   * Dual-series trend line chart
   */
  function renderLineTrend(container, labels, seriesA, seriesB) {
    if (!container) return;
    var w = 420;
    var h = 180;
    var padX = 28;
    var padTop = 18;
    var padBot = 30;
    var plotW = w - padX * 2;
    var plotH = h - padTop - padBot;
    var maxVal = Math.max.apply(null, seriesA.concat(seriesB, [10]));

    function buildPath(arr) {
      return arr.map(function (v, idx) {
        var x = padX + (plotW / Math.max(arr.length - 1, 1)) * idx;
        var y = padTop + plotH - (v / maxVal) * plotH;
        return (idx === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
      }).join(' ');
    }

    function buildDots(arr, color) {
      return arr.map(function (v, idx) {
        var x = padX + (plotW / Math.max(arr.length - 1, 1)) * idx;
        var y = padTop + plotH - (v / maxVal) * plotH;
        return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.6" fill="var(--surface)" stroke="' + color + '" stroke-width="2"><title>' + esc(labels[idx]) + ': ' + v + '</title></circle>';
      }).join('');
    }

    var xLabels = labels.map(function (lbl, idx) {
      var x = padX + (plotW / Math.max(labels.length - 1, 1)) * idx;
      return '<text x="' + x.toFixed(1) + '" y="' + (h - 8) + '" text-anchor="middle" fill="var(--on-surface-muted)" font-size="11" font-family="Instrument Sans, Segoe UI, sans-serif">' + esc(lbl) + '</text>';
    }).join('');

    var grid = '';
    for (var g = 0; g <= 3; g++) {
      var gy = padTop + (plotH / 3) * g;
      grid += '<line x1="' + padX + '" y1="' + gy.toFixed(1) + '" x2="' + (w - padX) + '" y2="' + gy.toFixed(1) + '" stroke="var(--chart-grid)" stroke-width="1"/>';
    }

    container.innerHTML =
      '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="Monthly complaint trends">' +
        grid +
        '<path d="' + buildPath(seriesB) + '" fill="none" stroke="#C9B1F0" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="' + buildPath(seriesA) + '" fill="none" stroke="var(--chart-line)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>' +
        buildDots(seriesB, '#9F7AEA') +
        buildDots(seriesA, 'var(--chart-line)') +
        xLabels +
      '</svg>';
  }

  /**
   * Dark SLA semi-circle gauge arc
   */
  function renderSemiGauge(container, percent) {
    if (!container) return;
    var pct = Math.max(0, Math.min(100, Math.round(percent)));
    var r = 64;
    var cx = 92;
    var cy = 86;
    var halfCirc = Math.PI * r;
    var fill = (pct / 100) * halfCirc;

    container.innerHTML =
      '<svg viewBox="0 0 184 108" width="184" height="108" role="img" aria-label="' + pct + '% resolved within target">' +
        '<path d="M ' + (cx - r) + ' ' + cy + ' A ' + r + ' ' + r + ' 0 0 1 ' + (cx + r) + ' ' + cy + '" fill="none" stroke="#3B3B40" stroke-width="18" stroke-linecap="round"/>' +
        '<path d="M ' + (cx - r) + ' ' + cy + ' A ' + r + ' ' + r + ' 0 0 1 ' + (cx + r) + ' ' + cy + '" fill="none" stroke="#D9F36A" stroke-width="18" stroke-linecap="round" stroke-dasharray="' + fill.toFixed(1) + ' ' + halfCirc.toFixed(1) + '"/>' +
        '<text x="' + cx + '" y="' + (cy - 6) + '" text-anchor="middle" fill="#FFFFFF" font-size="28" font-weight="700" font-family="Alata, Segoe UI, sans-serif">' + pct + '%</text>' +
      '</svg>';
  }

  window.HP = window.HP || {};
  window.HP.charts = {
    renderGroupedBars: renderGroupedBars,
    renderDonut: renderDonut,
    renderLineTrend: renderLineTrend,
    renderSemiGauge: renderSemiGauge
  };
})(window);
