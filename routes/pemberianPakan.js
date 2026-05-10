const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  try {
    const { dari, sampai, kelompok_id } = req.query;
    let query = `
      SELECT pb.*, k.nama as kelompok_nama, s.nama_pakan, s.satuan, s.harga_beli,
        (pb.jumlah * s.harga_beli) as biaya
      FROM pemberian_pakan pb
      JOIN kelompok_itik k ON pb.kelompok_id = k.id
      JOIN stok_pakan s ON pb.pakan_id = s.id
      WHERE 1=1
    `;
    const params = [];
    if (dari) { query += ' AND pb.tanggal >= ?'; params.push(dari); }
    if (sampai) { query += ' AND pb.tanggal <= ?'; params.push(sampai); }
    if (kelompok_id) { query += ' AND pb.kelompok_id = ?'; params.push(kelompok_id); }
    query += ' ORDER BY pb.tanggal DESC';

    const rows = db.prepare(query).all(...params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/fcr', (req, res) => {
  try {
    const { dari, sampai } = req.query;
    const startDate = dari || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const endDate = sampai || new Date().toISOString().split('T')[0];

    const totalPakan = db.prepare(`
      SELECT SUM(pb.jumlah) as total_pakan
      FROM pemberian_pakan pb
      WHERE pb.tanggal BETWEEN ? AND ?
    `).get(startDate, endDate);

    const totalProduksi = db.prepare(`
      SELECT SUM(jumlah_telur) as total_telur
      FROM produksi_telur
      WHERE tanggal BETWEEN ? AND ?
    `).get(startDate, endDate);

    const fcr = totalProduksi.total_telur && totalProduksi.total_telur > 0
      ? (totalPakan.total_pakan / (totalProduksi.total_telur * 0.065)).toFixed(2)
      : '0';

    res.json({
      total_pakan_kg: totalPakan.total_pakan || 0,
      total_telur: totalProduksi.total_telur || 0,
      fcr: parseFloat(fcr)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  const { kelompok_id, pakan_id, tanggal, jumlah, keterangan } = req.body;
  if (!kelompok_id || !pakan_id || !tanggal || !jumlah) {
    return res.status(400).json({ error: 'Field wajib: kelompok_id, pakan_id, tanggal, jumlah' });
  }
  const jml = parseFloat(jumlah);
  try {
    // Cek stok
    const stok = db.prepare('SELECT stok_saat_ini, nama_pakan FROM stok_pakan WHERE id = ?').get(pakan_id);
    if (stok.stok_saat_ini < jml) {
      return res.status(400).json({ error: `Stok ${stok.nama_pakan} tidak mencukupi (tersisa ${stok.stok_saat_ini} kg)` });
    }

    db.prepare(`
      INSERT INTO pemberian_pakan (kelompok_id, pakan_id, tanggal, jumlah, keterangan)
      VALUES (?, ?, ?, ?, ?)
    `).run(kelompok_id, pakan_id, tanggal, jml, keterangan || '');

    // Kurangi stok
    db.prepare('UPDATE stok_pakan SET stok_saat_ini = stok_saat_ini - ? WHERE id = ?').run(jml, pakan_id);

    res.json({ message: 'Pemberian pakan berhasil dicatat' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  const { kelompok_id, pakan_id, tanggal, jumlah, keterangan } = req.body;
  try {
    const old = db.prepare('SELECT * FROM pemberian_pakan WHERE id = ?').get(req.params.id);
    // Restore stok lama, kurangi stok baru
    db.prepare('UPDATE stok_pakan SET stok_saat_ini = stok_saat_ini + ? WHERE id = ?').run(old.jumlah, old.pakan_id);
    db.prepare('UPDATE stok_pakan SET stok_saat_ini = stok_saat_ini - ? WHERE id = ?').run(parseFloat(jumlah), pakan_id);
    db.prepare(`
      UPDATE pemberian_pakan SET kelompok_id=?, pakan_id=?, tanggal=?, jumlah=?, keterangan=? WHERE id=?
    `).run(kelompok_id, pakan_id, tanggal, parseFloat(jumlah), keterangan || '', req.params.id);
    res.json({ message: 'Data pemberian pakan berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM pemberian_pakan WHERE id = ?').get(req.params.id);
    db.prepare('UPDATE stok_pakan SET stok_saat_ini = stok_saat_ini + ? WHERE id = ?').run(row.jumlah, row.pakan_id);
    db.prepare('DELETE FROM pemberian_pakan WHERE id = ?').run(req.params.id);
    res.json({ message: 'Data pemberian pakan berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
