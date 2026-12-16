// Fortuna Laundry — KG Tracker
const KG_INSTITUTIONS = ['SECATA','SECABA','PUSPOMAD','DIKTUBASUS','CABAREG'];
let kgTrackerRows = [];

function kgTodayWIB(){
  const parts = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const v = Object.fromEntries(parts.map(p=>[p.type,p.value]));
  return v.year+'-'+v.month+'-'+v.day;
}
function kgFormat(value){
  return new Intl.NumberFormat('id-ID',{maximumFractionDigits:2}).format(Number(value)||0);
}
function kgDateLabel(value){
  if(!value) return '-';
  const p=String(value).slice(0,10).split('-');
  return p.length===3 ? p[2]+'/'+p[1]+'/'+p[0] : value;
}
function kgUnwrapRows(payload){
  let value=payload;
  for(let i=0;i<4;i++){
    if(Array.isArray(value)) return value.flatMap(x=>x&&typeof x==='object'&&'json' in x?kgUnwrapRows(x.json):[x]);
    if(!value||typeof value!=='object') return [];
    if(Array.isArray(value.data)){value=value.data;continue;}
    if(Array.isArray(value.rows)){value=value.rows;continue;}
    if(Array.isArray(value.items)){value=value.items;continue;}
    if(value.json&&typeof value.json==='object'){value=value.json;continue;}
    if(value.data&&typeof value.data==='object'){value=value.data;continue;}
    return [value];
  }
  return [];
}
function kgNormalizeRow(row){
  return {
    INSTANSI:String(row?.INSTANSI??row?.instansi??row?.NAMA_INSTANSI??'').trim().toUpperCase(),
    TOTAL_BERAT:Number(String(row?.TOTAL_BERAT??row?.total_berat??row?.BERAT??'0').replace(',','.'))||0,
    TANGGAL:String(row?.TANGGAL??row?.tanggal??'').slice(0,10)
  };
}
async function loadKgTracker(){
  const btn=$('kgRefreshBtn'), icon=$('kgRefreshIcon');
  if(btn)btn.disabled=true;
  if(icon)icon.className='fa-solid fa-spinner fa-spin mr-1';
  try{
    const response=await api('instansi_weight_read',{});
    kgTrackerRows=kgUnwrapRows(response).map(kgNormalizeRow).filter(r=>KG_INSTITUTIONS.includes(r.INSTANSI)&&r.TANGGAL);
    renderKgTracker();
  }catch(error){
    console.error('KG Tracker read error:',error);
    if($('kgHistoryRows'))$('kgHistoryRows').innerHTML='<tr><td colspan="3" class="px-4 py-8 text-center text-sm text-red-600">Gagal membaca data KG. Periksa koneksi webhook dan response n8n.</td></tr>';
    toast('Gagal memuat KG Tracker: '+error.message,false);
  }finally{
    if(btn)btn.disabled=false;
    if(icon)icon.className='fa-solid fa-rotate-right mr-1';
  }
}
function renderKgTracker(){
  const totals=Object.fromEntries(KG_INSTITUTIONS.map(name=>[name,0]));
  let grand=0;
  kgTrackerRows.forEach(row=>{totals[row.INSTANSI]+=row.TOTAL_BERAT;grand+=row.TOTAL_BERAT;});
  if($('kgGrandTotal'))$('kgGrandTotal').textContent=kgFormat(grand);
  if($('kgRecordCount'))$('kgRecordCount').textContent=kgTrackerRows.length+' catatan tersimpan';
  KG_INSTITUTIONS.forEach(name=>{const el=$('kg-total-'+name);if(el)el.textContent=kgFormat(totals[name])+' KG';});
  const sorted=[...kgTrackerRows].sort((a,b)=>b.TANGGAL.localeCompare(a.TANGGAL));
  if($('kgHistoryCount'))$('kgHistoryCount').textContent=sorted.length+' data';
  if(!$('kgHistoryRows'))return;
  $('kgHistoryRows').innerHTML=sorted.length?sorted.map(row=>'<tr class="border-t border-slate-100"><td class="px-4 py-3 text-sm whitespace-nowrap">'+esc(kgDateLabel(row.TANGGAL))+'</td><td class="px-4 py-3 text-sm font-bold">'+esc(row.INSTANSI)+'</td><td class="px-4 py-3 text-sm text-right font-extrabold tabular-nums">'+kgFormat(row.TOTAL_BERAT)+' KG</td></tr>').join(''):'<tr><td colspan="3" class="px-4 py-8 text-center text-sm text-slate-400">Belum ada catatan KG.</td></tr>';
}
async function saveKgRecord(event){
  event.preventDefault();
  const instansi=$('kg-instansi').value;
  const berat=Number(String($('kg-berat').value).replace(',','.'));
  const tanggal=$('kg-tanggal').value;
  if(!KG_INSTITUTIONS.includes(instansi)||!Number.isFinite(berat)||berat<=0||!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)){
    toast('Lengkapi instansi, berat, dan tanggal dengan benar.',false);return;
  }
  const btn=$('kgSaveBtn');
  btn.disabled=true;btn.innerHTML='<i class="fa-solid fa-spinner fa-spin mr-1"></i>Menyimpan...';
  try{
    await api('instansi_weight_save',{INSTANSI:instansi,TOTAL_BERAT:berat,TANGGAL:tanggal});
    $('kg-berat').value='';
    toast('Catatan KG berhasil disimpan.');
    await loadKgTracker();
  }catch(error){
    console.error('KG Tracker save error:',error);
    toast('Gagal menyimpan catatan: '+error.message,false);
  }finally{
    btn.disabled=false;btn.innerHTML='<i class="fa-solid fa-floppy-disk mr-1"></i>Simpan Catatan';
  }
}
document.addEventListener('DOMContentLoaded',()=>{if($('kg-tanggal'))$('kg-tanggal').value=kgTodayWIB();});
