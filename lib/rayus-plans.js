'use strict';
const contract={months:12,renew:false,installments:12};
const PLANS=Object.freeze({
 start:Object.freeze({...contract,id:'start',name:'R1',monthly:14900,annual:118800,annualInstallmentEstimate:12089}),
 r0:Object.freeze({id:'r0',name:'R30',monthly:25000,annual:null}),
 z01:Object.freeze({id:'z01',name:'Z01',monthly:1,annual:null}),
 pro:Object.freeze({id:'pro',name:'R2',monthly:null,annual:718800,annualInstallmentEstimate:59900}),
 business:Object.freeze({...contract,id:'business',name:'Empresarial',monthly:null,annual:1196400,annualInstallmentEstimate:99700})
});
const getPlan=id=>typeof id==='string'&&Object.hasOwn(PLANS,id)?PLANS[id]:null;
const isEnabled=id=>id==='start'||id==='r0';
const orderPlan=o=>getPlan(o?.plan)||PLANS.start;
const annualPrice=o=>orderPlan(o).id==='start'&&[3990,3999,7990].includes(o?.amount_cents)?o.amount_cents*12:orderPlan(o).annual;
const rank=id=>({r0:1,z01:1,start:1,pro:2,business:3,owner:4})[id]||0;
module.exports={PLANS,getPlan,isEnabled,orderPlan,annualPrice,rank};
