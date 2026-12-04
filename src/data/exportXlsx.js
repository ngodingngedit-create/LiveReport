import * as XLSX from 'xlsx'

export async function exportRowsToXlsx(rows, filename) {
  const data = (rows || []).map((g, i) => ({
    No: i + 1,
    Transaksi: g.id,
    Nama: g.name,
    Email: g.email,
    'No. HP': g.phone,
    Kategori: g.cat,
    Seat: g.seat,
    Status: g.status,
    'Tanggal Check-in': g.date,
    'Waktu Check-in': g.time,
    Media: g.media || '',
  }))
  const ws = XLSX.utils.json_to_sheet(data)
  ws['!cols'] = [{ wch: 5 }, { wch: 14 }, { wch: 24 }, { wch: 28 }, { wch: 18 }, { wch: 16 }, { wch: 10 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 18 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Live Report')
  XLSX.writeFile(wb, filename)
}
