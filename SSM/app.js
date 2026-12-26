/* Smart Safety Management System - Hybrid Multi-Organization Starter
   Configure SUPABASE_URL and SUPABASE_ANON_KEY before cloud use.
   Never place a service_role key in browser code. */
const SUPABASE_URL = window.SSMS_CONFIG?.supabaseUrl || "YOUR_SUPABASE_PROJECT_URL";
const SUPABASE_ANON_KEY = window.SSMS_CONFIG?.supabaseAnonKey || "YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY";
const MODULES = {
  incidents:["อุบัติเหตุและเหตุการณ์","บันทึกอุบัติเหตุ เหตุการณ์เกือบเกิดอุบัติเหตุ และการสอบสวน"],
  inspections:["ตรวจสอบความปลอดภัย","แผนตรวจพื้นที่ รายการตรวจ และผลการตรวจ"],
  risks:["ประเมินความเสี่ยง","Hazard Identification, Risk Assessment และมาตรการควบคุม"],
  emergency:["อัคคีภัยและเหตุฉุกเฉิน","แผนฉุกเฉิน การซ้อม และอุปกรณ์ระงับเหตุ"],
  training:["อบรมและ компетency","หลักสูตร แผนอบรม ผู้เข้าอบรม และผลประเมิน"],
  ppe:["อุปกรณ์ PPE","ทะเบียน PPE การเบิกจ่าย และวันครบกำหนดเปลี่ยน"],
  capa:["Corrective / Preventive Action","ติดตามข้อบกพร่อง การแก้ไข และป้องกันการเกิดซ้ำ"],
  health:["อาชีวอนามัยและสิ่งแวดล้อม","ติดตามสภาพแวดล้อมในการทำงานและกิจกรรมอาชีวอนามัย"],
  documents:["เอกสารและกฎหมาย","ทะเบียนกฎหมาย ใบอนุญาต เอกสาร และวันหมดอายุ"],
  reports:["รายงานและวิเคราะห์","บันทึกข้อมูลเพื่อจัดทำรายงานและวิเคราะห์ผล"],
  assets:["ทรัพย์สินความปลอดภัย","ทะเบียนอุปกรณ์ความปลอดภัยและกำหนดการบำรุงรักษ"],
  settings:["องค์กรและผู้ใช้งาน","จัดการพื้นที่ทำงานและเตรียมการตั้งค่าผู้ใช้งาน"]
};
const $ = id => document.getElementById(id);
const dbName = "ssms-hybrid-db";
let db, supabaseClient=null, session=null, activeModule="dashboard", currentOrg="local", records=[], syncBusy=false;
const localOrgKey="ssms-local-org-name";
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600)}
function uid(){return crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2)}
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(dbName,1);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains("records"))d.createObjectStore("records",{keyPath:"id"});if(!d.objectStoreNames.contains("meta"))d.createObjectStore("meta",{keyPath:"key"});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function store(name,mode="readonly"){return db.transaction(name,mode).objectStore(name)}
function getAllLocal(){return new Promise((res,rej)=>{const r=store("records").getAll();r.onsuccess=()=>res(r.result||[]);r.onerror=()=>rej(r.error)})}
function saveLocal(record){return new Promise((res,rej)=>{const tx=db.transaction(["records"],"readwrite");tx.objectStore("records").put(record);tx.oncomplete=res;tx.onerror=()=>rej(tx.error)})}
function deleteLocal(id){return new Promise((res,rej)=>{const tx=db.transaction(["records"],"readwrite");tx.objectStore("records").delete(id);tx.oncomplete=res;tx.onerror=()=>rej(tx.error)})}
function setMeta(key,value){return new Promise((res,rej)=>{const tx=db.transaction(["meta"],"readwrite");tx.objectStore("meta").put({key,value});tx.oncomplete=res;tx.onerror=()=>rej(tx.error)})}
function getMeta(key){return new Promise(res=>{const r=store("meta").get(key);r.onsuccess=()=>res(r.result?.value);r.onerror=()=>res(null)})}
function orgId(){return currentOrg==="local"?"local":currentOrg}
function visibleRecords(){return records.filter(r=>r.organization_id===orgId())}
async function refresh(){records=await getAllLocal();render()}
function render(){
  const list=visibleRecords(),pending=list.filter(x=>x.sync_status!=="synced").length;
  $("mTotal").textContent=list.length;$("mOpen").textContent=list.filter(x=>x.status!=="เสร็จสิ้น").length;$("mClosed").textContent=list.filter(x=>x.status==="เสร็จสิ้น").length;$("mPending").textContent=pending;
  $("recentList").innerHTML=list.slice().sort((a,b)=>(b.updated_at||"").localeCompare(a.updated_at||"")).slice(0,6).map(r=>`<div class="recent-item"><div><strong>${esc(r.title)}</strong><small>${esc(MODULES[r.module]?.[0]||r.module)} · ${esc(r.department||"ไม่ระบุแผนก")}</small></div><span class="pill ${r.status==="เสร็จสิ้น"?"done":"open"}">${esc(r.status||"เปิดงาน")}</span></div>`).join("")||'<p class="empty">ยังไม่มีข้อมูล เริ่มต้นโดยเพิ่มรายการแรก</p>';
  $("moduleSummary").innerHTML=Object.entries(MODULES).map(([k,v])=>`<div class="summary-row"><span>${esc(v[0])}</span><b>${list.filter(r=>r.module===k).length}</b></div>`).join("");
  if(activeModule!=="dashboard")renderTable();
}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function switchModule(key){activeModule=key;const dash=key==="dashboard";$("dashboard").classList.toggle("hidden",!dash);$("workspace").classList.toggle("hidden",dash);$("pageTitle").textContent=dash?"ภาพรวม Dashboard":MODULES[key]?.[0]||"ระบบ";$("pageDesc").textContent=dash?"ติดตามสถานะความปลอดภัยขององค์กรแบบรวมศูนย์":MODULES[key]?.[1]||"";document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.module===key));$("newBtn").classList.toggle("hidden",key==="reports"||key==="settings");$("exportBtn").classList.toggle("hidden",key==="settings");if(key==="settings"){$("newBtn").classList.remove("hidden");$("newBtn").textContent="＋ ตั้งค่าองค์กร";}else $("newBtn").textContent="＋ เพิ่มรายการ";render()}
function renderTable(){
 const q=$("searchInput").value.toLowerCase(),st=$("statusFilter").value;
 const arr=visibleRecords().filter(r=>r.module===activeModule).filter(r=>(!st||r.status===st)&&[r.title,r.description,r.department,r.owner].join(" ").toLowerCase().includes(q)).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
 $("recordCount").textContent=`${arr.length} รายการ`;$("recordsBody").innerHTML=arr.map(r=>`<tr><td><strong>${esc(r.title)}</strong><small>${esc(r.description||"")}</small></td><td>${esc(r.department||"-")}</td><td>${esc(r.date||"-")}</td><td>${esc(r.owner||"-")}</td><td><span class="pill ${r.status==="เสร็จสิ้น"?"done":"open"}">${esc(r.status)}</span></td><td class="row-actions"><button class="text-btn" data-edit="${r.id}">แก้ไข</button><button class="text-btn" data-del="${r.id}">ลบ</button></td></tr>`).join("");
 $("emptyState").classList.toggle("hidden",arr.length>0);
}
function openRecord(r=null){$("recordForm").reset();$("recordId").value=r?.id||"";$("formTitle").textContent=r?"แก้ไขรายการ":"เพิ่มรายการ";$("fTitle").value=r?.title||"";$("fDepartment").value=r?.department||"";$("fDate").value=r?.date||new Date().toISOString().slice(0,10);$("fOwner").value=r?.owner||"";$("fStatus").value=r?.status||"เปิดงาน";$("fDescription").value=r?.description||"";$("fRisk").value=r?.risk||"ไม่ระบุ";$("fDue").value=r?.due_date||"";$("recordDialog").showModal()}
async function saveRecord(e){e.preventDefault();const id=$("recordId").value||uid();const prior=records.find(r=>r.id===id);const row={id,organization_id:orgId(),module:activeModule,title:$("fTitle").value.trim(),department:$("fDepartment").value, date:$("fDate").value,owner:$("fOwner").value,status:$("fStatus").value,description:$("fDescription").value,risk:$("fRisk").value,due_date:$("fDue").value,created_at:prior?.created_at||new Date().toISOString(),updated_at:new Date().toISOString(),created_by:session?.user?.id||null,sync_status:"pending"};await saveLocal(row);$("recordDialog").close();await refresh();toast("บันทึกข้อมูลในเครื่องแล้ว");if(navigator.onLine&&session)syncNow()}
async function deleteRecord(id){if(!confirm("ยืนยันลบรายการนี้?"))return;const r=records.find(x=>x.id===id);await deleteLocal(id);if(session&&r?.sync_status==="synced"){const {error}=await supabaseClient.from("safety_records").delete().eq("id",id);if(error)toast("ลบในเครื่องแล้ว แต่ลบ Cloud ไม่สำเร็จ: "+error.message)}await refresh();toast("ลบรายการแล้ว")}
function exportCSV(){const rows=visibleRecords().filter(r=>activeModule==="dashboard"||r.module===activeModule);const cols=["id","organization_id","module","title","department","date","owner","status","description","risk","due_date","updated_at"];const csv=[cols.join(","),...rows.map(r=>cols.map(k=>'"'+String(r[k]??"").replace(/"/g,'""')+'"').join(","))].join("\r\n");download("\uFEFF"+csv,"ssms-export.csv","text/csv;charset=utf-8")}
function download(data,name,type){const a=document.createElement("a"),u=URL.createObjectURL(new Blob([data],{type}));a.href=u;a.download=name;a.click();URL.revokeObjectURL(u)}
async function importJSON(file){try{const data=JSON.parse(await file.text());if(!Array.isArray(data))throw Error("รูปแบบไฟล์ต้องเป็น JSON Array");for(const x of data){if(!x.title||!x.module)continue;await saveLocal({...x,id:x.id||uid(),organization_id:orgId(),updated_at:new Date().toISOString(),sync_status:"pending"})}await refresh();toast("นำเข้าข้อมูลแล้ว")}catch(e){toast("นำเข้าไม่สำเร็จ: "+e.message)}}
function setupSupabase(){if(!window.supabase||SUPABASE_URL.startsWith("YOUR_"))return;supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true}});supabaseClient.auth.onAuthStateChange((_event,s)=>{session=s;updateAuthUI();if(s)setTimeout(loadOrganizations,0)});supabaseClient.auth.getSession().then(({data})=>{session=data.session;updateAuthUI();if(session)loadOrganizations()})}
function updateAuthUI(){$("authBtn").textContent=session?"ออกจากระบบ":"เข้าสู่ระบบ Cloud";$("orgHint").textContent=session?"บัญชี Cloud เชื่อมต่อแล้ว":"โหมด Local / Offline"}
async function login(email,password){if(!supabaseClient)throw Error("ยังไม่ได้ตั้งค่า Supabase URL และ Key ใน app.js");const {error}=await supabaseClient.auth.signInWithPassword({email,password});if(error)throw error}
async function loadOrganizations(){if(!session)return;const {data,error}=await supabaseClient.from("organization_members").select("organization_id,role,organizations(id,name)").eq("user_id",session.user.id).eq("is_active",true);if(error){toast("โหลดรายชื่อองค์กรไม่สำเร็จ: "+error.message);return}const sel=$("orgSelect");sel.innerHTML='<option value="local">พื้นที่ทำงานในเครื่อง</option>';(data||[]).forEach(m=>{const o=document.createElement("option");o.value=m.organization_id;o.textContent=m.organizations?.name||"องค์กร";sel.appendChild(o)});if(data?.length){currentOrg=data[0].organization_id;sel.value=currentOrg;await loadCloudRecords()}else toast("บัญชีนี้ยังไม่ได้เป็นสมาชิกองค์กร")}
async function loadCloudRecords(){if(!session||currentOrg==="local")return;const {data,error}=await supabaseClient.from("safety_records").select("*").eq("organization_id",currentOrg).order("updated_at",{ascending:false}).limit(2000);if(error){toast("โหลด Cloud ไม่สำเร็จ: "+error.message);return}for(const cloud of data||[]){const local=records.find(x=>x.id===cloud.id);if(!local||(local.updated_at||"")<(cloud.updated_at||""))await saveLocal({...cloud,sync_status:"synced"})}await refresh();subscribeRealtime()}
let channel=null;function subscribeRealtime(){if(channel)supabaseClient.removeChannel(channel);channel=supabaseClient.channel("ssms-org-"+currentOrg).on("postgres_changes",{event:"*",schema:"public",table:"safety_records",filter:"organization_id=eq."+currentOrg},async payload=>{if(payload.eventType==="DELETE")await deleteLocal(payload.old.id);else await saveLocal({...payload.new,sync_status:"synced"});await refresh()}).subscribe()}
async function syncNow(){if(syncBusy)return;if(!session||!supabaseClient){toast("ยังไม่ได้เข้าสู่ระบบ Cloud — ข้อมูลถูกเก็บในเครื่อง");return}if(!navigator.onLine){toast("ออฟไลน์อยู่ ข้อมูลจะรอซิงก์");return}syncBusy=true;$("syncBtn").disabled=true;try{const all=await getAllLocal(),pending=all.filter(r=>r.organization_id===currentOrg&&r.sync_status!=="synced");for(const r of pending){const payload={...r};delete payload.sync_status;const {error}=await supabaseClient.from("safety_records").upsert(payload,{onConflict:"id"});if(error)throw error;await saveLocal({...r,sync_status:"synced"})}await refresh();toast(`ซิงก์ข้อมูลสำเร็จ ${pending.length} รายการ`)}catch(e){toast("ซิงก์ไม่สำเร็จ: "+e.message)}finally{syncBusy=false;$("syncBtn").disabled=false}}
function connection(){const online=navigator.onLine;$("connection").textContent=online?"ออนไลน์":"ออฟไลน์";$("connection").classList.toggle("online",online)}
function bind(){
 document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>switchModule(b.dataset.module)));
 $("newBtn").onclick=()=>{if(activeModule==="settings"){$("localOrgName").value=localStorage.getItem(localOrgKey)||"";$("settingsDialog").showModal()}else openRecord()};
 $("recordForm").onsubmit=saveRecord;$("closeDialog").onclick=$("cancelBtn").onclick=()=>$("recordDialog").close();
 $("recordsBody").onclick=e=>{const edit=e.target.dataset.edit,del=e.target.dataset.del;if(edit)openRecord(records.find(r=>r.id===edit));if(del)deleteRecord(del)};
 $("searchInput").oninput=renderTable;$("statusFilter").onchange=renderTable;$("exportBtn").onclick=exportCSV;$("syncBtn").onclick=syncNow;
 $("authBtn").onclick=async()=>{if(session){await supabaseClient.auth.signOut();session=null;currentOrg="local";$("orgSelect").value="local";await refresh();updateAuthUI()}else $("authDialog").showModal()};
 $("closeAuth").onclick=()=>$("authDialog").close();$("localModeBtn").onclick=()=>$("authDialog").close();
 $("authForm").onsubmit=async e=>{e.preventDefault();$("authMessage").textContent="";try{await login($("authEmail").value,$("authPassword").value);$("authDialog").close();toast("เข้าสู่ระบบสำเร็จ")}catch(err){$("authMessage").textContent=err.message}};
 $("orgSelect").onchange=async e=>{currentOrg=e.target.value;if(currentOrg!=="local")await loadCloudRecords();else await refresh()};
 $("settingsForm").onsubmit=e=>{e.preventDefault();localStorage.setItem(localOrgKey,$("localOrgName").value.trim());$("settingsDialog").close();toast("บันทึกชื่อองค์กรในเครื่องแล้ว")};
 $("closeSettings").onclick=$("cancelSettings").onclick=()=>$("settingsDialog").close();
 $("exportBtn").insertAdjacentHTML("afterend",'<label class="btn btn-light" style="cursor:pointer">นำเข้า JSON<input id="importFile" type="file" accept=".json,application/json" hidden></label>');
 $("importFile").onchange=e=>{if(e.target.files[0])importJSON(e.target.files[0]);e.target.value=""};
 window.addEventListener("online",()=>{connection();if(session)syncNow()});window.addEventListener("offline",connection);
}
async function init(){db=await openDB();bind();setupSupabase();connection();const name=localStorage.getItem(localOrgKey);if(name){$("orgSelect").options[0].textContent=name; $("orgHint").textContent="โหมด Local: "+name}await refresh();if("serviceWorker"in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});}
init().catch(e=>{console.error(e);toast("เริ่มระบบไม่สำเร็จ: "+e.message)});