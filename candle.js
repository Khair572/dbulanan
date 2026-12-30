/* Grafik candlestick pembayaran per minggu (Rabu–Selasa) atau per bulan. */
(function () {
  'use strict';
  var mode = 'minggu', unit = 'nominal', list = [], data = [], pilih = 11, host;
  var N = 12, NAIK = '#38BDF8', TURUN = '#FB7185';

  var css = '#candleChart .cc{background:linear-gradient(180deg,#16294d,#0c1730);border:1px solid #2b4372;border-radius:16px;padding:16px;color:#dbe7ff}' +
    '#candleChart .cc-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}' +
    '#candleChart h2{font-size:16px;font-weight:700;margin:0;color:#fff}' +
    '#candleChart select{background:#1c3260;color:#dbe7ff;border:1px solid #385690;border-radius:8px;padding:6px 8px;font-size:12px}' +
    '#candleChart svg{display:block;width:100%;margin-top:8px;touch-action:pan-y}' +
    '#candleChart text{fill:#8ea6d1;font-size:10px}' +
    '#candleChart rect.hit{cursor:pointer;fill:transparent;outline-offset:-2px}' +
    '#candleChart .cc-info{font-size:12px;line-height:1.7;margin-top:8px}' +
    '#candleChart .cc-note{font-size:11px;color:#8ea6d1;margin-top:6px}';

  function pendek(v) {
    if (v >= 1e6) return +(v / 1e6).toFixed(1) + ' jt';
    if (v >= 1e3) return +(v / 1e3).toFixed(1) + ' rb';
    return String(Math.round(v));
  }
  function nilai(v) { return unit === 'nominal' ? formatRupiah(v) : v + ' transaksi'; }

  function periode() {
    var out = [], now = new Date();
    for (var i = N - 1; i >= 0; i--) {
      var from, to;
      if (mode === 'minggu') {
        from = tambahHari(getAwalMingguIni(), -7 * i);
        to = tambahHari(from, 6);
      } else {
        from = new Date(now.getFullYear(), now.getMonth() - i, 1);
        to = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
      }
      out.push({ from: from, to: to });
    }
    return out;
  }

  function hitung() {
    return periode().map(function (p) {
      var entries = getPembayaranPeriode(list, { from: tglLokal(p.from), to: tglLokal(p.to) });
      var hari = {};
      entries.forEach(function (e) {
        var k = String(e.tanggal).slice(0, 10);
        hari[k] = (hari[k] || 0) + (unit === 'nominal' ? (e.jumlah || 0) : 1);
      });
      var v = Object.keys(hari).sort().map(function (k) { return hari[k]; }).filter(function (x) { return x > 0; });
      var f = function (d, o) { return d.toLocaleDateString('id-ID', o); };
      return {
        label: mode === 'minggu' ? f(p.from, { day: 'numeric', month: 'short' }) : f(p.from, { month: 'short' }),
        judul: mode === 'minggu'
          ? f(p.from, { day: 'numeric', month: 'short' }) + ' – ' + f(p.to, { day: 'numeric', month: 'short', year: 'numeric' })
          : f(p.from, { month: 'long', year: 'numeric' }),
        ada: v.length > 0,
        o: v[0], c: v[v.length - 1],
        h: Math.max.apply(null, v), l: Math.min.apply(null, v),
        total: v.reduce(function (a, b) { return a + b; }, 0),
        n: entries.length
      };
    });
  }

  function gambar() {
    var W = Math.max(280, host.querySelector('.cc').clientWidth - 34), H = 250;
    var kiri = 42, lebar = (W - kiri) / N;
    var maxH = Math.max.apply(null, data.map(function (d) { return d.ada ? d.h : 0; })) || 1;
    var maxT = Math.max.apply(null, data.map(function (d) { return d.total; })) || 1;
    function y(v) { return 10 + (1 - v / (maxH * 1.08)) * 150; }
    var s = '';
    for (var g = 0; g <= 4; g++) {
      var v = maxH * g / 4;
      if (unit !== 'nominal' && maxH < 4 && g % 4) continue;
      s += '<line x1="' + kiri + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#29406e"/>' +
        '<text x="' + (kiri - 6) + '" y="' + (y(v) + 3) + '" text-anchor="end">' + pendek(v) + '</text>';
    }
    s += '<text x="' + (kiri - 6) + '" y="215" text-anchor="end">Total</text>';
    data.forEach(function (d, i) {
      var x = kiri + lebar * i + lebar / 2, b = Math.min(16, lebar * .6);
      if (i === pilih) s += '<rect x="' + (x - lebar / 2) + '" y="4" width="' + lebar + '" height="224" rx="4" fill="#fff" opacity=".07"/>';
      if (d.ada) {
        var w = d.c >= d.o ? NAIK : TURUN;
        s += '<g style="filter:drop-shadow(0 0 3px ' + w + ')"><line x1="' + x + '" x2="' + x + '" y1="' + y(d.h) + '" y2="' + y(d.l) + '" stroke="' + w + '" stroke-width="1.5"/>' +
          '<rect x="' + (x - b / 2) + '" y="' + y(Math.max(d.o, d.c)) + '" width="' + b + '" height="' + Math.max(2, Math.abs(y(d.o) - y(d.c))) + '" rx="1.5" fill="' + w + '"/></g>';
        var t = d.total / maxT * 45;
        s += '<rect x="' + (x - b / 2) + '" y="' + (226 - t) + '" width="' + b + '" height="' + t + '" fill="#60A5FA" opacity=".4"/>';
      }
      if (lebar >= 40 || (N - 1 - i) % 2 === 0) s += '<text x="' + x + '" y="243" text-anchor="middle">' + d.label + '</text>';
      s += '<rect class="hit" data-i="' + i + '" tabindex="0" role="button" aria-label="' + d.judul + ', total ' + nilai(d.total) + '" x="' + (x - lebar / 2) + '" y="0" width="' + lebar + '" height="' + H + '"/>';
    });
    var svg = host.querySelector('svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = s;
    info();
  }

  function info() {
    var d = data[pilih];
    host.querySelector('.cc-info').innerHTML = '<b>' + d.judul + '</b><br>' + (d.ada
      ? 'Total: <b>' + nilai(d.total) + '</b> (' + d.n + ' pembayaran)<br>Hari pertama: ' + nilai(d.o) + ' · Hari terakhir: ' + nilai(d.c) +
        '<br>Tertinggi: ' + nilai(d.h) + ' · Terendah: ' + nilai(d.l)
      : (d.n ? d.n + ' pembayaran, nominal belum diisi.' : 'Belum ada pembayaran.'));
  }

  function pasang() {
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    host.innerHTML = '<div class="cc"><div class="cc-head"><h2>Trafik Pembayaran</h2><div>' +
      '<select data-k="mode" aria-label="Periode"><option value="minggu">12 minggu terakhir</option><option value="bulan">12 bulan terakhir</option></select> ' +
      '<select data-k="unit" aria-label="Satuan"><option value="nominal">Nominal (Rp)</option><option value="jumlah">Jumlah transaksi</option></select></div></div>' +
      '<svg></svg><div class="cc-info" aria-live="polite"></div>' +
      '<div class="cc-note"><span style="color:' + NAIK + '">■</span> Naik / tetap <span style="color:' + TURUN + '">■</span> Turun. ' +
      'Lilin membandingkan total harian pertama dan terakhir dalam periode; sumbu menunjukkan tertinggi dan terendah. Batang bawah adalah total periode.</div></div>';
    host.addEventListener('change', function (e) {
      if (e.target.dataset.k === 'mode') mode = e.target.value; else unit = e.target.value;
      pilih = N - 1;
      data = hitung();
      gambar();
    });
    function klik(e) {
      var i = e.target.getAttribute('data-i');
      if (i === null || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      pilih = +i;
      gambar();
      if (e.type === 'keydown') host.querySelector('.hit[data-i="' + i + '"]').focus();
    }
    host.addEventListener('click', klik);
    host.addEventListener('keydown', klik);
    var lebarLama = 0;
    if (window.ResizeObserver) new ResizeObserver(function () {
      if (host.clientWidth !== lebarLama) { lebarLama = host.clientWidth; if (data.length) gambar(); }
    }).observe(host);
  }

  window.renderCandle = function (santri) {
    if (!host) {
      host = document.getElementById('candleChart');
      if (!host) return;
      pasang();
    }
    list = santri;
    data = hitung();
    gambar();
  };
})();
