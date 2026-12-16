// Fortuna Laundry — Tracker Instansi
// Backend actions: instansi_weight_save and instansi_weight_read.

let trackerRecords = [];
const trackerNumber = value => {
  const n = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const trackerKg = value => new Intl.NumberFormat('id-ID', {maximumFractionDigits:2}).format(trackerNumber(value)) + ' kg';

function normalizeTrackerRows(response) {
  if (Array.isArray(response)) return response.map(x => x && x.json ? x.json : x).filter(Boolean);
  if (response && Array.isArray(response.data)) return response.data.map(x => x && x.json ? x.json : x).filter(Boolean);
  if (response && Array.isArray(response.rows)) return response.rows.map(x => x && x.json ? x.json : x).filter(Boolean);
  if (response && Array.isArray(response.items)) return response.items.map(x => x && x.json ? x.json : x).filter(Boolean);
  const value = response && response.data && typeof response.data === 'object' ? response.data : response;
  if (value && typeof value === 'object' && ('INSTANSI' in value || 'TOTAL_BERAT' in value)) return [value];
  return [];
}

async function loadTracker() {
  const btn = $('trackerRefreshBtn'), icon = $('trackerRefreshIcon');
  if (btn) btn.disabled = true;
  if (icon) icon.className = 'fa-solid fa-spinner fa-spin mr-1';
  try {
    const response = await api('instansi_weight_read', {});
    trackerRecords = normalizeTrackerRows(response).map(row => ({
      INSTANSI: String(row.INSTANSI || row.NAMA_INSTANSI || '').trim().toUpperCase(),
      TOTAL_BERAT: trackerNumber(row.TOTAL_BERAT),
      TANGGAL: String(row.TANGGAL || '').slice(0, 10)
    })).filter(row => row.INSTANSI && row.TANGGAL && row.TOTAL_BERAT > 0);
    renderTracker();
    if (!trackerRecords.length) $('trackerCount').textContent = 'Belum ada catatan berat yang diterima dari server.';
  } catch (error) {
    $('trackerCount').textContent = 'Gagal memuat data Tracker Instansi.';
    $('trackerRows').innerHTML = '<tr><td colspan="3" class="px-4 py-8 text-center text-sm text-red-600">Gagal memuat data. Periksa jalur read n8n.</td></tr>';
    toast(error.message || 'Gagal memuat Tracker Instansi', false);
  } finally {
    if (btn) btn.disabled = false;
    if (icon) icon.className = 'fa-solid fa-rotate-right mr-1';
  }
}

function getFilteredTrackerRows() {
  const from = $('trackerDateFrom')?.value || '';
  const to = $('trackerDateTo')?.value || '';
  const institution = $('trackerFilter')?.value || 'ALL';
  return trackerRecords.filter(row => (!from || row.TANGGAL >= from) && (!to || row.TANGGAL <= to) && (institution === 'ALL' || row.INSTANSI === institution))
    .sort((a,b) => b.TANGGAL.localeCompare(a.TANGGAL) || a.INSTANSI.localeCompare(b.INSTANSI));
}

function renderTracker() {
  const rows = getFilteredTrackerRows();
  const total = rows.reduce((sum,row) => sum + row.TOTAL_BERAT, 0);
  const sumFor = names => rows.filter(row => names.includes(row.INSTANSI)).reduce((sum,row) => sum + row.TOTAL_BERAT, 0);
  if ($('trackerTotalKg')) $('trackerTotalKg').textContent = trackerKg(total);
  if ($('trackerSecata')) $('trackerSecata').textContent = trackerKg(sumFor(['SECATA']));
  if ($('trackerSecaba')) $('trackerSecaba').textContent = trackerKg(sumFor(['SECABA']));
  if ($('trackerPuspomad')) $('trackerPuspomad').textContent = trackerKg(sumFor(['PUSPOMAD']));
  if ($('trackerDiktubasus')) $('trackerDiktubasus').textContent = trackerKg(sumFor(['DIKTUBASUS']));
  if ($('trackerCabareg')) $('trackerCabareg').textContent = trackerKg(sumFor(['CABAREG']));
  if ($('trackerRangeLabel')) {
    const from = $('trackerDateFrom')?.value, to = $('trackerDateTo')?.value;
    $('trackerRangeLabel').textContent = from || to ? (from || 'Awal') + ' — ' + (to || 'Sekarang') : 'Semua tanggal';
  }
  if ($('trackerCount')) $('trackerCount').textContent = rows.length + ' catatan';
  if (!$('trackerRows')) return;
  if (!rows.length) {
    $('trackerRows').innerHTML = '<tr><td colspan="3" class="px-4 py-8 text-center text-sm text-slate-400">Tidak ada catatan pada filter ini.</td></tr>';
    return;
  }
  $('trackerRows').innerHTML = rows.map(row =>
    '<tr class="border-t border-slate-100 hover:bg-slate-50">' +
    '<td class="px-4 py-3 text-sm font-semibold whitespace-nowrap">' + esc(row.TANGGAL) + '</td>' +
    '<td class="px-4 py-3 text-sm font-bold">' + esc(row.INSTANSI) + '</td>' +
    '<td class="px-4 py-3 text-sm font-extrabold text-right whitespace-nowrap">' + trackerKg(row.TOTAL_BERAT) + '</td></tr>'
  ).join('');
}

async function saveTracker(event) {
  event.preventDefault();
  const instansi = $('trackerInstansi').value;
  const berat = trackerNumber($('trackerBerat').value);
  const tanggal = $('trackerTanggal').value;
  if (!instansi || !tanggal || berat <= 0) return toast('Lengkapi instansi, berat, dan tanggal.', false);
  const btn = $('trackerSaveBtn'), icon = $('trackerSaveIcon'), label = $('trackerSaveText');
  if (btn) btn.disabled = true;
  if (icon) icon.className = 'fa-solid fa-spinner fa-spin mr-1';
  if (label) label.textContent = 'Menyimpan...';
  try {
    await api('instansi_weight_save', {INSTANSI:instansi, TOTAL_BERAT:berat, TANGGAL:tanggal});
    $('trackerForm').reset();
    $('trackerTanggal').value = new Date().toLocaleDateString('en-CA', {timeZone:'Asia/Jakarta'});
    toast('Catatan berat instansi berhasil disimpan.');
    await loadTracker();
  } catch (error) {
    toast(error.message || 'Gagal menyimpan catatan', false);
  } finally {
    if (btn) btn.disabled = false;
    if (icon) icon.className = 'fa-solid fa-floppy-disk mr-1';
    if (label) label.textContent = 'Simpan Catatan';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if ($('trackerTanggal')) $('trackerTanggal').value = new Date().toLocaleDateString('en-CA', {timeZone:'Asia/Jakarta'});
});
