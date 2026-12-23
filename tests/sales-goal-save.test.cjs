'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'../my-account.js'),'utf8');
const start=source.indexOf('function setTeam(value,commit=false)');
const stop=source.indexOf('team.oninput=',start);
assert(start>=0&&stop>start);
let updates=0,saves=0;
const ctx=vm.createContext({
 simulationTeam:5,team:{value:5},saveStatus:{textContent:'previous'},
 update:()=>updates++,saveSimulation:()=>saves++
});
vm.runInContext(source.slice(start,stop),ctx);
const run=code=>vm.runInContext(code,ctx);
// The write must start in the original button event, not after a timer
// that might fire when the account view has been removed.
run('setTeam(6,true)');
assert.equal(ctx.simulationTeam,6);
assert.equal(ctx.team.value,6);
assert.equal(saves,1);
assert.equal(updates,1);
run('setTeam(7,false)');
assert.equal(ctx.simulationTeam,7);
assert.equal(saves,1); // input previews until change/blur
assert.equal(updates,2);
run('setTeam(1001,true);setTeam(0,true);setTeam(NaN,true)');
assert.equal(ctx.simulationTeam,7);
assert.equal(saves,1);
console.log('Sales goals: step buttons commit without a navigation-sensitive debounce; typing remains a live preview; invalid seller counts are ignored.');
