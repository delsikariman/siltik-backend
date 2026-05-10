const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT s.*,
        CASE WHEN s.stok_saat_ini <= s.min_stok THEN 1 ELSE 0 END as stok_menipis
      FROM stok_pakan s ORDER BY s.nama_pakan
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  const { nama_pakan, satuan, stok_awal, harga_beli, min_stok, keterangan } = req.body;
  if (!nama_pakan) return res.status(400).json({ error: 'Nama pakan wajib diisi' });
  try {
    const stok = parseFloat(stok_awal || 0);
    const result = db.prepare(`
      INSERT INTO stok_pakan (nama_pakan, satuan, stok_awal, stok_saat_ini, harga_beli, min_stok, keterangan)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(nama_pakan, satuan || 'kg', stok, stok, parseFloat(harga_beli || 0), parseFloat(min_stok || 0), keterangan || '');
    res.json({ id: result.lastInsertRowid, message: 'Stok pakan berhasil ditambahkan' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  const { nama_pakan, satuan, stok_awal, stok_saat_ini, harga_beli, min_stok, keterangan } = req.body;
  try {
    db.prepare(`
      UPDATE stok_pakan SET nama_pakan=?, satuan=?, stok_awal=?, stok_saat_ini=?, harga_beli=?, min_stok=?, keterangan=?
      WHERE id=?
    `).run(nama_pakan, satuan, parseFloat(stok_awal), parseFloat(stok_saat_ini), parseFloat(harga_beli), parseFloat(min_stok), keterangan || '', req.params.id);
    res.json({ message: 'Stok pakan berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM stok_pakan WHERE id = ?').run(req.params.id);
    res.json({ message: 'Data pakan berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Pembelian pakan
router.get('/pembelian', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT pb.*, s.nama_pakan, s.satuan
      FROM pembelian_pakan pb
      JOIN stok_pakan s ON pb.pakan_id = s.id
      ORDER BY pb.tanggal DESC
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/pembelian', (req, res) => {
  const { pakan_id, tanggal, jumlah, harga_satuan, supplier, keterangan } = req.body;
  if (!pakan_id || !tanggal || !jumlah) {
    return res.status(400).json({ error: 'Field wajib: pakan_id, tanggal, jumlah' });
  }
  const jml = parseFloat(jumlah);
  const harga = parseFloat(harga_satuan || 0);
  const total = jml * harga;
  try {
    db.prepare(`
      INSERT INTO pembelian_pakan (pakan_id, tanggal, jumlah, harga_satuan, total, supplier, keterangan)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(pakan_id, tanggal, jml, harga, total, supplier || '', keterangan || '');

    // Update stok
    db.prepare('UPDATE stok_pakan SET stok_saat_ini = stok_saat_ini + ? WHERE id = ?').run(jml, pakan_id);

    res.json({ message: 'Pembelian pakan berhasil dicatat' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
