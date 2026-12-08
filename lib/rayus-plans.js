'use strict';
const PLANS=Object.freeze({
 start:Object.freeze({id:'start',name:'Start',monthly:7990,annual:95880}),
 pro:Object.freeze({id:'pro',name:'Pro',monthly:14900,annual:178800}),
 business:Object.freeze({id:'business',name:'Business',monthly:29900,annual:358800})
});
const getPlan=id=>typeof id==='string'&&Object.hasOwn(PLANS,id)?PLANS[id]:null;
const isEnabled=(id,env=process.env)=>id==='start'||(id==='pro'&&env.RAYUS_PRO_ACTIVE!=='0')||(id==='business'&&env.RAYUS_BUSINESS_ACTIVE!=='0');
const orderPlan=o=>getPlan(o?.plan)||PLANS.start;
const annualPrice=o=>orderPlan(o).id==='start'&&[3990,3999].includes(o?.amount_cents)?o.amount_cents*12:orderPlan(o).annual;
const rank=id=>({start:1,pro:2,business:3,owner:4})[id]||0;
module.exports={PLANS,getPlan,isEnabled,orderPlan,annualPrice,rank};
