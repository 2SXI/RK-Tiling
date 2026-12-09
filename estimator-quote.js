/* R & K Hardware — estimator quotation request (PDF + WhatsApp)
   Reads figures from window.RKEstimator (main.js); never shows prices. */
(function () {
  'use strict';

  var COMPANY = {
    name: 'R & K Hardware and Construction Co.',
    legal: 'Leghorn Investments',
    address: '15 Walsall Road, Bulawayo, Zimbabwe',
    phone: '+263 78 161 8194',
    email: 'rkhardware2013@gmail.com',
    whatsapp: '263781618194'
  };
  var WA_MESSAGE = 'Hi, I\u2019ve completed the estimator and would like a quotation. Please see the attached requirements.';
  var LOGO_SRC = 'images/rk-hardware-logo-512.png';

  var form = document.getElementById('qrForm');
  if (!form || !window.RKEstimator) return;

  var $ = function (id) { return document.getElementById(id); };
  var genBtn = $('qrGenerate'), hint = $('qrHint'), errEl = $('qrError');
  var review = $('qrReview'), summary = $('qrSummary');
  var dlBtn = $('qrDownload'), waBtn = $('qrWhatsApp'), editBtn = $('qrEdit');
  var steps = document.querySelectorAll('.qr-step');

  var current = null;   // snapshot used for the review, PDF and WhatsApp
  var logoData = null;

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) { return (Math.round(n * 100) / 100).toFixed(2); }
  function hasData() { var d = window.RKEstimator.get(); return !!(d.floor || d.wall); }
  function plural(n, w) { return n + ' ' + (n === 1 ? w : (w === 'box' ? 'boxes' : w + 's')); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function makeRef(d) {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = '';
    for (var i = 0; i < 4; i++) r += chars.charAt(Math.floor(Math.random() * chars.length));
    return 'RK-' + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + r;
  }
  function niceDate(d) {
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function setStep(n) {
    steps.forEach(function (s) {
      var k = +s.dataset.step;
      s.classList.toggle('is-active', k === n);
      s.classList.toggle('is-done', k < n);
    });
  }

  function syncState() {
    var ok = hasData();
    genBtn.disabled = !ok;
    hint.hidden = ok;
    if (!review.hidden) {
      // Estimate changed after review was generated: send the customer back to regenerate
      review.hidden = true; form.hidden = false; current = null;
    }
    setStep(ok ? 2 : 1);
  }
  document.addEventListener('rk:estimate-change', syncState);
  syncState();

  /* ---------- material line items (no prices) ---------- */
  function materialRows(d) {
    var rows = [];
    if (d.floor) {
      var f = d.floor;
      rows.push(['Floor tiles', f.tileSize, plural(f.packs, 'pack'), '(' + f.pieces + ' pcs, ' + f.tiles + ' m\u00b2 incl. 10% waste)']);
      rows.push(['Tile adhesive (floor)', '20 kg bag', plural(f.adhesive, 'bag'), '']);
      rows.push(['Grout (floor)', '5 kg pack', plural(f.grout, 'pack'), '']);
      rows.push(['Bonding liquid (floor)', 'Litres', f.bonding + ' litres', '']);
    }
    if (d.wall) {
      var w = d.wall;
      rows.push(['Wall tiles', 'Box covers ' + w.boxM2 + ' m\u00b2', plural(w.boxes, 'box'), '(' + w.tiles + ' m\u00b2 incl. 10% waste)']);
      rows.push(['Tile adhesive (wall)', '20 kg bag', plural(w.adhesive, 'bag'), '']);
      rows.push(['Grout (wall)', '5 kg pack', plural(w.grout, 'pack'), '']);
      rows.push(['Bonding liquid (wall)', 'Litres', w.bonding + ' litres', '']);
    }
    return rows;
  }
  function measureRows(d) {
    var rows = [];
    if (d.floor) d.floor.rooms.forEach(function (r) {
      rows.push(['Floor', r.label, 'W ' + fmt(r.a) + ' m \u00d7 L ' + fmt(r.b) + ' m', fmt(r.area) + ' m\u00b2']);
    });
    if (d.wall) d.wall.rooms.forEach(function (r) {
      rows.push(['Wall', r.label, 'H ' + fmt(r.a) + ' m \u00d7 L ' + fmt(r.b) + ' m', fmt(r.area) + ' m\u00b2']);
    });
    return rows;
  }

  /* ---------- step 2 → 3: build review ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errEl.hidden = true;
    var name = $('qrName'), phone = $('qrPhone'), email = $('qrEmail');
    var bad = null;
    [name, phone, email].forEach(function (i) { i.removeAttribute('aria-invalid'); });
    if (!hasData()) bad = [null, 'Please enter at least one room or wall area in the estimator above.'];
    else if (!name.value.trim()) bad = [name, 'Please enter your name.'];
    else if (phone.value.replace(/\D/g, '').length < 7) bad = [phone, 'Please enter a valid phone or WhatsApp number.'];
    else if (email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) bad = [email, 'Please check your email address.'];
    if (bad) {
      errEl.textContent = bad[1]; errEl.hidden = false;
      if (bad[0]) { bad[0].setAttribute('aria-invalid', 'true'); bad[0].focus(); }
      return;
    }

    var now = new Date();
    current = {
      ref: makeRef(now),
      date: now,
      customer: {
        name: name.value.trim(),
        phone: phone.value.trim(),
        email: email.value.trim(),
        location: $('qrLocation').value.trim(),
        service: $('qrService').value,
        timing: $('qrTiming').value,
        notes: $('qrNotes').value.trim()
      },
      data: window.RKEstimator.get()
    };
    renderReview(current);
    form.hidden = true;
    review.hidden = false;
    setStep(3);
    review.focus({ preventScroll: true });
    review.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  editBtn.addEventListener('click', function () {
    review.hidden = true; form.hidden = false; setStep(2);
    $('qrName').focus();
  });

  function dlRow(label, val) {
    return val ? '<div><dt>' + esc(label) + '</dt><dd>' + esc(val) + '</dd></div>' : '';
  }
  function table(head, rows, numCols) {
    var h = '<div class="qr-table-wrap"><table class="qr-table"><thead><tr>';
    head.forEach(function (c, i) { h += '<th' + (numCols.indexOf(i) > -1 ? ' class="num"' : '') + '>' + esc(c) + '</th>'; });
    h += '</tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr>';
      r.forEach(function (c, i) { h += '<td' + (numCols.indexOf(i) > -1 ? ' class="num"' : '') + '>' + esc(c) + '</td>'; });
      h += '</tr>';
    });
    return h + '</tbody></table></div>';
  }

  function renderReview(q) {
    $('qrRef').textContent = q.ref;
    $('qrDate').textContent = niceDate(q.date);
    var c = q.customer, d = q.data;
    var areas = [];
    if (d.floor) areas.push('Floor: ' + fmt(d.floor.area) + ' m\u00b2');
    if (d.wall) areas.push('Wall: ' + fmt(d.wall.area) + ' m\u00b2');
    var mats = materialRows(d).map(function (r) { return [r[0], r[2], r[1] + (r[3] ? ' ' + r[3] : '')]; });

    summary.innerHTML =
      '<section class="qr-sec"><h3>Customer details</h3><dl class="qr-dl">' +
        dlRow('Name', c.name) + dlRow('Phone / WhatsApp', c.phone) + dlRow('Email', c.email) +
        dlRow('Site location', c.location) + dlRow('Service', c.service) + dlRow('Timing', c.timing) +
      '</dl></section>' +
      '<section class="qr-sec"><h3>Dimensions entered</h3>' +
        table(['Area', 'Dimensions', 'Size'], measureRows(d).map(function (r) { return [r[0] + ' \u00b7 ' + r[1], r[2], r[3]]; }), [2]) +
        '<p class="qr-hint">Total ' + esc(areas.join(' \u00b7 ')) + '</p></section>' +
      '<section class="qr-sec"><h3>Materials &amp; quantities</h3>' +
        table(['Item', 'Quantity', 'Specification'], mats, [1]) + '</section>' +
      (c.notes ? '<section class="qr-sec"><h3>Notes</h3><p>' + esc(c.notes) + '</p></section>' : '') +
      '<p class="qr-hint">No prices are shown. R &amp; K Hardware will reply with an official quotation at current prices.</p>';
  }

  /* ---------- logo (loaded once, as data URL) ---------- */
  function loadLogo() {
    if (logoData !== null) return Promise.resolve(logoData);
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        try {
          var cv = document.createElement('canvas');
          cv.width = img.naturalWidth; cv.height = img.naturalHeight;
          cv.getContext('2d').drawImage(img, 0, 0);
          logoData = cv.toDataURL('image/png');
        } catch (e) { logoData = false; } // e.g. opened from file:// — fall back to text header
        resolve(logoData);
      };
      img.onerror = function () { logoData = false; resolve(false); };
      img.src = LOGO_SRC;
    });
  }

  /* ---------- PDF ---------- */
  function buildPdf(q, logo) {
    var JsPDF = window.jspdf && window.jspdf.jsPDF;
    var doc = new JsPDF({ unit: 'mm', format: 'a4' });
    var W = 210, M = 16;
    // Standard PDF fonts can't draw superscript 2, so write square metres as "sq m" throughout
    var rawText = doc.text;
    var sq = function (t) { return typeof t === 'string' ? t.replace(/m\u00b2/g, 'sq m') : Array.isArray(t) ? t.map(sq) : t; };
    doc.text = function (t) { var a = Array.prototype.slice.call(arguments); a[0] = sq(t); return rawText.apply(doc, a); };
    var red = [195, 31, 38], ink = [26, 25, 24], steel = [91, 91, 88], paper = [242, 239, 232], line = [216, 210, 196];

    // Header band
    doc.setFillColor(26, 25, 24); doc.rect(0, 0, W, 38, 'F');
    doc.setFillColor(red[0], red[1], red[2]); doc.rect(0, 38, W, 1.6, 'F');
    var tx = M;
    if (logo) { doc.addImage(logo, 'PNG', M - 4, 1, 36, 36); tx = M + 36; }
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
    doc.text(COMPANY.name, tx, 15);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(220, 218, 212);
    doc.text(COMPANY.address, tx, 21.5);
    doc.text('Tel / WhatsApp ' + COMPANY.phone + '   \u2022   ' + COMPANY.email, tx, 26.5);
    doc.text('A division of ' + COMPANY.legal, tx, 31.5);

    // Title + meta
    var y = 52;
    doc.setTextColor(ink[0], ink[1], ink[2]);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(18);
    doc.text('Quotation Request', M, y);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(steel[0], steel[1], steel[2]);
    doc.text('Tiling materials estimate \u2014 for pricing by R & K Hardware', M, y + 6);

    doc.setFontSize(9);
    var metaX = W - M;
    doc.text('Reference', metaX - 50, y - 6); doc.text('Date', metaX - 50, y + 2);
    doc.setFont('helvetica', 'bold'); doc.setTextColor(ink[0], ink[1], ink[2]);
    doc.text(q.ref, metaX, y - 6, { align: 'right' });
    doc.text(niceDate(q.date), metaX, y + 2, { align: 'right' });

    y += 14;
    function section(title) {
      if (y > 260) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(red[0], red[1], red[2]);
      doc.text(title.toUpperCase(), M, y);
      doc.setDrawColor(line[0], line[1], line[2]); doc.setLineWidth(0.3); doc.line(M, y + 2, W - M, y + 2);
      y += 5;
    }
    var tableBase = {
      margin: { left: M, right: M },
      styles: { font: 'helvetica', fontSize: 9.5, cellPadding: 2.1, textColor: ink, lineColor: line, lineWidth: 0.2 },
      headStyles: { fillColor: paper, textColor: steel, fontStyle: 'bold', fontSize: 8.5 },
      alternateRowStyles: { fillColor: [250, 248, 243] }
    };
    function tbl(opts) {
      var own = opts.didParseCell;
      doc.autoTable(Object.assign({}, tableBase, opts, { startY: y, didParseCell: function (h) {
        h.cell.text = sq(h.cell.text);               // before widths are measured
        if (h.column.index === 3 && h.section === 'foot') h.cell.styles.halign = 'right';
        if (own) own(h);
      } }));
      y = doc.lastAutoTable.finalY + 9;
    }

    // Customer details (two-column key/value)
    var c = q.customer;
    section('Customer details');
    var kv = [['Name', c.name], ['Phone / WhatsApp', c.phone], ['Email', c.email || '\u2014'],
              ['Site location', c.location || '\u2014'], ['Service required', c.service], ['Timing', c.timing]];
    var body = [];
    for (var i = 0; i < kv.length; i += 2) body.push([kv[i][0], kv[i][1], kv[i + 1][0], kv[i + 1][1]]);
    tbl({
      body: body, theme: 'plain',
      styles: Object.assign({}, tableBase.styles, { lineWidth: 0 }),
      columnStyles: { 0: { textColor: steel, cellWidth: 32, fontSize: 8.5 }, 1: { fontStyle: 'bold', cellWidth: 57 },
                      2: { textColor: steel, cellWidth: 32, fontSize: 8.5 }, 3: { fontStyle: 'bold' } }
    });

    // Dimensions
    var d = q.data;
    section('Dimensions entered');
    var dimFoot = [];
    if (d.floor) dimFoot.push(['', 'Total floor area', '', fmt(d.floor.area) + ' m\u00b2']);
    if (d.wall) dimFoot.push(['', 'Total wall area', '', fmt(d.wall.area) + ' m\u00b2']);
    tbl({
      head: [['Type', 'Area', 'Dimensions', 'Size']],
      body: measureRows(d), foot: dimFoot,
      footStyles: { fillColor: [255, 255, 255], textColor: ink, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 22 }, 3: { halign: 'right', cellWidth: 30 } },
      didParseCell: function (h) { if (h.column.index === 3 && h.section === 'head') h.cell.styles.halign = 'right'; }
    });

    // Materials
    section('Materials & quantities required');
    tbl({
      head: [['#', 'Item', 'Specification', 'Quantity', 'Notes']],
      body: materialRows(d).map(function (r, k) { return [k + 1].concat(r); }),
      columnStyles: { 0: { cellWidth: 9, halign: 'center' }, 1: { fontStyle: 'bold', cellWidth: 44 },
                      3: { halign: 'right', fontStyle: 'bold', cellWidth: 26 }, 4: { textColor: steel, fontSize: 8.5 } },
      didParseCell: function (h) { if (h.column.index === 3 && h.section === 'head') h.cell.styles.halign = 'right'; }
    });

    // Specifications / assumptions
    section('Specifications & assumptions');
    var specs = [
      'Quantities include a 10% waste allowance on tiled areas for cuts and breakage, rounded up to whole packs/boxes.',
      'Tile adhesive: 1 \u00d7 20 kg bag per 2.2 m\u00b2. Grout: 1 \u00d7 5 kg pack per 20 m\u00b2. Bonding liquid: 0.25 L per m\u00b2.'
    ];
    if (d.floor) specs.push('Floor tile size selected: ' + d.floor.tileSize + '.');
    if (d.wall) specs.push('Wall tiles are supplied in boxes covering ' + d.wall.boxM2 + ' m\u00b2 each.');
    if (c.notes) specs.push('Customer notes: ' + c.notes);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.2); doc.setTextColor(ink[0], ink[1], ink[2]);
    specs.forEach(function (s) {
      var lines = doc.splitTextToSize(sq(s), W - 2 * M - 5);
      if (y + lines.length * 4.6 > 270) { doc.addPage(); y = 20; }
      doc.setTextColor(red[0], red[1], red[2]); doc.text('\u2022', M, y);
      doc.setTextColor(ink[0], ink[1], ink[2]); doc.text(lines, M + 5, y);
      y += lines.length * 4.6 + 1.5;
    });

    // Pricing notice box
    y += 4;
    if (y > 250) { doc.addPage(); y = 20; }
    doc.setFillColor(paper[0], paper[1], paper[2]); doc.setDrawColor(red[0], red[1], red[2]);
    doc.setLineWidth(0.8); doc.rect(M, y, W - 2 * M, 20, 'F'); doc.line(M, y, M, y + 20);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(ink[0], ink[1], ink[2]);
    doc.text('This is a request for quotation \u2014 not a priced quote.', M + 5, y + 7.5);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8); doc.setTextColor(steel[0], steel[1], steel[2]);
    doc.text(doc.splitTextToSize('R & K Hardware will confirm stock and reply with an official quotation at current prices. Please quote reference ' + q.ref + ' in all correspondence.', W - 2 * M - 10), M + 5, y + 12.5);

    // Footer on every page
    var pages = doc.getNumberOfPages();
    for (var p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setDrawColor(line[0], line[1], line[2]); doc.setLineWidth(0.3); doc.line(M, 284, W - M, 284);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); doc.setTextColor(steel[0], steel[1], steel[2]);
      doc.text(COMPANY.name + '  \u2022  ' + COMPANY.phone + '  \u2022  ' + COMPANY.email, M, 289);
      doc.text(q.ref + '  \u2022  Page ' + p + ' of ' + pages, W - M, 289, { align: 'right' });
    }

    doc.setProperties({ title: 'Quotation Request ' + q.ref, author: q.customer.name, creator: COMPANY.name, subject: 'Tiling materials quotation request' });
    return doc;
  }

  function fileName(q) { return 'RK-Hardware-Quotation-Request-' + q.ref + '.pdf'; }

  // Built synchronously (logo is preloaded) so share/download/window.open keep the click's user gesture
  function makePdf() {
    if (!(window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API.autoTable)) throw new Error('lib');
    return buildPdf(current, logoData || null);
  }
  loadLogo();

  function failMsg() {
    alertInline('Sorry, the PDF couldn\u2019t be created. Please check your connection and try again, or use \u201cSend via WhatsApp\u201d.');
  }
  function alertInline(msg) {
    var n = $('qrWaNote'); n.textContent = msg; n.style.color = 'var(--red)';
  }

  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  dlBtn.addEventListener('click', function () {
    if (!current) return;
    try { saveBlob(makePdf().output('blob'), fileName(current)); }
    catch (e) { failMsg(); }
  });

  /* ---------- WhatsApp ---------- */
  function textSummary(q) {
    var d = q.data, c = q.customer;
    var t = WA_MESSAGE + '\n\nRef: ' + q.ref + '\nName: ' + c.name + '\nPhone: ' + c.phone;
    if (c.location) t += '\nLocation: ' + c.location;
    t += '\nService: ' + c.service + '\n\nItems:';
    materialRows(d).forEach(function (r) { t += '\n- ' + r[0] + ': ' + r[2]; });
    return t;
  }

  function openWa(url) {
    var w = window.open(url, '_blank', 'noopener');
    if (!w) window.location.href = url;
  }

  waBtn.addEventListener('click', function () {
    if (!current) return;
    var q = current;
    var waUrl = 'https://wa.me/' + COMPANY.whatsapp + '?text=' + encodeURIComponent(textSummary(q));
    var blob;
    try { blob = makePdf().output('blob'); }
    catch (e) { openWa(waUrl); return; } // PDF library unavailable: still send the request as text

    var file = null;
    try { file = new File([blob], fileName(q), { type: 'application/pdf' }); } catch (e) {}
    var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (touch && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      // Phones: share sheet with the PDF attached; customer picks WhatsApp
      navigator.share({ files: [file], title: 'Quotation request ' + q.ref, text: WA_MESSAGE })
        .catch(function (err) {
          if (err && err.name === 'AbortError') return; // customer closed the share sheet
          saveBlob(blob, fileName(q)); window.location.href = waUrl;
        });
      return;
    }
    // Desktop: download the PDF, then open WhatsApp with the message pre-filled
    saveBlob(blob, fileName(q));
    openWa(waUrl);
  });
})();
