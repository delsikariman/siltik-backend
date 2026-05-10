const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  try {
    const { kelompok_id, status } = req.query;
    let query = `
      SELECT k.*, ki.nama as kelompok_nama, ki.kandang
      FROM kesehatan k
      JOIN kelompok_itik ki ON k.kelompok_id = ki.id
      WHERE 1=1
    `;
    const params = [];
    if (kelompok_id) { query += ' AND k.kelompok_id = ?'; params.push(kelompok_id); }
    if (status) { query += ' AND k.status = ?'; params.push(status); }
    query += ' ORDER BY k.tanggal DESC';
    const rows = db.prepare(query).all(...params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  const { kelompok_id, tanggal, gejala, diagnosa, obat, tindakan, status, jumlah_sakit, keterangan } = req.body;
  if (!kelompok_id || !tanggal) {
    return res.status(400).json({ error: 'Field wajib: kelompok_id, tanggal' });
  }
  try {
    const result = db.prepare(`
      INSERT INTO kesehatan (kelompok_id, tanggal, gejala, diagnosa, obat, tindakan, status, jumlah_sakit, keterangan)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(kelompok_id, tanggal, gejala || '', diagnosa || '', obat || '', tindakan || '', status || 'Sehat', parseInt(jumlah_sakit || 0), keterangan || '');
    res.json({ id: result.lastInsertRowid, message: 'Data kesehatan berhasil dicatat' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  const { kelompok_id, tanggal, gejala, diagnosa, obat, tindakan, status, jumlah_sakit, keterangan } = req.body;
  try {
    db.prepare(`
      UPDATE kesehatan SET kelompok_id=?, tanggal=?, gejala=?, diagnosa=?, obat=?, tindakan=?, status=?, jumlah_sakit=?, keterangan=?
      WHERE id=?
    `).run(kelompok_id, tanggal, gejala || '', diagnosa || '', obat || '', tindakan || '', status || 'Sehat', parseInt(jumlah_sakit || 0), keterangan || '', req.params.id);
    res.json({ message: 'Data kesehatan berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM kesehatan WHERE id = ?').run(req.params.id);
    res.json({ message: 'Data kesehatan berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
