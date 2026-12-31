/* Grafik trafik pembayaran dengan pilihan periode seperti "Bayar Minggu Ini". */
(function () {
  'use strict';
  var tahun = 0, preset = 'minggu', unit = 'nominal', dari = '', sampai = '', admin = false;
  var list = [], data = [], pilih = -1, ringkas = {}, host, WARNA = '#10B981';
  var PRESET = [['hari', 'Hari ini'], ['minggu', 'Minggu ini'], ['lalu', 'Minggu lalu'], ['bulan', 'Bulan ini'], ['12', '12 minggu']];

  function nilai(v) { return unit === 'nominal' ? formatRupiah(v) : v + ' transaksi'; }
  function tgl(s) { return new Date(s + 'T00:00:00'); }
  function fmt(d, o) { return d.toLocaleDateString('id-ID', o || { day: 'numeric', month: 'short' }); }
  function el(k) { return host.querySelector('[data-k=' + k + ']'); }

  function periode() {
    var now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var w = getAwalMingguIni(), a, b;
    /* Halaman publik: Rabu s.d. Rabu depan. */
    if (preset === 'rabu') { a = w; b = tambahHari(w, 7); }
    else if (preset === 'hari') { a = b = today; }
    else if (preset === 'minggu') { a = w; b = tambahHari(w, 6); }
    else if (preset === 'lalu') { a = tambahHari(w, -7); b = tambahHari(w, -1); }
    else if (preset === 'bulan') { a = new Date(now.getFullYear(), now.getMonth(), 1); b = new Date(now.getFullYear(), now.getMonth() + 1, 0); }
    else if (preset === 'tahun') { a = new Date(tahun, 0, 1); b = new Date(tahun, 11, 31); }
    else if (preset === '12') { a = tambahHari(w, -77); b = tambahHari(w, 6); }
    else return { from: dari, to: sampai };
    return { from: tglLokal(a), to: tglLokal(b) };
  }

  function jumlahkan(entries) {
    return entries.reduce(function (t, e) { return t + (unit === 'nominal' ? (e.jumlah || 0) : 1); }, 0);
  }

  /* Titik grafik: per hari, per minggu (12 minggu / rentang > 31 hari). */
  function hitung() {
    var p = periode(), semua = getPembayaranPeriode(list, p), out = [];
    var a = tgl(p.from), akhir = tgl(p.to), hariIni = tglLokal(new Date());
    var hari = Math.round((akhir - a) / 864e5) + 1;
    var jenis = hari > 183 ? 'bulan' : (hari > 31 ? 'minggu' : 'hari');
    while (a <= akhir) {
      var next = jenis === 'bulan' ? new Date(a.getFullYear(), a.getMonth() + 1, 1) : tambahHari(a, jenis === 'hari' ? 1 : 7);
      var from = tglLokal(a), ujung = tambahHari(next, -1), to = tglLokal(ujung > akhir ? akhir : ujung);
      var isi = semua.filter(function (e) { var s = String(e.tanggal).slice(0, 10); return s >= from && s <= to; });
      out.push({
        label: jenis === 'bulan' ? fmt(a, { month: 'short', year: '2-digit' }) : fmt(a),
        judul: from === to ? fmt(a, { weekday: 'long', day: 'numeric', month: 'short' }) : fmt(a) + ' – ' + fmt(tgl(to)),
        total: jumlahkan(isi), n: isi.length,
        belum: from > hariIni && !isi.length
      });
      a = next;
    }
    ringkas = {
      total: jumlahkan(semua), n: semua.length,
      teks: p.from === p.to ? fmt(tgl(p.from), { day: 'numeric', month: 'long', year: 'numeric' })
        : fmt(tgl(p.from)) + ' – ' + fmt(tgl(p.to), { day: 'numeric', month: 'short', year: 'numeric' })
    };
    data = out;
    if (admin) {
      var aktif = preset === 'tahun', pilTahun = el('tahun');
      pilTahun.value = aktif ? String(tahun) : '';
      pilTahun.classList.toggle('bg-[#0E5C52]', aktif);
      pilTahun.classList.toggle('text-white', aktif);
      pilTahun.classList.toggle('bg-slate-100', !aktif);
      pilTahun.classList.toggle('text-slate-600', !aktif);
    }
    if (admin) { el('from').value = p.from; el('to').value = p.to; }
    pilih = -1;
    host.querySelectorAll('[data-preset]').forEach(function (btn) {
      var on = btn.dataset.preset === preset;
      btn.classList.toggle('bg-[#0E5C52]', on);
      btn.classList.toggle('text-white', on);
      btn.classList.toggle('bg-slate-100', !on);
      btn.classList.toggle('text-slate-600', !on);
    });
  }

  var IURAN = 450000; /* iuran 1 santri per bulan */
  function pendek(v) {
    if (unit === 'nominal') return (v / 1000).toLocaleString('id-ID'); /* dalam ribuan */
    var bagi = v >= 1e6 ? [1e6, 'jt'] : v >= 1e3 ? [1e3, 'rb'] : [1, ''];
    return (v / bagi[0]).toLocaleString('id-ID') + bagi[1];
  }
  /* Jarak antar garis skala (4 tingkat), dibulatkan ke angka yang enak dibaca. */
  function langkah(maks) {
    if (unit === 'nominal') return Math.max(1, Math.ceil(maks / 4 / IURAN)) * IURAN;
    if (!maks) return 1;
    var kasar = maks / 4, p = Math.pow(10, Math.floor(Math.log10(kasar)));
    var pilihan = [1, 2, 2.5, 5, 10].map(function (m) { return m * p; })
      .filter(function (v) { return v >= kasar && v % 1 === 0; });
    return pilihan[0] || 1;
  }

  /* Daftar tahun: dari data pembayaran pertama sampai tahun depan. */
  function isiTahun() {
    var kini = new Date().getFullYear(), awal = kini, akhir = kini + 1;
    getPembayaranPeriode(list, { from: '2000-01-01', to: '2100-12-31' }).forEach(function (e) {
      var t = +String(e.tanggal).slice(0, 4);
      awal = Math.min(awal, t);
      akhir = Math.max(akhir, t);
    });
    var opsi = '<option value="" disabled>Pilih tahun</option>';
    for (var t = akhir; t >= awal; t--) opsi += '<option value="' + t + '">' + t + '</option>';
    el('tahun').innerHTML = opsi;
  }

  function gambar() {
    var svg = host.querySelector('svg');
    var N = data.length, W = Math.max(240, svg.clientWidth || 300), kiri, lebar;
    var step = langkah(Math.max.apply(null, data.map(function (d) { return d.total; }))), maks = step * 4;
    /* Ruang kiri mengikuti angka terpanjang supaya tidak terpotong. */
    kiri = Math.max(38, pendek(maks).length * 7 + 10);
    lebar = (W - kiri) / N;
    function x(i) { return kiri + lebar * i + lebar / 2; }
    function y(v) { return 8 + (1 - v / maks) * 96; }
    var ada = data.map(function (d, i) { return { d: d, i: i }; }).filter(function (t) { return !t.d.belum; });
    var s = '';
    for (var g = 0; g <= 4; g++) {
      s += '<line x1="' + kiri + '" x2="' + W + '" y1="' + y(step * g) + '" y2="' + y(step * g) + '" stroke="currentColor" opacity=".2"/>' +
        '<text x="' + (kiri - 6) + '" y="' + (y(step * g) + 3.5) + '" font-size="10" fill="currentColor" text-anchor="end">' + pendek(step * g) + '</text>';
    }
    if (ada.length) {
      var titik = ada.map(function (t) { return x(t.i) + ',' + y(t.d.total); }).join(' ');
      s += '<polygon points="' + x(ada[0].i) + ',104 ' + titik + ' ' + x(ada[ada.length - 1].i) + ',104" fill="' + WARNA + '" opacity=".14"/>' +
        '<polyline points="' + titik + '" fill="none" stroke="' + WARNA + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
      ada.forEach(function (t) {
        s += '<circle cx="' + x(t.i) + '" cy="' + y(t.d.total) + '" r="' + (t.i === pilih ? 4.5 : 2) + '" fill="' + WARNA + '"/>';
      });
    }
    var label = N === 1 ? [0] : [0, Math.floor((N - 1) / 2), N - 1];
    label.filter(function (v, i) { return label.indexOf(v) === i; }).forEach(function (i) {
      var posisi = N === 1 ? ['middle', (kiri + W) / 2] : i === 0 ? ['start', kiri] : i === N - 1 ? ['end', W] : ['middle', x(i)];
      s += '<text x="' + posisi[1] + '" y="118" font-size="10" fill="currentColor" text-anchor="' + posisi[0] + '">' + data[i].label + '</text>';
    });
    data.forEach(function (d, i) {
      s += '<rect data-i="' + i + '" tabindex="0" role="button" aria-label="' + d.judul + ', ' + nilai(d.total) + '" x="' + (kiri + lebar * i) + '" y="0" width="' + lebar + '" height="122" fill="transparent" style="cursor:pointer"/>';
    });
    svg.setAttribute('viewBox', '0 0 ' + W + ' 122');
    svg.innerHTML = s;
    var d = pilih < 0 ? null : data[pilih];
    el('total').textContent = nilai(d ? d.total : ringkas.total);
    el('info').textContent = (d ? d.judul : ringkas.teks) + ' · ' + (d ? d.n : ringkas.n) + ' pembayaran';
  }

  function pasang() {
    /* Pilihan periode hanya di panel admin; halaman publik selalu Rabu s.d. Rabu depan. */
    admin = !!document.getElementById('logoutBtn');
    if (!admin) preset = 'rabu';
    var input = 'class="mt-1 w-full border border-slate-200 bg-slate-50 rounded-xl px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-[#12695F]"';
    var pilihan = '<select class="bg-slate-100 text-slate-600 rounded-full px-2.5 py-1 text-xs font-semibold outline-none" data-k="unit" aria-label="Satuan"><option value="nominal">Rupiah</option><option value="jumlah">Transaksi</option></select>';
    host.innerHTML = '<div class="bg-white rounded-2xl shadow-sm ring-1 ring-slate-900/5 p-4">' +
      (admin ? '<div class="flex items-center justify-between gap-2"><p class="text-sm text-slate-500">Trafik Pembayaran</p>' +
      pilihan + '</div>' +
      '<div class="flex flex-wrap gap-1.5 mt-2">' + PRESET.map(function (p) {
        return '<button type="button" data-preset="' + p[0] + '" class="px-3 py-1.5 rounded-full text-xs font-semibold transition">' + p[1] + '</button>';
      }).join('') + '<select data-k="tahun" aria-label="Pilih tahun" class="px-3 py-1.5 rounded-full text-xs font-semibold outline-none"></select></div>' +
      '<div class="grid grid-cols-2 gap-2 mt-2">' +
      '<label class="block text-[11px] text-slate-400">Dari tanggal<input type="date" data-k="from" ' + input + '></label>' +
      '<label class="block text-[11px] text-slate-400">Sampai tanggal<input type="date" data-k="to" ' + input + '></label></div>'
      : '<div class="flex items-center justify-between gap-2"><p class="text-sm text-slate-500">Trafik Pembayaran</p>' + pilihan + '</div>') +
      '<p class="font-display text-2xl font-semibold text-emerald-600 mt-2" data-k="total"></p>' +
      '<p class="text-xs text-slate-400" data-k="info" aria-live="polite"></p>' +
      '<svg class="block w-full mt-2 text-slate-400" style="height:122px"></svg></div>';

    host.addEventListener('change', function (e) {
      var k = e.target.dataset.k;
      if (k === 'unit') unit = e.target.value;
      else if (k === 'tahun') { tahun = +e.target.value; preset = 'tahun'; }
      else {
        var f = el('from').value, t = el('to').value;
        if (!f && !t) preset = 'minggu';
        else {
          f = f || t; t = t || f;
          if (f > t) { if (k === 'from') t = f; else f = t; }
          dari = f; sampai = t; preset = 'kustom';
        }
      }
      hitung();
      gambar();
    });
    function klik(e) {
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      var btn = e.target.closest('[data-preset]'), i = e.target.getAttribute('data-i');
      if (e.type === 'click' && btn) { preset = btn.dataset.preset; hitung(); gambar(); }
      else if (i !== null) {
        e.preventDefault();
        pilih = pilih === +i ? -1 : +i; /* ketuk lagi untuk kembali ke total periode */
        gambar();
        if (e.type === 'keydown') host.querySelector('[data-i="' + i + '"]').focus();
      }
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
    if (admin) isiTahun();
    hitung();
    gambar();
  };
})();
