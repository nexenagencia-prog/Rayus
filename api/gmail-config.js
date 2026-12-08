'use strict';
// Private test client remains owner-only. Production needs a separate verified OAuth client.
const {requireUser}=require('../lib/rayus-auth');
const valid=id=>/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id);
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');
 if(req.method!=='GET')return res.status(405).json({error:'Método não permitido'});
 const id=String(process.env.GOOGLE_GMAIL_CLIENT_ID||'').trim();
 const publicId=String(process.env.RAYUS_GMAIL_PUBLIC_CLIENT_ID||'').trim();
 const configured=valid(id),pilot=process.env.RAYUS_GMAIL_PILOT==='1',ownerConfigured=!!process.env.RAYUS_OWNER_ID;
 const publicEnabled=process.env.RAYUS_GMAIL_PUBLIC_VERIFIED==='1'&&valid(publicId)&&publicId!==id;
 if(req.query?.action==='health')return res.status((configured&&pilot&&ownerConfigured)||publicEnabled?200:503).json({configured,pilot,ownerConfigured,publicEnabled});
 const u=await requireUser(req,res);if(!u)return;
 const ownerPilot=pilot&&configured&&ownerConfigured&&u.id===process.env.RAYUS_OWNER_ID;
 const enabled=publicEnabled||ownerPilot;
 return res.status(200).json({enabled,clientId:publicEnabled?publicId:ownerPilot?id:null,sessionLimit:enabled?(publicEnabled?200:20):0});
};
