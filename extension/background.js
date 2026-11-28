const KEY='lnCCSession';
const read=async()=> (await chrome.storage.session.get(KEY))[KEY];
const write=async s=>chrome.storage.session.set({[KEY]:s});
const yt=t=>/^https:\/\/www\.youtube\.com\/(watch\?|live\/|shorts\/)/.test(t.url||'');
const ln=t=>/^https:\/\/raspos\.github\.io\/live-note(?:\/|$)/.test(t?.url||'');
async function relay(s,body){try{await chrome.tabs.sendMessage(s.page,{kind:'LN_EVENT',...body});}catch{}}
async function handle(m,sender){const tab=sender.tab;if(!tab)return;
if(m.kind==='LN_LIST'&&ln(tab)){const tabs=(await chrome.tabs.query({url:'https://www.youtube.com/*'})).filter(yt);return {ok:true,tabs:tabs.map(t=>({id:t.id,title:t.title||'YouTube'}))};}
if(m.kind==='LN_START'&&ln(tab)){const target=await chrome.tabs.get(Number(m.tab));if(!yt(target))throw Error('유튜브 영상 탭을 선택하세요.');const prev=await read();if(prev)try{await chrome.tabs.sendMessage(prev.target,{kind:'CC_STOP',session:prev.session});}catch{};const s={session:String(m.session),page:tab.id,target:target.id};await write(s);try{const r=await chrome.tabs.sendMessage(target.id,{kind:'CC_START',session:s.session});if(!r?.ok)throw Error('자막 수집기가 응답하지 않습니다.');return {ok:true};}catch(e){await chrome.storage.session.remove(KEY);throw Error('유튜브 탭을 새로고침한 뒤 다시 시작하세요. '+e.message);}}
if(m.kind==='LN_STOP'&&ln(tab)){const s=await read();if(s?.page===tab.id&&s.session===String(m.session)){await chrome.storage.session.remove(KEY);try{await chrome.tabs.sendMessage(s.target,{kind:'CC_STOP',session:s.session});}catch{}}return {ok:true};}
if(m.kind==='CC_EVENT'){const s=await read();if(s&&s.target===tab.id&&s.session===m.session)await relay(s,{event:m.event,session:s.session});return {ok:true};}
if(m.kind==='CC_RESUME'){const s=await read();if(s?.target===tab.id)return {session:s.session};return {};}
}
chrome.runtime.onMessage.addListener((m,sender,respond)=>{if(!['LN_LIST','LN_START','LN_STOP','CC_EVENT','CC_RESUME'].includes(m?.kind))return;handle(m,sender).then(r=>respond(r||{ok:false})).catch(e=>respond({ok:false,error:e.message}));return true;});
chrome.tabs.onRemoved.addListener(async id=>{const s=await read();if(!s)return;if(id===s.target||id===s.page){await chrome.storage.session.remove(KEY);if(id===s.target)await relay(s,{session:s.session,event:{type:'status',text:'유튜브 탭이 닫혔습니다.'}});else try{await chrome.tabs.sendMessage(s.target,{kind:'CC_STOP',session:s.session});}catch{}}});