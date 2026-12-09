// Public guest endpoint. Access code and attempt limits are checked atomically by the DB.
const allowedOrigin="https://infobwd.github.io";
const exam="radicals-20261203";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const digits=(s:string)=>s.replace(/[๐-๙]/g,c=>String(c.charCodeAt(0)-0x0e50));
const cors={"Access-Control-Allow-Origin":allowedOrigin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type,apikey,authorization","Cache-Control":"no-store","Vary":"Origin"};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:cors});
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("Origin");
 if(origin&&origin!==allowedOrigin)return reply({error:"ORIGIN_DENIED"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return reply({error:"METHOD"},405);
 try{
  if(Number(req.headers.get("content-length")||0)>8192)return reply({error:"INVALID_INPUT"},400);
  const raw=await req.text();if(raw.length>8192)return reply({error:"INVALID_INPUT"},400);
  let b;try{b=JSON.parse(raw)}catch{return reply({error:"INVALID_INPUT"},400)}
  if(!b||typeof b!=="object"||typeof b.receipt!=="string"||!uuid.test(b.receipt))return reply({error:"INVALID_INPUT"},400);
  let fn:string,params:Record<string,unknown>;
  if(b.action==="receipt"){fn="yth_assessment_receipt";params={p_exam:exam,p_receipt:b.receipt}}
  else if(b.action==="submit"){
   if(typeof b.name!=="string"||typeof b.classroom!=="string"||typeof b.number!=="string"||typeof b.code!=="string"||!Array.isArray(b.answers))return reply({error:"INVALID_INPUT"},400);
   const name=b.name.normalize("NFKC").trim().replace(/\s+/g," ");
   const classroom=digits(b.classroom.normalize("NFKC")).replace(/\s+/g,"").toLowerCase();
   const n=digits(b.number.trim());const code=b.code.trim();
   if(!name||name.length>120||!classroom||classroom.length>32||!/^\d{1,3}$/.test(n)||Number(n)<1||!/^[A-Za-z0-9]{12,40}$/.test(code)||b.answers.length!==30||!b.answers.every((v:unknown,i:number)=>(i<10?["ถูก","ผิด"]:["ก","ข","ค","ง"]).includes(v as string)))return reply({error:"INVALID_INPUT"},400);
   fn="yth_assessment_submit";params={p_exam:exam,p_receipt:b.receipt,p_code:code,p_name:name,p_class:classroom,p_number:Number(n),p_answers:b.answers};
  }else return reply({error:"INVALID_INPUT"},400);
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!key)return reply({error:"UNAVAILABLE"},503);
  const response=await fetch(url+"/rest/v1/rpc/"+fn,{method:"POST",headers:{"apikey":key,"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(params)});
  if(!response.ok)return reply({error:"UNAVAILABLE"},503);
  const result=await response.json();
  if(result.error)return reply(result,result.error==="NOT_FOUND"?404:result.error==="UNAVAILABLE"?503:400);
  return reply(result);
 }catch{return reply({error:"UNAVAILABLE"},503)}
});
