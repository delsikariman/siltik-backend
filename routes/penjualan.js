const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  try {
    const { dari, sampai, limit = 50, offset = 0 } = req.query;
    let query = `
      SELECT t.*, p.telepon as pelanggan_telepon, p.alamat as pelanggan_alamat
      FROM transaksi_penjualan t
      LEFT JOIN pelanggan p ON t.pelanggan_id = p.id
      WHERE 1=1
    `;
    const params = [];
    if (dari) { query += ' AND t.tanggal >= ?'; params.push(dari); }
    if (sampai) { query += ' AND t.tanggal <= ?'; params.push(sampai); }
    query += ' ORDER BY t.tanggal DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    const rows = db.prepare(query).all(...params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/statistik', (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const thisMonthStart = new Date();
    thisMonthStart.setDate(1);
    const startStr = thisMonthStart.toISOString().split('T')[0];

    const bulan = db.prepare(`
      SELECT SUM(total) as pendapatan, SUM(jumlah_telur) as jumlah_telur, COUNT(*) as transaksi
      FROM transaksi_penjualan WHERE tanggal >= ?
    `).get(startStr);

    const hariIni = db.prepare(`
      SELECT SUM(total) as pendapatan FROM transaksi_penjualan WHERE tanggal = ?
    `).get(today);

    // HPP per butir (biaya pakan total / total telur bulan ini)
    const biayaPakan = db.prepare(`
      SELECT SUM(pb.jumlah * s.harga_beli) as total_biaya
      FROM pemberian_pakan pb JOIN stok_pakan s ON pb.pakan_id = s.id
      WHERE pb.tanggal >= ?
    `).get(startStr);

    const hpp = bulan.jumlah_telur && bulan.jumlah_telur > 0
      ? ((biayaPakan.total_biaya || 0) / bulan.jumlah_telur).toFixed(0)
      : '0';

    res.json({
      pendapatan_bulan: bulan.pendapatan || 0,
      jumlah_telur_bulan: bulan.jumlah_telur || 0,
      jumlah_transaksi: bulan.transaksi || 0,
      pendapatan_hari: hariIni.pendapatan || 0,
      hpp_per_butir: parseFloat(hpp)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/grafik-bulanan', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT strftime('%Y-%m', tanggal) as bulan,
        SUM(total) as pendapatan, SUM(jumlah_telur) as jumlah_telur, COUNT(*) as transaksi
      FROM transaksi_penjualan
      WHERE tanggal >= date('now', '-6 months')
      GROUP BY strftime('%Y-%m', tanggal)
      ORDER BY bulan
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  const { tanggal, pelanggan_id, pembeli, jumlah_telur, harga_satuan, grade, keterangan } = req.body;
  if (!tanggal || !pembeli || !jumlah_telur || !harga_satuan) {
    return res.status(400).json({ error: 'Field wajib: tanggal, pembeli, jumlah_telur, harga_satuan' });
  }
  const total = parseInt(jumlah_telur) * parseFloat(harga_satuan);
  try {
    const result = db.prepare(`
      INSERT INTO transaksi_penjualan (tanggal, pelanggan_id, pembeli, jumlah_telur, harga_satuan, total, grade, keterangan)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(tanggal, pelanggan_id || null, pembeli, parseInt(jumlah_telur), parseFloat(harga_satuan), total, grade || 'A', keterangan || '');

    // Update total pembelian pelanggan
    if (pelanggan_id) {
      db.prepare('UPDATE pelanggan SET total_pembelian = total_pembelian + ? WHERE id = ?').run(total, pelanggan_id);
    }

    // Otomatis catat ke keuangan
    db.prepare(`
      INSERT INTO keuangan (tanggal, jenis, kategori, keterangan, jumlah)
      VALUES (?, 'Pemasukan', 'Penjualan Telur', ?, ?)
    `).run(tanggal, `Penjualan ${jumlah_telur} butir telur ke ${pembeli}`, total);

    res.json({ id: result.lastInsertRowid, message: 'Penjualan berhasil dicatat' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  const { tanggal, pelanggan_id, pembeli, jumlah_telur, harga_satuan, grade, keterangan } = req.body;
  const total = parseInt(jumlah_telur) * parseFloat(harga_satuan);
  try {
    db.prepare(`
      UPDATE transaksi_penjualan SET tanggal=?, pelanggan_id=?, pembeli=?, jumlah_telur=?, harga_satuan=?, total=?, grade=?, keterangan=?
      WHERE id=?
    `).run(tanggal, pelanggan_id || null, pembeli, parseInt(jumlah_telur), parseFloat(harga_satuan), total, grade || 'A', keterangan || '', req.params.id);
    res.json({ message: 'Data penjualan berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM transaksi_penjualan WHERE id = ?').run(req.params.id);
    res.json({ message: 'Data penjualan berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
