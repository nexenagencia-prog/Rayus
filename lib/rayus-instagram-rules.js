'use strict';
// Pure rule evaluator. No network calls, no credentials, no automatic sending.
// The caller must authenticate Meta webhooks, resolve the owner account,
// persist idempotency keys and enforce rate limits before sending.
const HOUR=3600000,DAY=24*HOUR;
function normalize(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim()}
function evaluate(event,rules,context={}){
 const now=context.now;
 if(!event||!Number.isFinite(now)||!Number.isFinite(event.at)||event.at>now||event.echo||context.paused||context.optedOut||!event.accountId||!event.id||event.accountId!==context.accountId)return null;
 if(!['comment','direct'].includes(event.kind)||event.live)return null;
 const elapsed=now-event.at;
 if(event.kind==='comment'&&(elapsed>=7*DAY||context.privateReplySent))return null;
 if(event.kind==='direct'&&elapsed>=DAY)return null;
 const rule=(Array.isArray(rules)?rules:[]).find(r=>r&&r.enabled===true&&r.accountId===event.accountId&&r.trigger===event.kind&&(!r.mediaId||r.mediaId===event.mediaId)&&(r.match==='any'||(r.match==='exact'&&normalize(r.keyword)&&normalize(r.keyword)===normalize(event.text))));
 if(!rule||typeof rule.reply!=='string'||!rule.reply.trim()||rule.reply.length>1000)return null;
 return {kind:event.kind==='comment'?'private_reply':'direct_reply',eventId:event.id,accountId:event.accountId,text:rule.reply.trim()};
}
module.exports={evaluate,normalize};
