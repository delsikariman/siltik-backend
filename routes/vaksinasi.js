const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const rows = db.prepare(`
      SELECT v.*, k.nama as kelompok_nama, k.kandang,
        CASE
          WHEN v.tanggal_vaksin > ? THEN 'Terjadwal'
          WHEN v.tanggal_booster IS NOT NULL AND v.tanggal_booster <= date(?, '+7 days') AND v.tanggal_booster >= ? THEN 'Segera Booster'
          ELSE 'Selesai'
        END as status_jadwal,
        CASE WHEN v.tanggal_booster IS NOT NULL AND v.tanggal_booster <= date(?, '+7 days') AND v.tanggal_booster >= ? THEN 1 ELSE 0 END as perlu_booster
      FROM vaksinasi v
      JOIN kelompok_itik k ON v.kelompok_id = k.id
      ORDER BY v.tanggal_vaksin DESC
    `).all(today, today, today, today, today);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/jadwal-mendatang', (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const sevenDays = new Date();
    sevenDays.setDate(sevenDays.getDate() + 14);
    const rows = db.prepare(`
      SELECT v.*, k.nama as kelompok_nama, k.kandang
      FROM vaksinasi v
      JOIN kelompok_itik k ON v.kelompok_id = k.id
      WHERE (v.tanggal_vaksin BETWEEN ? AND ?) OR (v.tanggal_booster BETWEEN ? AND ?)
      ORDER BY COALESCE(v.tanggal_booster, v.tanggal_vaksin)
    `).all(today, sevenDays.toISOString().split('T')[0], today, sevenDays.toISOString().split('T')[0]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  const { kelompok_id, jenis_vaksin, tanggal_vaksin, tanggal_booster, dosis, petugas, keterangan } = req.body;
  if (!kelompok_id || !jenis_vaksin || !tanggal_vaksin) {
    return res.status(400).json({ error: 'Field wajib: kelompok_id, jenis_vaksin, tanggal_vaksin' });
  }
  try {
    const result = db.prepare(`
      INSERT INTO vaksinasi (kelompok_id, jenis_vaksin, tanggal_vaksin, tanggal_booster, dosis, petugas, keterangan)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(kelompok_id, jenis_vaksin, tanggal_vaksin, tanggal_booster || null, dosis || '', petugas || '', keterangan || '');
    res.json({ id: result.lastInsertRowid, message: 'Jadwal vaksinasi berhasil dicatat' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  const { kelompok_id, jenis_vaksin, tanggal_vaksin, tanggal_booster, dosis, petugas, keterangan } = req.body;
  try {
    db.prepare(`
      UPDATE vaksinasi SET kelompok_id=?, jenis_vaksin=?, tanggal_vaksin=?, tanggal_booster=?, dosis=?, petugas=?, keterangan=?
      WHERE id=?
    `).run(kelompok_id, jenis_vaksin, tanggal_vaksin, tanggal_booster || null, dosis || '', petugas || '', keterangan || '', req.params.id);
    res.json({ message: 'Jadwal vaksinasi berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM vaksinasi WHERE id = ?').run(req.params.id);
    res.json({ message: 'Data vaksinasi berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
