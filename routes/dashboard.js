const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const monthStart = new Date();
    monthStart.setDate(1);

    // Total populasi aktif per kelompok
    const populasi = db.prepare(`
      SELECT id, nama, jenis, jumlah, kandang, status FROM kelompok_itik WHERE status = 'Aktif'
    `).all();
    const totalPopulasi = populasi.reduce((s, k) => s + k.jumlah, 0);

    // Produksi hari ini
    const prodHari = db.prepare(`SELECT COALESCE(SUM(jumlah_telur),0) as total FROM produksi_telur WHERE tanggal = ?`).get(today);
    const prodMinggu = db.prepare(`SELECT COALESCE(SUM(jumlah_telur),0) as total FROM produksi_telur WHERE tanggal >= ?`).get(weekAgo.toISOString().split('T')[0]);
    const prodBulan = db.prepare(`SELECT COALESCE(SUM(jumlah_telur),0) as total FROM produksi_telur WHERE tanggal >= ?`).get(monthStart.toISOString().split('T')[0]);

    const hdp = totalPopulasi > 0 ? ((prodHari.total / totalPopulasi) * 100).toFixed(1) : '0';

    // Keuangan bulan ini
    const pemasukan = db.prepare(`SELECT COALESCE(SUM(jumlah),0) as total FROM keuangan WHERE jenis='Pemasukan' AND tanggal >= ?`).get(monthStart.toISOString().split('T')[0]);
    const pengeluaran = db.prepare(`SELECT COALESCE(SUM(jumlah),0) as total FROM keuangan WHERE jenis='Pengeluaran' AND tanggal >= ?`).get(monthStart.toISOString().split('T')[0]);

    // Stok pakan menipis
    const stokMenipis = db.prepare(`
      SELECT nama_pakan, stok_saat_ini, min_stok, satuan FROM stok_pakan WHERE stok_saat_ini <= min_stok
    `).all();

    // Kesehatan bermasalah
    const kesehatanAlert = db.prepare(`
      SELECT k.*, ki.nama as kelompok_nama FROM kesehatan k
      JOIN kelompok_itik ki ON k.kelompok_id = ki.id
      WHERE k.status IN ('Sakit', 'Karantina')
      ORDER BY k.tanggal DESC LIMIT 5
    `).all();

    // Vaksin mendatang (7 hari ke depan)
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const vaksinAlert = db.prepare(`
      SELECT v.*, k.nama as kelompok_nama FROM vaksinasi v
      JOIN kelompok_itik k ON v.kelompok_id = k.id
      WHERE (v.tanggal_vaksin BETWEEN ? AND ?) OR (v.tanggal_booster BETWEEN ? AND ?)
      ORDER BY COALESCE(v.tanggal_booster, v.tanggal_vaksin) LIMIT 5
    `).all(today, nextWeek.toISOString().split('T')[0], today, nextWeek.toISOString().split('T')[0]);

    // Tren produksi 14 hari terakhir
    const trendProduksi = db.prepare(`
      SELECT tanggal, SUM(jumlah_telur) as total
      FROM produksi_telur
      WHERE tanggal >= date('now', '-14 days')
      GROUP BY tanggal ORDER BY tanggal
    `).all();

    res.json({
      total_populasi: totalPopulasi,
      kelompok: populasi,
      produksi: {
        hari: prodHari.total,
        minggu: prodMinggu.total,
        bulan: prodBulan.total,
        hdp: parseFloat(hdp)
      },
      keuangan: {
        pemasukan: pemasukan.total,
        pengeluaran: pengeluaran.total,
        laba_rugi: pemasukan.total - pengeluaran.total
      },
      alerts: {
        stok_menipis: stokMenipis,
        kesehatan_bermasalah: kesehatanAlert,
        vaksin_mendatang: vaksinAlert
      },
      tren_produksi: trendProduksi
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
