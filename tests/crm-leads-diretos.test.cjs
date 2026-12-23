'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const app=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const state={leads:[
 {id:'one',name:'Primeiro',crmStage:'Novo',crmValue:100,phone:'123',crmHistory:[{message:'Preservar'}]},
 {id:'two',name:'Direto',crmStage:'Leads diretos',crmValue:200},
 {id:'three',name:'Negociando',crmStage:'Em negociação',crmValue:300},
 {id:'four',name:'Venda',crmStage:'Venda concluída',crmValue:400}
]};
let persisted=true,renders=0,closed=0;
const handlers=[],dialog={open:true,close(){this.open=false;closed++}};
const ctx=vm.createContext({state,Date,console,document:{addEventListener:(name,handler)=>handlers.push({name,handler})},
 save:()=>persisted,render:()=>renders++,notify:()=>{},esc:v=>String(v??'').replace(/[&<>"]/g,'?'),
 crmSelected:null,commercialAllowed:()=>true,crmDeskToday:()=> '2026-12-18',crmDeskExamples:[],crmDeskRemoved:new Set(),
 crmDeskPrefs:{},crmDeskIcon:()=>'',confirmedWA:()=>[],prospectEmail:()=>'',crmAvatar:()=>'',crmDeskHeat:()=>'',crmDeskColor:()=>'',crmDeskColorButton:()=>'',crmColorValid:()=>false,field:()=>'',crmDeskLossOpen:new Set(),crmDeskLossReasons:[],
 crmDeskTaskFilter:'all',crmDeskTaskQuery:'',normText:x=>String(x||'').toLowerCase(),rayusCalendarButton:()=>'',rayusGoalButton:()=>'',bulkTab:false,
 $:()=>dialog,crmRoute:()=>({page:'crm'})});
const run=x=>vm.runInContext(x,ctx);
run(app.slice(app.indexOf('const crmProgressStages='),app.indexOf('function crmAvatar(')));
run(app.slice(app.indexOf("let pipelineFilter='Novo'"),app.indexOf('function pipelineMatches(')));
run(app.slice(app.indexOf('function crm(){'),app.indexOf("document.addEventListener('submit',e=>{if(e.target.id==='crmDeskTaskSearch')")));
run(app.slice(app.indexOf('function crmDeskLoss(id)'),app.indexOf('async function crmTeamPanel(id=null)')));
const click=(attr,data)=>{for(const {handler} of handlers)handler({target:{closest:selectors=>selectors.includes('['+attr+']')?{dataset:data,hasAttribute:a=>a===attr}:null}})};
assert.equal(run("crmStage(state.leads[1])"),'Leads diretos');
assert.equal(run("crmProgressIndex('Em negociação')"),2);
assert.equal(run("crmProgressIndex('Venda concluída')"),4);
assert.equal(run("crmProgressIndex('Leads diretos')"),0);
assert.equal(run("pipelineTotals(state.leads).stages['Leads diretos'].count"),1);
assert.equal(run("pipelineTotals(state.leads).open"),600);
let html=run("crm()");
assert(html.includes('data-crm-heat-filter="Leads diretos"'));
assert(html.includes('data-crm-lead-stage="Leads diretos"'));
assert.equal((html.match(/class="cd-progress-segment/g)||[]).length,5);
assert.equal((html.match(/class="cd-progress-row/g)||[]).length,6);
assert(/data-crm-heat-filter="Leads diretos"[^>]*>Leads diretos<span>1<\/span>/.test(html));
click('data-crm-lead-stage',{id:'one',crmLeadStage:'Leads diretos'});
assert.equal(state.leads[0].crmStage,'Leads diretos');
assert.equal(state.leads[0].phone,'123');assert.equal(state.leads[0].crmHistory[0].message,'Preservar');
assert.equal(run("pipelineTotals(state.leads).stages['Leads diretos'].count"),2);
html=run("pipelineFilter='Leads diretos';crm()");
assert(html.includes('Primeiro')&&html.includes('Direto')&&!html.includes('Negociando'));
assert(/data-crm-heat-filter="Leads diretos"[^>]*aria-pressed="true"[^>]*>Leads diretos<span>2<\/span>/.test(html));
assert(html.includes('data-crm-lead-stage="Leads diretos" data-id="one" aria-label="Leads diretos" aria-pressed="true"'));
assert.equal((html.match(/class="cd-progress-segment/g)||[]).length,10);
html=run("pipelineFilter='Em negociação';crm()");
assert(html.includes('40%</b> concluído'));
assert(html.includes('data-crm-lead-stage="Leads diretos" data-id="three" aria-label="Leads diretos" aria-pressed="false"'));
assert(run("crmDirectTransferButton('three')").includes('data-crm-direct-transfer'));
assert(!run("crmDirectTransferButton('missing')"));
persisted=false;click('data-crm-direct-transfer',{id:'three'});assert.equal(state.leads[2].crmStage,'Em negociação');assert.equal(closed,0);
persisted=true;click('data-crm-direct-transfer',{id:'three'});assert.equal(state.leads[2].crmStage,'Leads diretos');assert.equal(closed,1);
assert.equal(state.leads.length,4);assert.equal(state.leads[2].id,'three');assert.equal(state.leads[2].crmValue,300);
assert.equal(run("pipelineTotals(state.leads).stages['Leads diretos'].count"),3);
assert.equal(run("pipelineTotals(state.leads).stages['Venda concluída'].count"),1);
console.log('CRM: direct lead filter and count, card movement, alternative entry progress, transfer action, save rollback, and existing data preserved.');
