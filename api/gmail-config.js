'use strict';
// The public OAuth client ID is not a secret. Restrict the pilot to the owner until Google verification.
const {requireUser}=require('../lib/rayus-auth');
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET')return res.status(405).json({error:'Método não permitido'});
 const id=String(process.env.GOOGLE_GMAIL_CLIENT_ID||'').trim();
 const configured=/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id);
 const pilot=process.env.RAYUS_GMAIL_PILOT==='1', ownerConfigured=!!process.env.RAYUS_OWNER_ID;
 if(req.query?.action==='health')return res.status(configured&&pilot&&ownerConfigured?200:503).json({configured,pilot,ownerConfigured,publicEnabled:false});
 const u=await requireUser(req,res);if(!u)return;
 const enabled=pilot&&configured&&ownerConfigured&&u.id===process.env.RAYUS_OWNER_ID;
 return res.status(200).json({enabled,clientId:enabled?id:null});
};