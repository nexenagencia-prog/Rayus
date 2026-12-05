'use strict';
// OAuth client ID is public. Do not expose any client secret or refresh token.
module.exports=async(req,res)=>{
 if(!await require('../lib/rayus-auth').requireUser(req,res))return;
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET')return res.status(405).json({error:'Método não permitido'});
 const id=String(process.env.GOOGLE_GMAIL_CLIENT_ID||'').trim();
 const enabled=process.env.RAYUS_GMAIL_PILOT==='1'&&/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id);
 return res.status(200).json({enabled,clientId:enabled?id:null});
};