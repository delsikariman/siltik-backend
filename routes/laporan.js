const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/produksi-bulanan', (req, res) => {
  try {
    const { bulan, tahun } = req.query;
    const now = new Date();
    const m = bulan || String(now.getMonth() + 1).padStart(2, '0');
    const y = tahun || now.getFullYear();
    const start = `${y}-${m}-01`;
    const end = `${y}-${m}-31`;

    const harian = db.prepare(`
      SELECT p.tanggal, k.nama as kelompok, k.kandang, k.jumlah as populasi,
        p.jumlah_telur, p.grade_a, p.grade_b, p.grade_c,
        ROUND(CAST(p.jumlah_telur AS REAL) / k.jumlah * 100, 1) as hdp
      FROM produksi_telur p
      JOIN kelompok_itik k ON p.kelompok_id = k.id
      WHERE p.tanggal BETWEEN ? AND ?
      ORDER BY p.tanggal, k.kandang
    `).all(start, end);

    const ringkasan = db.prepare(`
      SELECT k.nama as kelompok, k.kandang, k.jumlah as populasi,
        SUM(p.jumlah_telur) as total_telur,
        SUM(p.grade_a) as total_grade_a,
        SUM(p.grade_b) as total_grade_b,
        SUM(p.grade_c) as total_grade_c,
        ROUND(AVG(CAST(p.jumlah_telur AS REAL) / k.jumlah * 100), 1) as hdp_rata
      FROM produksi_telur p
      JOIN kelompok_itik k ON p.kelompok_id = k.id
      WHERE p.tanggal BETWEEN ? AND ?
      GROUP BY k.id ORDER BY k.kandang
    `).all(start, end);

    const total = db.prepare(`
      SELECT SUM(jumlah_telur) as total, SUM(grade_a) as grade_a,
        SUM(grade_b) as grade_b, SUM(grade_c) as grade_c
      FROM produksi_telur WHERE tanggal BETWEEN ? AND ?
    `).get(start, end);

    res.json({ harian, ringkasan, total, periode: { bulan: m, tahun: y } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/keuangan-bulanan', (req, res) => {
  try {
    const { bulan, tahun } = req.query;
    const now = new Date();
    const m = bulan || String(now.getMonth() + 1).padStart(2, '0');
    const y = tahun || now.getFullYear();
    const start = `${y}-${m}-01`;
    const end = `${y}-${m}-31`;

    const detail = db.prepare(`SELECT * FROM keuangan WHERE tanggal BETWEEN ? AND ? ORDER BY tanggal, jenis`).all(start, end);

    const ringkasan = db.prepare(`
      SELECT jenis, kategori, SUM(jumlah) as total
      FROM keuangan WHERE tanggal BETWEEN ? AND ?
      GROUP BY jenis, kategori ORDER BY jenis, total DESC
    `).all(start, end);

    const totals = db.prepare(`
      SELECT
        SUM(CASE WHEN jenis='Pemasukan' THEN jumlah ELSE 0 END) as pemasukan,
        SUM(CASE WHEN jenis='Pengeluaran' THEN jumlah ELSE 0 END) as pengeluaran
      FROM keuangan WHERE tanggal BETWEEN ? AND ?
    `).get(start, end);

    res.json({
      detail,
      ringkasan,
      pemasukan: totals.pemasukan || 0,
      pengeluaran: totals.pengeluaran || 0,
      laba_rugi: (totals.pemasukan || 0) - (totals.pengeluaran || 0),
      periode: { bulan: m, tahun: y }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/perbandingan', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT strftime('%Y-%m', tanggal) as periode,
        SUM(jumlah_telur) as total_telur,
        AVG(jumlah_telur) as rata_harian
      FROM produksi_telur
      WHERE tanggal >= date('now', '-6 months')
      GROUP BY strftime('%Y-%m', tanggal)
      ORDER BY periode
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/export-csv', (req, res) => {
  try {
    const { tipe, dari, sampai } = req.query;
    let rows = [];
    let filename = 'laporan';

    if (tipe === 'produksi') {
      rows = db.prepare(`
        SELECT p.tanggal, k.nama as kelompok, k.kandang, k.jumlah as populasi,
          p.jumlah_telur, p.grade_a, p.grade_b, p.grade_c,
          ROUND(CAST(p.jumlah_telur AS REAL)/k.jumlah*100,1) as hdp_persen
        FROM produksi_telur p JOIN kelompok_itik k ON p.kelompok_id=k.id
        ${dari ? 'WHERE p.tanggal >= ?' : ''} ${sampai ? (dari ? 'AND' : 'WHERE') + ' p.tanggal <= ?' : ''}
        ORDER BY p.tanggal, k.kandang
      `).all(...[dari, sampai].filter(Boolean));
      filename = 'laporan_produksi';
    } else if (tipe === 'keuangan') {
      rows = db.prepare(`
        SELECT tanggal, jenis, kategori, keterangan, jumlah
        FROM keuangan
        ${dari ? 'WHERE tanggal >= ?' : ''} ${sampai ? (dari ? 'AND' : 'WHERE') + ' tanggal <= ?' : ''}
        ORDER BY tanggal
      `).all(...[dari, sampai].filter(Boolean));
      filename = 'laporan_keuangan';
    } else if (tipe === 'penjualan') {
      rows = db.prepare(`
        SELECT tanggal, pembeli, grade, jumlah_telur, harga_satuan, total, keterangan
        FROM transaksi_penjualan
        ${dari ? 'WHERE tanggal >= ?' : ''} ${sampai ? (dari ? 'AND' : 'WHERE') + ' tanggal <= ?' : ''}
        ORDER BY tanggal
      `).all(...[dari, sampai].filter(Boolean));
      filename = 'laporan_penjualan';
    }

    if (!rows.length) return res.status(404).json({ error: 'Tidak ada data untuk diekspor' });

    const headers = Object.keys(rows[0]);
    const csv = [
      headers.join(','),
      ...rows.map(r => headers.map(h => `"${(r[h] ?? '').toString().replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
    res.send('﻿' + csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
