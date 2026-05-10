const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'peternak_itik.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initDB() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS kelompok_itik (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      jenis TEXT NOT NULL,
      jumlah INTEGER NOT NULL DEFAULT 0,
      tanggal_masuk TEXT NOT NULL,
      kandang TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Aktif',
      keterangan TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS mutasi_populasi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kelompok_id INTEGER NOT NULL,
      tanggal TEXT NOT NULL,
      jenis_mutasi TEXT NOT NULL,
      jumlah INTEGER NOT NULL,
      keterangan TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (kelompok_id) REFERENCES kelompok_itik(id)
    );

    CREATE TABLE IF NOT EXISTS produksi_telur (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kelompok_id INTEGER NOT NULL,
      tanggal TEXT NOT NULL,
      jumlah_telur INTEGER NOT NULL DEFAULT 0,
      grade_a INTEGER NOT NULL DEFAULT 0,
      grade_b INTEGER NOT NULL DEFAULT 0,
      grade_c INTEGER NOT NULL DEFAULT 0,
      keterangan TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (kelompok_id) REFERENCES kelompok_itik(id)
    );

    CREATE TABLE IF NOT EXISTS stok_pakan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_pakan TEXT NOT NULL,
      satuan TEXT NOT NULL DEFAULT 'kg',
      stok_awal REAL NOT NULL DEFAULT 0,
      stok_saat_ini REAL NOT NULL DEFAULT 0,
      harga_beli REAL NOT NULL DEFAULT 0,
      min_stok REAL NOT NULL DEFAULT 0,
      keterangan TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS pembelian_pakan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pakan_id INTEGER NOT NULL,
      tanggal TEXT NOT NULL,
      jumlah REAL NOT NULL,
      harga_satuan REAL NOT NULL,
      total REAL NOT NULL,
      supplier TEXT,
      keterangan TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (pakan_id) REFERENCES stok_pakan(id)
    );

    CREATE TABLE IF NOT EXISTS pemberian_pakan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kelompok_id INTEGER NOT NULL,
      pakan_id INTEGER NOT NULL,
      tanggal TEXT NOT NULL,
      jumlah REAL NOT NULL,
      keterangan TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (kelompok_id) REFERENCES kelompok_itik(id),
      FOREIGN KEY (pakan_id) REFERENCES stok_pakan(id)
    );

    CREATE TABLE IF NOT EXISTS kesehatan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kelompok_id INTEGER NOT NULL,
      tanggal TEXT NOT NULL,
      gejala TEXT,
      diagnosa TEXT,
      obat TEXT,
      tindakan TEXT,
      status TEXT NOT NULL DEFAULT 'Sehat',
      jumlah_sakit INTEGER DEFAULT 0,
      keterangan TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (kelompok_id) REFERENCES kelompok_itik(id)
    );

    CREATE TABLE IF NOT EXISTS vaksinasi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kelompok_id INTEGER NOT NULL,
      jenis_vaksin TEXT NOT NULL,
      tanggal_vaksin TEXT NOT NULL,
      tanggal_booster TEXT,
      dosis TEXT,
      petugas TEXT,
      keterangan TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (kelompok_id) REFERENCES kelompok_itik(id)
    );

    CREATE TABLE IF NOT EXISTS pelanggan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      telepon TEXT,
      alamat TEXT,
      total_pembelian REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS transaksi_penjualan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tanggal TEXT NOT NULL,
      pelanggan_id INTEGER,
      pembeli TEXT NOT NULL,
      jumlah_telur INTEGER NOT NULL,
      harga_satuan REAL NOT NULL,
      total REAL NOT NULL,
      grade TEXT DEFAULT 'A',
      keterangan TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (pelanggan_id) REFERENCES pelanggan(id)
    );

    CREATE TABLE IF NOT EXISTS keuangan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tanggal TEXT NOT NULL,
      jenis TEXT NOT NULL,
      kategori TEXT NOT NULL,
      keterangan TEXT,
      jumlah REAL NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
  `);
}

function seedData() {
  const count = db.prepare('SELECT COUNT(*) as c FROM kelompok_itik').get();
  if (count.c > 0) return;

  const today = new Date();
  const threeMonthsAgo = new Date(today);
  threeMonthsAgo.setMonth(today.getMonth() - 3);

  function dateStr(d) {
    return d.toISOString().split('T')[0];
  }
  function addDays(d, n) {
    const r = new Date(d);
    r.setDate(r.getDate() + n);
    return r;
  }
  function rnd(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // Kelompok Itik
  const kelompoks = [
    { nama: 'Kandang A - Mojosari Senior', jenis: 'Itik Mojosari', jumlah: 300, tanggal_masuk: dateStr(addDays(threeMonthsAgo, -30)), kandang: 'Kandang A', status: 'Aktif' },
    { nama: 'Kandang B - Petelur Muda', jenis: 'Itik Petelur', jumlah: 250, tanggal_masuk: dateStr(addDays(threeMonthsAgo, -10)), kandang: 'Kandang B', status: 'Aktif' },
    { nama: 'Kandang C - Manila Layer', jenis: 'Itik Manila', jumlah: 180, tanggal_masuk: dateStr(addDays(threeMonthsAgo, -20)), kandang: 'Kandang C', status: 'Aktif' },
    { nama: 'Kandang D - Pedaging Batch 1', jenis: 'Itik Pedaging', jumlah: 150, tanggal_masuk: dateStr(addDays(threeMonthsAgo, -5)), kandang: 'Kandang D', status: 'Aktif' },
    { nama: 'Kandang E - Mojosari Junior', jenis: 'Itik Mojosari', jumlah: 200, tanggal_masuk: dateStr(addDays(threeMonthsAgo, -15)), kandang: 'Kandang E', status: 'Aktif' },
  ];

  const insertKelompok = db.prepare(`
    INSERT INTO kelompok_itik (nama, jenis, jumlah, tanggal_masuk, kandang, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  kelompoks.forEach(k => insertKelompok.run(k.nama, k.jenis, k.jumlah, k.tanggal_masuk, k.kandang, k.status));

  // Stok Pakan
  const pakans = [
    { nama_pakan: 'Pakan Konsentrat Layer', satuan: 'kg', stok_awal: 2000, stok_saat_ini: 850, harga_beli: 9500, min_stok: 200 },
    { nama_pakan: 'Dedak Halus', satuan: 'kg', stok_awal: 1500, stok_saat_ini: 320, harga_beli: 3500, min_stok: 150 },
    { nama_pakan: 'Jagung Giling', satuan: 'kg', stok_awal: 1200, stok_saat_ini: 180, harga_beli: 5000, min_stok: 200 },
    { nama_pakan: 'Tepung Ikan', satuan: 'kg', stok_awal: 500, stok_saat_ini: 120, harga_beli: 18000, min_stok: 100 },
    { nama_pakan: 'Mineral Mix', satuan: 'kg', stok_awal: 100, stok_saat_ini: 35, harga_beli: 25000, min_stok: 20 },
    { nama_pakan: 'Pakan Starter', satuan: 'kg', stok_awal: 800, stok_saat_ini: 400, harga_beli: 11000, min_stok: 100 },
  ];

  const insertPakan = db.prepare(`
    INSERT INTO stok_pakan (nama_pakan, satuan, stok_awal, stok_saat_ini, harga_beli, min_stok)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  pakans.forEach(p => insertPakan.run(p.nama_pakan, p.satuan, p.stok_awal, p.stok_saat_ini, p.harga_beli, p.min_stok));

  // Pelanggan
  const pelangganList = [
    { nama: 'Bu Sari - Pasar Tradisional', telepon: '081234567890', alamat: 'Jl. Pasar Baru No. 12, Surabaya' },
    { nama: 'Pak Joko - Warung Makan', telepon: '082345678901', alamat: 'Jl. Mawar No. 5, Sidoarjo' },
    { nama: 'CV Maju Bersama', telepon: '083456789012', alamat: 'Jl. Industri No. 88, Mojokerto' },
    { nama: 'Ibu Dewi - Toko Sembako', telepon: '084567890123', alamat: 'Jl. Kenangan No. 3, Gresik' },
    { nama: 'Pak Hendra - Restoran Sari Rasa', telepon: '085678901234', alamat: 'Jl. Merdeka No. 45, Surabaya' },
    { nama: 'Koperasi Wanita Desa', telepon: '086789012345', alamat: 'Ds. Tegalrejo, Lamongan' },
  ];

  const insertPelanggan = db.prepare(`
    INSERT INTO pelanggan (nama, telepon, alamat, total_pembelian)
    VALUES (?, ?, ?, 0)
  `);
  pelangganList.forEach(p => insertPelanggan.run(p.nama, p.telepon, p.alamat));

  // Generate data harian selama 90 hari
  const insertProduksi = db.prepare(`
    INSERT INTO produksi_telur (kelompok_id, tanggal, jumlah_telur, grade_a, grade_b, grade_c)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertPemberianPakan = db.prepare(`
    INSERT INTO pemberian_pakan (kelompok_id, pakan_id, tanggal, jumlah)
    VALUES (?, ?, ?, ?)
  `);
  const insertPenjualan = db.prepare(`
    INSERT INTO transaksi_penjualan (tanggal, pelanggan_id, pembeli, jumlah_telur, harga_satuan, total, grade)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertKeuangan = db.prepare(`
    INSERT INTO keuangan (tanggal, jenis, kategori, keterangan, jumlah)
    VALUES (?, ?, ?, ?, ?)
  `);

  const kelompokIds = [1, 2, 3, 4, 5];
  const petelurIds = [1, 2, 3, 5]; // kelompok petelur
  const baseProduction = [240, 195, 140, 0, 160]; // base egg/day per kelompok
  const pelangganIds = [1, 2, 3, 4, 5, 6];
  const pembeliNames = ['Bu Sari - Pasar Tradisional', 'Pak Joko - Warung Makan', 'CV Maju Bersama', 'Ibu Dewi - Toko Sembako', 'Pak Hendra - Restoran Sari Rasa', 'Koperasi Wanita Desa'];

  let totalPenjualanPerPelanggan = new Array(7).fill(0);

  for (let day = 90; day >= 0; day--) {
    const d = addDays(today, -day);
    const tgl = dateStr(d);
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;

    // Produksi telur per kelompok
    let totalTelurHari = 0;
    petelurIds.forEach(kid => {
      const base = baseProduction[kid - 1];
      const variation = rnd(-15, 10);
      const total = Math.max(0, base + variation);
      const gradeA = Math.floor(total * rnd(70, 80) / 100);
      const gradeB = Math.floor(total * rnd(15, 20) / 100);
      const gradeC = total - gradeA - gradeB;
      insertProduksi.run(kid, tgl, total, gradeA, Math.max(0, gradeB), Math.max(0, gradeC));
      totalTelurHari += total;
    });

    // Pemberian pakan (kelompok 1-3 pakai konsentrat+dedak, kelompok 4 pakai starter, kelompok 5 pakai konsentrat)
    const pakanCombos = [
      [{ pakan_id: 1, jumlah: 45 }, { pakan_id: 2, jumlah: 15 }],
      [{ pakan_id: 1, jumlah: 37 }, { pakan_id: 2, jumlah: 13 }],
      [{ pakan_id: 1, jumlah: 27 }, { pakan_id: 3, jumlah: 9 }],
      [{ pakan_id: 6, jumlah: 20 }],
      [{ pakan_id: 1, jumlah: 30 }, { pakan_id: 2, jumlah: 10 }],
    ];
    kelompokIds.forEach((kid, idx) => {
      pakanCombos[idx].forEach(p => {
        insertPemberianPakan.run(kid, p.pakan_id, tgl, p.jumlah + rnd(-2, 2));
      });
    });

    // Penjualan telur (tiap 2-3 hari)
    if (day % 3 === 0 || (day % 2 === 0 && isWeekend)) {
      const pelIdx = rnd(0, 5);
      const pelId = pelangganIds[pelIdx];
      const pembeli = pembeliNames[pelIdx];
      const jumlah = rnd(100, 350);
      const harga = rnd(2000, 2400);
      const total = jumlah * harga;
      insertPenjualan.run(tgl, pelId, pembeli, jumlah, harga, total, 'A');
      totalPenjualanPerPelanggan[pelId] = (totalPenjualanPerPelanggan[pelId] || 0) + total;

      // Keuangan pemasukan dari penjualan telur
      insertKeuangan.run(tgl, 'Pemasukan', 'Penjualan Telur', `Penjualan ${jumlah} telur ke ${pembeli}`, total);
    }

    // Penjualan itik afkir (sekali sebulan)
    if (day === 60 || day === 30) {
      const jumlahAfkir = rnd(20, 40);
      const hargaAfkir = rnd(45000, 60000);
      const totalAfkir = jumlahAfkir * hargaAfkir;
      insertKeuangan.run(tgl, 'Pemasukan', 'Penjualan Itik', `Penjualan ${jumlahAfkir} itik afkir`, totalAfkir);
    }

    // Pengeluaran pakan (mingguan)
    if (day % 7 === 0) {
      const jumlahBeli = rnd(300, 500);
      const hargaPakan = 9500;
      const totalPakan = jumlahBeli * hargaPakan;
      insertKeuangan.run(tgl, 'Pengeluaran', 'Pakan', `Pembelian konsentrat ${jumlahBeli}kg`, totalPakan);

      const dedakJml = rnd(200, 300);
      insertKeuangan.run(tgl, 'Pengeluaran', 'Pakan', `Pembelian dedak ${dedakJml}kg`, dedakJml * 3500);
    }

    // Pengeluaran tenaga kerja (bulanan)
    if (day === 30 || day === 60 || day === 90) {
      insertKeuangan.run(tgl, 'Pengeluaran', 'Tenaga Kerja', 'Gaji 2 karyawan kandang', 4000000);
    }

    // Pengeluaran listrik (bulanan)
    if (day === 30 || day === 60 || day === 90) {
      insertKeuangan.run(tgl, 'Pengeluaran', 'Listrik & Air', 'Tagihan listrik dan air', rnd(350000, 500000));
    }

    // Pengeluaran obat (sekali sebulan)
    if (day === 45 || day === 15) {
      insertKeuangan.run(tgl, 'Pengeluaran', 'Obat & Vitamin', 'Pembelian vitamin dan obat-obatan', rnd(150000, 350000));
    }
  }

  // Update total pembelian pelanggan
  const updatePelanggan = db.prepare('UPDATE pelanggan SET total_pembelian = ? WHERE id = ?');
  pelangganIds.forEach(id => {
    if (totalPenjualanPerPelanggan[id]) {
      updatePelanggan.run(totalPenjualanPerPelanggan[id], id);
    }
  });

  // Data Kesehatan
  const kesehatanData = [
    { kelompok_id: 2, tanggal: dateStr(addDays(today, -45)), gejala: 'Nafsu makan turun, lesu', diagnosa: 'Infeksi Saluran Pernapasan', obat: 'Amoksisilin + Vitamin C', tindakan: 'Isolasi 5 ekor, pemberian antibiotik 5 hari', status: 'Sehat', jumlah_sakit: 5 },
    { kelompok_id: 3, tanggal: dateStr(addDays(today, -30)), gejala: 'Diare, bulu kusam', diagnosa: 'Gangguan Pencernaan', obat: 'Norit + Probiotik', tindakan: 'Perbaikan pakan, tambah probiotik', status: 'Sehat', jumlah_sakit: 8 },
    { kelompok_id: 1, tanggal: dateStr(addDays(today, -15)), gejala: 'Produksi telur menurun drastis', diagnosa: 'Defisiensi Kalsium', obat: 'Suplemen Kalsium + Vitamin D3', tindakan: 'Tambah tepung tulang dalam pakan', status: 'Sehat', jumlah_sakit: 0 },
    { kelompok_id: 4, tanggal: dateStr(addDays(today, -7)), gejala: 'Kaki pincang, pembengkakan sendi', diagnosa: 'Bumblefoot (Infeksi Kaki)', obat: 'Antibiotik topikal + Yodium', tindakan: 'Perawatan luka, kandang lebih bersih', status: 'Sakit', jumlah_sakit: 3 },
    { kelompok_id: 5, tanggal: dateStr(addDays(today, -3)), gejala: 'Batuk ringan', diagnosa: 'Dugaan CRD ringan', obat: 'Tylosin + Vitamin', tindakan: 'Observasi, perbaikan ventilasi', status: 'Karantina', jumlah_sakit: 12 },
  ];

  const insertKesehatan = db.prepare(`
    INSERT INTO kesehatan (kelompok_id, tanggal, gejala, diagnosa, obat, tindakan, status, jumlah_sakit)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  kesehatanData.forEach(k => insertKesehatan.run(k.kelompok_id, k.tanggal, k.gejala, k.diagnosa, k.obat, k.tindakan, k.status, k.jumlah_sakit));

  // Vaksinasi
  const vaksinasiData = [
    { kelompok_id: 1, jenis_vaksin: 'Newcastle Disease (ND)', tanggal_vaksin: dateStr(addDays(today, -60)), tanggal_booster: dateStr(addDays(today, 30)), dosis: '0.5 ml/ekor', petugas: 'Drh. Budi Santoso' },
    { kelompok_id: 2, jenis_vaksin: 'Duck Hepatitis Virus (DHV)', tanggal_vaksin: dateStr(addDays(today, -45)), tanggal_booster: dateStr(addDays(today, 45)), dosis: '1 ml/ekor', petugas: 'Drh. Siti Aminah' },
    { kelompok_id: 3, jenis_vaksin: 'Newcastle Disease (ND)', tanggal_vaksin: dateStr(addDays(today, -30)), tanggal_booster: dateStr(addDays(today, 60)), dosis: '0.5 ml/ekor', petugas: 'Drh. Budi Santoso' },
    { kelompok_id: 4, jenis_vaksin: 'Avian Influenza (AI)', tanggal_vaksin: dateStr(addDays(today, -20)), tanggal_booster: dateStr(addDays(today, 10)), dosis: '0.5 ml/ekor', petugas: 'Drh. Siti Aminah' },
    { kelompok_id: 5, jenis_vaksin: 'Duck Hepatitis Virus (DHV)', tanggal_vaksin: dateStr(addDays(today, -10)), tanggal_booster: dateStr(addDays(today, 80)), dosis: '1 ml/ekor', petugas: 'Drh. Budi Santoso' },
    { kelompok_id: 1, jenis_vaksin: 'Avian Influenza (AI)', tanggal_vaksin: dateStr(addDays(today, 5)), tanggal_booster: dateStr(addDays(today, 95)), dosis: '0.5 ml/ekor', petugas: 'Drh. Budi Santoso' },
  ];

  const insertVaksinasi = db.prepare(`
    INSERT INTO vaksinasi (kelompok_id, jenis_vaksin, tanggal_vaksin, tanggal_booster, dosis, petugas)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  vaksinasiData.forEach(v => insertVaksinasi.run(v.kelompok_id, v.jenis_vaksin, v.tanggal_vaksin, v.tanggal_booster, v.dosis, v.petugas));

  // Pembelian pakan historis
  const insertPembelianPakan = db.prepare(`
    INSERT INTO pembelian_pakan (pakan_id, tanggal, jumlah, harga_satuan, total, supplier)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const pembelianHistory = [
    { pakan_id: 1, tanggal: dateStr(addDays(today, -80)), jumlah: 700, harga_satuan: 9500, supplier: 'CV Pakan Sejahtera' },
    { pakan_id: 2, tanggal: dateStr(addDays(today, -75)), jumlah: 500, harga_satuan: 3500, supplier: 'UD Dedak Makmur' },
    { pakan_id: 3, tanggal: dateStr(addDays(today, -70)), jumlah: 400, harga_satuan: 5000, supplier: 'CV Pakan Sejahtera' },
    { pakan_id: 1, tanggal: dateStr(addDays(today, -50)), jumlah: 800, harga_satuan: 9500, supplier: 'CV Pakan Sejahtera' },
    { pakan_id: 2, tanggal: dateStr(addDays(today, -45)), jumlah: 600, harga_satuan: 3500, supplier: 'UD Dedak Makmur' },
    { pakan_id: 4, tanggal: dateStr(addDays(today, -40)), jumlah: 200, harga_satuan: 18000, supplier: 'PT Tepung Nusantara' },
    { pakan_id: 1, tanggal: dateStr(addDays(today, -20)), jumlah: 500, harga_satuan: 9500, supplier: 'CV Pakan Sejahtera' },
    { pakan_id: 5, tanggal: dateStr(addDays(today, -15)), jumlah: 50, harga_satuan: 25000, supplier: 'Apotek Hewan Sehat' },
    { pakan_id: 6, tanggal: dateStr(addDays(today, -10)), jumlah: 300, harga_satuan: 11000, supplier: 'CV Pakan Sejahtera' },
  ];
  pembelianHistory.forEach(p => insertPembelianPakan.run(p.pakan_id, p.tanggal, p.jumlah, p.harga_satuan, p.jumlah * p.harga_satuan, p.supplier));

  // Mutasi populasi
  const insertMutasi = db.prepare(`
    INSERT INTO mutasi_populasi (kelompok_id, tanggal, jenis_mutasi, jumlah, keterangan)
    VALUES (?, ?, ?, ?, ?)
  `);
  const mutasiData = [
    { kelompok_id: 1, tanggal: dateStr(addDays(today, -50)), jenis_mutasi: 'Kematian', jumlah: -5, keterangan: 'Kematian alami karena usia tua' },
    { kelompok_id: 2, tanggal: dateStr(addDays(today, -40)), jenis_mutasi: 'Kematian', jumlah: -3, keterangan: 'Kematian akibat infeksi pernapasan' },
    { kelompok_id: 3, tanggal: dateStr(addDays(today, -25)), jenis_mutasi: 'Penambahan', jumlah: 30, keterangan: 'Penambahan itik baru dari Breeder Jaya' },
    { kelompok_id: 4, tanggal: dateStr(addDays(today, -15)), jenis_mutasi: 'Afkir', jumlah: -20, keterangan: 'Penjualan itik afkir' },
    { kelompok_id: 5, tanggal: dateStr(addDays(today, -5)), jenis_mutasi: 'Kematian', jumlah: -2, keterangan: 'Kematian tidak diketahui penyebabnya' },
  ];
  mutasiData.forEach(m => insertMutasi.run(m.kelompok_id, m.tanggal, m.jenis_mutasi, m.jumlah, m.keterangan));

  console.log('✅ Seed data berhasil dibuat!');
}

initDB();
seedData();

module.exports = db;
