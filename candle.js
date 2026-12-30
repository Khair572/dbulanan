/* Grafik trafik pembayaran per minggu (Rabu–Selasa) atau per bulan. */
(function () {
  'use strict';
  var mode = 'minggu', unit = 'nominal', list = [], data = [], pilih = 11, host;
  var N = 12, WARNA = '#10B981';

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
      var f = function (d, o) { return d.toLocaleDateString('id-ID', o); };
      return {
        label: f(p.from, mode === 'minggu' ? { day: 'numeric', month: 'short' } : { month: 'short' }),
        judul: mode === 'minggu'
          ? f(p.from, { day: 'numeric', month: 'short' }) + ' – ' + f(p.to, { day: 'numeric', month: 'short', year: 'numeric' })
          : f(p.from, { month: 'long', year: 'numeric' }),
        total: entries.reduce(function (a, e) { return a + (unit === 'nominal' ? (e.jumlah || 0) : 1); }, 0),
        n: entries.length
      };
    });
  }

  function gambar() {
    var svg = host.querySelector('svg');
    var W = Math.max(240, svg.clientWidth || 300), lebar = W / N;
    var maks = Math.max.apply(null, data.map(function (d) { return d.total; })) || 1;
    function x(i) { return lebar * i + lebar / 2; }
    function y(v) { return 6 + (1 - v / maks) * 48; }
    var titik = data.map(function (d, i) { return x(i) + ',' + y(d.total); }).join(' ');
    var s = '<line x1="0" x2="' + W + '" y1="54" y2="54" stroke="currentColor" opacity=".2"/>' +
      '<polygon points="' + x(0) + ',54 ' + titik + ' ' + x(N - 1) + ',54" fill="' + WARNA + '" opacity=".14"/>' +
      '<polyline points="' + titik + '" fill="none" stroke="' + WARNA + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + x(pilih) + '" cy="' + y(data[pilih].total) + '" r="4" fill="' + WARNA + '"/>';
    [[0, 'start', 0], [Math.floor(N / 2), 'middle', x(Math.floor(N / 2))], [N - 1, 'end', W]].forEach(function (a) {
      s += '<text x="' + a[2] + '" y="68" font-size="10" fill="currentColor" text-anchor="' + a[1] + '">' + data[a[0]].label + '</text>';
    });
    data.forEach(function (d, i) {
      s += '<rect class="hit" data-i="' + i + '" tabindex="0" role="button" aria-label="' + d.judul + ', ' + nilai(d.total) + '" x="' + lebar * i + '" y="0" width="' + lebar + '" height="72" fill="transparent" style="cursor:pointer"/>';
    });
    svg.setAttribute('viewBox', '0 0 ' + W + ' 72');
    svg.innerHTML = s;
    info();
  }

  function info() {
    var d = data[pilih];
    host.querySelector('[data-k=total]').textContent = nilai(d.total);
    host.querySelector('[data-k=info]').textContent = d.judul + ' · ' + d.n + ' pembayaran';
  }

  function pasang() {
    var pil = 'class="bg-slate-100 text-slate-600 rounded-full px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-[#12695F]"';
    host.innerHTML = '<div class="bg-white rounded-2xl shadow-sm ring-1 ring-slate-900/5 p-4">' +
      '<p class="text-sm text-slate-500">Trafik Pembayaran</p>' +
      '<div class="flex flex-wrap gap-1.5 mt-1.5">' +
      '<select ' + pil + ' data-k="mode" aria-label="Periode"><option value="minggu">Per minggu</option><option value="bulan">Per bulan</option></select>' +
      '<select ' + pil + ' data-k="unit" aria-label="Satuan"><option value="nominal">Rupiah</option><option value="jumlah">Transaksi</option></select></div>' +
      '<p class="font-display text-2xl font-semibold text-emerald-600 mt-1.5" data-k="total"></p>' +
      '<p class="text-xs text-slate-400" data-k="info" aria-live="polite"></p>' +
      '<svg class="block w-full mt-2 text-slate-400" style="height:72px"></svg></div>';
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
