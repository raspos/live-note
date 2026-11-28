(()=>{let session=null,observer=null,previous='',lastTime=-1,videoKey='',lastStatus='',timer=0,seq=0,chain=Promise.resolve();
const norm=x=>x.replace(/\s+/g,' ').trim();
function emit(event){if(!session)return;const id=session;chain=chain.catch(()=>{}).then(()=>chrome.runtime.sendMessage({kind:'CC_EVENT',session:id,event})).catch(()=>{});}
function status(text){if(text!==lastStatus){lastStatus=text;emit({type:'status',text});}}
function scan(){if(!session)return;const video=document.querySelector('video.html5-main-video')||document.querySelector('video');if(!video){status('영상 플레이어를 찾지 못했습니다.');return;}const key=location.href.split('&')[0];if(key!==videoKey||video.currentTime<lastTime-2){previous='';videoKey=key;}lastTime=video.currentTime;
const nodes=[...document.querySelectorAll('.ytp-caption-segment')].filter(n=>n.getClientRects().length>0);
let text=norm(nodes.map(n=>n.textContent||'').join(' '));if(!text){const win=document.querySelector('.ytp-caption-window-container');if(win&&win.getClientRects().length)text=norm(win.innerText||'');}
const cc=document.querySelector('.ytp-subtitles-button');if(!text){if(cc?.getAttribute('aria-pressed')==='false'){status('유튜브 CC 버튼을 켜주세요.');previous='';}else status(video.paused?'영상 일시정지 중':'CC 켜짐 · 다음 자막 대기 중');return;}
status('CC 수집 중');if(video.paused||text===previous)return;let delta=text;
if(previous&&text.startsWith(previous))delta=text.slice(previous.length).trim();else if(previous){const a=previous.split(' '),b=text.split(' ');for(let n=Math.min(a.length,b.length);n>0;n--){if(a.slice(-n).join(' ')===b.slice(0,n).join(' ')){delta=b.slice(n).join(' ');break;}}}
previous=text;if(delta)emit({type:'caption',id:crypto.randomUUID(),ms:Math.round(video.currentTime*1000),text:delta});
}
function stop(){session=null;observer?.disconnect();observer=null;clearInterval(timer);previous='';lastStatus='';}
function start(id){stop();session=id;lastTime=-1;videoKey='';observer=new MutationObserver(scan);observer.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-pressed']});timer=setInterval(scan,500);scan();}
chrome.runtime.onMessage.addListener((m,_s,respond)=>{if(m.kind==='CC_START'){start(m.session);respond({ok:true});}if(m.kind==='CC_STOP'){if(session===m.session)stop();respond({ok:true});}});chrome.runtime.sendMessage({kind:'CC_RESUME'}).then(r=>{if(r?.session&&!session)start(r.session)}).catch(()=>{});
})();