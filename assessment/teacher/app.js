"use strict";
const $=id=>document.getElementById(id),auth=window.YingTeacherAuth,origin="https://zutekwbsqdhcnvcppvjx.supabase.co",key="sb_publishable_14-5ToUx5e2kBPUc5-vqKA_tJUCxGxX",exam="radicals-20261203";
let settings=null,submissions=[],current=null,busy=false;
const status=s=>{$("status").textContent=s};
const text=(tag,value)=>{const el=document.createElement(tag);el.textContent=String(value??"");return el};
async function request(path,options={}){
 const token=await auth.teacherAccessToken();if(!token)throw new Error("NO_AUTH");
 const headers={"apikey":key,"Authorization":"Bearer "+token,"Accept":"application/json"};
 if(options.body){headers["Content-Type"]="application/json";headers.Prefer="return=representation"}
 const res=await fetch(origin+"/rest/v1/"+path,{method:options.method||"GET",headers,body:options.body?JSON.stringify(options.body):undefined,cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"});
 if(!res.ok)throw new Error("REQUEST_FAILED");return res.json()
}
function clear(){settings=null;submissions=[];current=null;$("dashboard").hidden=true;$("login").hidden=false;$("code").value="";$("who").textContent="";$("rows").replaceChildren();$("items").replaceChildren();$("filter").replaceChildren(new Option("ทุกห้อง",""));["students","attempts","average"].forEach(id=>$(id).textContent="—")}
function setSettings(s){settings=s;$("code").value=s.access_code;$("maxAttempts").value=String(s.max_attempts);$("isOpen").checked=s.is_open;$("showScore").checked=s.show_score;$("showAnswers").checked=s.show_answers;$("showAnswers").disabled=s.show_answers;$("isOpen").disabled=s.show_answers}
function selected(){return submissions.filter(r=>!$("filter").value||r.classroom===$("filter").value)}
function render(){
 const data=selected();$("students").textContent=new Set(data.map(r=>r.classroom+"|"+r.student_number)).size;$("attempts").textContent=data.length;$("average").textContent=data.length?(data.reduce((n,r)=>n+r.score,0)/data.length).toFixed(2):"—";
 const rows=$("rows");rows.replaceChildren();
 for(const r of data){const tr=document.createElement("tr");[r.classroom,r.student_number,r.student_name,r.score,new Date(r.submitted_at).toLocaleString("th-TH")].forEach(v=>tr.append(text("td",v)));const td=document.createElement("td"),details=document.createElement("details");details.append(text("summary","ดูคำตอบ"),text("p",r.answers.map((a,i)=>(i+1)+". "+a+" ("+(r.item_correct[i]?"ถูก":"ผิด")+")").join(" · ")));td.append(details);tr.append(td);rows.append(tr)}
 if(!data.length){const td=text("td","ยังไม่มีผลการสอบ");td.colSpan=6;const tr=document.createElement("tr");tr.append(td);rows.append(tr)}
 const items=$("items");items.replaceChildren();for(let i=0;i<30;i++){const n=data.filter(r=>r.item_correct[i]).length;const tr=document.createElement("tr");[i+1,n,data.length-n,data.length?(100*n/data.length).toFixed(1)+"%":"—"].forEach(v=>tr.append(text("td",v)));items.append(tr)}
}
async function load(){if(busy)return;busy=true;status("กำลังอ่านข้อมูล...");try{
 current=await auth.currentTeacher();if(!current){clear();status("กรุณาเข้าสู่ระบบครู");return}
 const s=await request("yth_assessment_settings?id=eq."+exam+"&select=id,title,access_code,is_open,max_attempts,show_score,show_answers");
 if(s.length!==1){clear();status("บัญชีนี้ยังไม่ได้รับมอบหมายแบบทดสอบ หรือฐานข้อมูลยังไม่พร้อม");return}
 const records=await request("yth_assessment_submissions?exam_id=eq."+exam+"&select=classroom,student_number,student_name,score,answers,item_correct,submitted_at&order=classroom.asc,student_number.asc,submitted_at.desc&limit=500");
 const prev=$("filter").value;submissions=records;setSettings(s[0]);$("filter").replaceChildren(new Option("ทุกห้อง",""),...[...new Set(records.map(r=>r.classroom))].sort().map(v=>new Option(v,v)));$("filter").value=[...$("filter").options].some(o=>o.value===prev)?prev:"";$("who").textContent=current.email;$("login").hidden=true;$("dashboard").hidden=false;render();status("อัปเดตข้อมูลแล้ว")
 }catch(e){clear();status("อ่านข้อมูลไม่ได้ โปรดตรวจสอบการเชื่อมต่อหรือเข้าสู่ระบบใหม่")}finally{busy=false}}
$("logout").onclick=async()=>{if(busy)return;await auth.signOut();clear();status("ออกจากระบบแล้ว")};
$("retry").onclick=load;$("refresh").onclick=load;$("filter").onchange=render;
$("generate").onclick=()=>{$("code").value=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,"0")).join("")};
$("settingsForm").onsubmit=async e=>{e.preventDefault();if(!settings||busy)return;const body={access_code:$("code").value.trim(),is_open:$("isOpen").checked,max_attempts:Number($("maxAttempts").value),show_score:$("showScore").checked,show_answers:$("showAnswers").checked};if(body.is_open&&!/^[A-Za-z0-9]{12,40}$/.test(body.access_code)){status("สร้างรหัส 12–40 ตัวก่อนเปิดรับ");return}if(body.is_open&&body.show_answers){status("ต้องปิดรับคำตอบก่อนเปิดเผยเฉลย");return}if(body.show_answers&&!settings.show_answers&&!confirm("เปิดเผยเฉลยแล้วจะเปิดสอบชุดนี้ใหม่ไม่ได้ ยืนยันหรือไม่?"))return;
 busy=true;$("save").disabled=true;try{const s=await request("yth_assessment_settings?id=eq."+exam,{method:"PATCH",body});if(s.length!==1)throw Error();setSettings(s[0]);status("บันทึกการตั้งค่าแล้ว")}catch{status("บันทึกไม่ได้ โปรดตรวจสอบสิทธิ์และการเชื่อมต่อ")}finally{busy=false;$("save").disabled=false}};
const csv=v=>{let s=String(v??"");if(/^[\s]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
$("export").onclick=()=>{const rows=[["ชั้น","เลขที่","ชื่อ–นามสกุล","คะแนนเต็ม","คะแนน","เวลาส่ง",...Array.from({length:30},(_,i)=>"คำตอบ "+(i+1))],...selected().map(r=>[r.classroom,r.student_number,r.student_name,30,r.score,r.submitted_at,...r.answers])];const blob=new Blob(["\uFEFF"+rows.map(r=>r.map(csv).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="yth-radicals-results.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
load();
