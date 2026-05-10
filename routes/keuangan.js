const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  try {
    const { dari, sampai, jenis, kategori, limit = 100, offset = 0 } = req.query;
    let query = 'SELECT * FROM keuangan WHERE 1=1';
    const params = [];
    if (dari) { query += ' AND tanggal >= ?'; params.push(dari); }
    if (sampai) { query += ' AND tanggal <= ?'; params.push(sampai); }
    if (jenis) { query += ' AND jenis = ?'; params.push(jenis); }
    if (kategori) { query += ' AND kategori = ?'; params.push(kategori); }
    query += ' ORDER BY tanggal DESC, id DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    const rows = db.prepare(query).all(...params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/ringkasan', (req, res) => {
  try {
    const { dari, sampai } = req.query;
    const thisMonth = new Date();
    const startStr = dari || `${thisMonth.getFullYear()}-${String(thisMonth.getMonth() + 1).padStart(2, '0')}-01`;
    const endStr = sampai || new Date().toISOString().split('T')[0];

    const pemasukan = db.prepare(`SELECT SUM(jumlah) as total FROM keuangan WHERE jenis='Pemasukan' AND tanggal BETWEEN ? AND ?`).get(startStr, endStr);
    const pengeluaran = db.prepare(`SELECT SUM(jumlah) as total FROM keuangan WHERE jenis='Pengeluaran' AND tanggal BETWEEN ? AND ?`).get(startStr, endStr);

    const perKategori = db.prepare(`
      SELECT kategori, jenis, SUM(jumlah) as total
      FROM keuangan WHERE tanggal BETWEEN ? AND ?
      GROUP BY kategori, jenis ORDER BY total DESC
    `).all(startStr, endStr);

    res.json({
      pemasukan: pemasukan.total || 0,
      pengeluaran: pengeluaran.total || 0,
      laba_rugi: (pemasukan.total || 0) - (pengeluaran.total || 0),
      per_kategori: perKategori
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/grafik-cashflow', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT strftime('%Y-%m', tanggal) as bulan,
        SUM(CASE WHEN jenis='Pemasukan' THEN jumlah ELSE 0 END) as pemasukan,
        SUM(CASE WHEN jenis='Pengeluaran' THEN jumlah ELSE 0 END) as pengeluaran
      FROM keuangan
      WHERE tanggal >= date('now', '-6 months')
      GROUP BY strftime('%Y-%m', tanggal)
      ORDER BY bulan
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/kategori', (req, res) => {
  try {
    const pemasukan = ['Penjualan Telur', 'Penjualan Itik', 'Subsidi', 'Lainnya'];
    const pengeluaran = ['Pakan', 'Obat & Vitamin', 'Tenaga Kerja', 'Listrik & Air', 'Peralatan', 'Transportasi', 'Lainnya'];
    res.json({ pemasukan, pengeluaran });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  const { tanggal, jenis, kategori, keterangan, jumlah } = req.body;
  if (!tanggal || !jenis || !kategori || !jumlah) {
    return res.status(400).json({ error: 'Field wajib: tanggal, jenis, kategori, jumlah' });
  }
  try {
    const result = db.prepare(`
      INSERT INTO keuangan (tanggal, jenis, kategori, keterangan, jumlah)
      VALUES (?, ?, ?, ?, ?)
    `).run(tanggal, jenis, kategori, keterangan || '', parseFloat(jumlah));
    res.json({ id: result.lastInsertRowid, message: 'Data keuangan berhasil dicatat' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  const { tanggal, jenis, kategori, keterangan, jumlah } = req.body;
  try {
    db.prepare(`
      UPDATE keuangan SET tanggal=?, jenis=?, kategori=?, keterangan=?, jumlah=? WHERE id=?
    `).run(tanggal, jenis, kategori, keterangan || '', parseFloat(jumlah), req.params.id);
    res.json({ message: 'Data keuangan berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM keuangan WHERE id = ?').run(req.params.id);
    res.json({ message: 'Data keuangan berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
