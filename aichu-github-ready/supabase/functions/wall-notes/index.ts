import { createClient } from "npm:@supabase/supabase-js@2"

const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!)
Deno.serve(async req=>{
  const origin=req.headers.get("origin")
  if(origin!=="https://aichuuu.com" && origin!=="https://www.aichuuu.com") return new Response(null,{status:403})
  const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET,POST,OPTIONS",
    "Access-Control-Allow-Headers":"content-type","Vary":"Origin","Cache-Control":"no-store"}
  const reply=(data:unknown,status=200)=>Response.json(data,{headers,status})
  if(req.method==="OPTIONS")return new Response(null,{headers,status:204})
  if(req.method==="GET"){
    const {data,error}=await db.from("office_notes").select("id,message").eq("hidden",false).order("created_at",{ascending:false}).limit(6)
    return error?reply({},503):reply(data)
  }
  if(req.method!=="POST")return reply({},405)
  if(!req.headers.get("content-type")?.startsWith("application/json")||Number(req.headers.get("content-length"))>2048)return reply({},400)
  const input=await req.json().catch(()=>null)
  if(typeof input?.message!=="string")return reply({},400)
  const message=input.message.trim().replace(/\s+/gu," ")
  if(!message||message.length>100||/https?:|www\.|[\u0000-\u001f]/i.test(message))return reply({},400)
  const {data,error}=await db.rpc("post_office_note",{body:message})
  if(error)return reply({},503)
  return data?reply({id:data,message},201):reply({},429)
})
