"use client";
import { FormEvent,useCallback,useEffect,useMemo,useState } from "react";
import QRCode from "qrcode";
import { authHeaders,API_URL } from "../admin-auth";
type Room={id:number;room_number:string;qr_token:string;room_type:string;status:string;qr_code:string|null};
type RoomForm={room_number:string;room_type:string;status:string;qr_code:string};
const fresh=():RoomForm=>({room_number:"",room_type:"مفردة",status:"متاحة",qr_code:""});
// رابط QR يحمل الرمز السري للغرفة (qr_token) وليس رقمها؛ الباك إند يرفض أي رمز غير مطابق.
// الصورة تُولَّد محليًا في المتصفح (مكتبة qrcode) فلا يُرسل الرمز السري لأي خدمة خارجية.
function printQr(src:string,roomNumber:string){
 const frame=document.createElement("iframe");
 frame.setAttribute("aria-hidden","true");frame.style.cssText="position:fixed;width:0;height:0;border:0;right:0;bottom:0;visibility:hidden";
 const esc=(v:string)=>v.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
 frame.srcdoc=`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>QR ${esc(roomNumber)}</title><style>@page{margin:12mm}body{margin:0;font-family:Tajawal,Arial,sans-serif;text-align:center;color:#234C45}main{padding-top:30mm}h1{font-size:22pt;margin:0 0 4mm}p{margin:0 0 8mm;font-size:12pt}img{width:70mm;height:70mm}</style></head><body><main><h1>فندق الجابري</h1><p>الغرفة ${esc(roomNumber)} — امسح الرمز لطلب الخدمات</p><img id="qr" src="${esc(src)}" alt=""></main></body></html>`;
 const cleanup=()=>window.setTimeout(()=>frame.remove(),1000);
 frame.onload=()=>{const win=frame.contentWindow,img=frame.contentDocument?.getElementById("qr") as HTMLImageElement|null;if(!win)return;const go=()=>{win.focus();win.addEventListener("afterprint",cleanup,{once:true});win.print();window.setTimeout(cleanup,60000)};if(!img||img.complete)go();else{img.onload=go;img.onerror=()=>{cleanup();alert("تعذر تجهيز صورة رمز QR للطباعة.")}}};
 document.body.appendChild(frame);
}
function RoomQr({roomNumber,token,onRegenerate,busy}:{roomNumber:string;token:string;onRegenerate:()=>void;busy:boolean}){
 const [src,setSrc]=useState(""),[failed,setFailed]=useState(false);
 useEffect(()=>{
  if(!token){setSrc("");return}
  let active=true;setSrc("");setFailed(false);
  const url=`${window.location.origin}/?token=${encodeURIComponent(token)}`;
  QRCode.toDataURL(url,{width:360,margin:1,errorCorrectionLevel:"M"}).then(d=>{if(active)setSrc(d)}).catch(()=>{if(active)setFailed(true)});
  return()=>{active=false};
 },[token]);
 if(!token)return <span>—</span>;
 if(failed)return <span>تعذر توليد الرمز</span>;
 if(!src)return <span>…</span>;
 return <div className="flex flex-col items-center gap-1"><img src={src} alt={`رمز QR للغرفة ${roomNumber}`} width={76} height={76}/><div className="flex gap-1"><a className="table-action" href={src} download={`room-${roomNumber}-qr.png`}>تنزيل</a><button className="table-action" onClick={()=>printQr(src,roomNumber)}>طباعة</button><button className="table-action danger" disabled={busy} title="يُبطل رمز QR الحالي فورًا ويولّد رمزًا جديدًا" onClick={onRegenerate}>{busy?"…":"رمز جديد"}</button></div></div>;
}
export default function RoomsPage(){
 const [rooms,setRooms]=useState<Room[]>([]),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [query,setQuery]=useState(""),[statusFilter,setStatusFilter]=useState("الكل"),[typeFilter,setTypeFilter]=useState("الكل");
 const [isModalOpen,setIsModalOpen]=useState(false),[editing,setEditing]=useState<Room|null>(null),[form,setForm]=useState<RoomForm>(fresh),[regenerating,setRegenerating]=useState<number|null>(null);
 const load=useCallback(async()=>{setLoading(true);setError("");try{const r=await fetch(`${API_URL}/rooms`,{headers:authHeaders(),cache:"no-store"});if(!r.ok)throw Error((await r.json().catch(()=>null))?.message||"تعذر تحميل الغرف");setRooms(await r.json())}catch(e){setError(e instanceof Error?e.message:"تعذر الاتصال بالخادم")}finally{setLoading(false)}},[]);
 useEffect(()=>{void load()},[load]);
 const visible=useMemo(()=>rooms.filter(r=>`${r.room_number} ${r.room_type}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())&&(statusFilter==="الكل"||r.status===statusFilter)&&(typeFilter==="الكل"||r.room_type===typeFilter)),[rooms,query,statusFilter,typeFilter]);
 function openModal(room?:Room){setEditing(room||null);setForm(room?{room_number:room.room_number,room_type:room.room_type,status:room.status,qr_code:room.qr_code||""}:fresh());setError("");setNotice("");setIsModalOpen(true)}
 function closeModal(){if(saving)return;setIsModalOpen(false);setEditing(null);setForm(fresh())}
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setSaving(true);setError("");try{const res=await fetch(`${API_URL}/rooms${editing?`/${editing.id}`:""}`,{method:editing?"PUT":"POST",headers:authHeaders(),body:JSON.stringify(form)});const data=await res.json().catch(()=>null);if(!res.ok)throw Error(data?.message||"تعذر حفظ بيانات الغرفة");setNotice(editing?"تم تحديث بيانات الغرفة":"تمت إضافة الغرفة");setIsModalOpen(false);setEditing(null);setForm(fresh());await load()}catch(e){setError(e instanceof Error?e.message:"حدث خطأ")}finally{setSaving(false)}}
 async function remove(room:Room){if(!window.confirm(`تأكيد حذف الغرفة ${room.room_number}؟`))return;setError("");setNotice("");try{const res=await fetch(`${API_URL}/rooms/${room.id}`,{method:"DELETE",headers:authHeaders()});if(!res.ok){const d=await res.json().catch(()=>null);throw Error(d?.message||"تعذر الحذف؛ قد تكون الغرفة مرتبطة بطلبات")};setNotice("تم حذف الغرفة");await load()}catch(e){setError(e instanceof Error?e.message:"تعذر حذف الغرفة")}}
 async function regenerate(room:Room){if(!window.confirm(`سيتوقف رمز QR الحالي للغرفة ${room.room_number} عن العمل فورًا، ويجب طباعة الرمز الجديد. متابعة؟`))return;setRegenerating(room.id);setError("");setNotice("");try{const res=await fetch(`${API_URL}/rooms/${room.id}/regenerate-token`,{method:"POST",headers:authHeaders()});const d=await res.json().catch(()=>null);if(!res.ok)throw Error(d?.message||"تعذر توليد رمز جديد");setRooms(old=>old.map(x=>x.id===room.id?{...x,...d}:x));setNotice(`تم توليد رمز QR جديد للغرفة ${room.room_number}؛ اطبعه واستبدل القديم.`)}catch(e){setError(e instanceof Error?e.message:"تعذر توليد رمز جديد")}finally{setRegenerating(null)}}
 return <div className="rooms-page"><div className="rooms-heading"><div><p className="page-eyebrow">إدارة الإقامة</p><h2>إدارة الغرف</h2><p>بيانات الغرف وحالاتها من النظام.</p></div><button className="admin-primary add-room-button" onClick={()=>openModal()}>＋ إضافة غرفة</button></div>
 {notice&&<p className="room-notice success" role="status">{notice}</p>}{error&&!isModalOpen&&<p className="room-notice error" role="alert">{error}</p>}
 <section className="room-toolbar"><input aria-label="بحث الغرف" placeholder="ابحث برقم الغرفة أو النوع" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="تصفية الحالة" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option>الكل</option>{Array.from(new Set(rooms.map(x=>x.status))).map(x=><option key={x}>{x}</option>)}</select><select aria-label="تصفية النوع" value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option>الكل</option>{Array.from(new Set(rooms.map(x=>x.room_type))).map(x=><option key={x}>{x}</option>)}</select><span>{visible.length} غرفة</span></section>
 {loading?<div className="room-state">جارٍ تحميل الغرف…</div>:error&&rooms.length===0?<div className="room-state"><b>تعذر تحميل الغرف</b><button className="table-action" onClick={()=>void load()}>إعادة المحاولة</button></div>:visible.length===0?<div className="room-state"><b>{rooms.length?"لا توجد نتائج مطابقة":"لا توجد غرف مسجلة"}</b><p>{rooms.length?"غيّر البحث أو التصفية.":"أضف أول غرفة للبدء."}</p></div>:<div className="admin-table-wrap room-table"><table className="admin-table"><thead><tr><th>رقم الغرفة</th><th>النوع</th><th>الحالة</th><th>رمز QR</th><th>الإجراءات</th></tr></thead><tbody>{visible.map(r=><tr key={r.id}><td><b>{r.room_number}</b></td><td>{r.room_type}</td><td><span className="status-pill">{r.status}</span></td><td><RoomQr roomNumber={r.room_number} token={r.qr_token} busy={regenerating===r.id} onRegenerate={()=>void regenerate(r)}/></td><td><button className="table-action" onClick={()=>openModal(r)}>تعديل</button><button className="table-action danger" onClick={()=>void remove(r)}>حذف</button></td></tr>)}</tbody></table></div>}
 {isModalOpen&&<div className="room-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)closeModal()}}><form className="room-modal" role="dialog" aria-modal="true" aria-labelledby="room-modal-title" onSubmit={submit}><button type="button" className="modal-close" aria-label="إغلاق" onClick={closeModal}>×</button><h3 id="room-modal-title">{editing?"تعديل غرفة":"إضافة غرفة"}</h3><label>رقم الغرفة<input autoFocus required maxLength={30} value={form.room_number} onChange={e=>setForm({...form,room_number:e.target.value})}/></label><label>نوع الغرفة<select value={form.room_type} onChange={e=>setForm({...form,room_type:e.target.value})}>{["مفردة","مزدوجة","جناح"].map(x=><option key={x}>{x}</option>)}</select></label><label>الحالة<input required value={form.status} onChange={e=>setForm({...form,status:e.target.value})}/></label><label>رمز QR<input value={form.qr_code} onChange={e=>setForm({...form,qr_code:e.target.value})}/></label>{error&&<p className="room-notice error">{error}</p>}<div className="room-modal-actions"><button type="button" className="table-action" disabled={saving} onClick={closeModal}>إلغاء</button><button className="admin-primary" disabled={saving}>{saving?"جارٍ الحفظ…":"حفظ"}</button></div></form></div>}
 </div>
}
