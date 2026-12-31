// Pamięć telefonu, Wikipedia i (opcjonalnie) odczyt zdjęć kluczem rodzica.
{
const rq=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const fail=e=>{throw{code:e?.name==='QuotaExceededError'?'quota_exceeded':'unavailable',message:String(e)}};
let idb;const docs={},urls={},subs=[];
const st=(n,m)=>idb.transaction(n,m).objectStore(n);
const wr=(n,f)=>new Promise((ok,no)=>{const t=idb.transaction(n,'readwrite');f(t.objectStore(n));t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error)});
const setUrl=(id,b)=>{if(urls[id])URL.revokeObjectURL(urls[id]);urls[id]=URL.createObjectURL(b)};
const ready=(async()=>{const o=indexedDB.open('klaser',1);o.onupgradeneeded=()=>{o.result.createObjectStore('docs');o.result.createObjectStore('blobs')};idb=await rq(o);
 for(const n of['docs','blobs']){const [k,v]=await Promise.all([rq(st(n).getAllKeys()),rq(st(n).getAll())]);k.forEach((x,i)=>n==='docs'?docs[x]=v[i]:setUrl(x,v[i]))}
 navigator.storage?.persist?.().catch(()=>{});return true})().catch(()=>false);
const tell=p=>subs.filter(s=>!p||p===s.p||p.startsWith(s.p+'/')).forEach(s=>s.f());
const sub=(p,f)=>{subs.push({p,f});setTimeout(f)};
const db={batch:o=>wr('docs',s=>o.forEach(([p,d])=>d?s.put(d,p):s.delete(p))).then(()=>{for(const [p,d] of o)d?docs[p]=d:delete docs[p];tell()},fail),
 doc:p=>({set:d=>wr('docs',s=>s.put(d,p)).then(()=>{docs[p]=d;tell(p)},fail),delete:()=>wr('docs',s=>s.delete(p)).then(()=>{delete docs[p];tell(p)},fail),onSnapshot:n=>sub(p,()=>n({exists:p in docs,data:()=>docs[p],metadata:{fromCache:false}}))}),
 collection:c=>({onSnapshot:n=>sub(c,()=>n({docs:Object.keys(docs).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.slice(c.length+1),data:()=>docs[k]})),metadata:{fromCache:false}}))})};
const assets={upload:async b=>{const id='f'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);await wr('blobs',s=>s.put(b,id)).catch(fail);setUrl(id,b);return{id}},delete:id=>wr('blobs',s=>s.delete(id)).then(()=>{URL.revokeObjectURL(urls[id]);delete urls[id]})};
const b64=b=>new Promise(r=>{const f=new FileReader;f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(b)});
const getKey=()=>{try{return localStorage.getItem('klucz')||''}catch{return ''}};
const sample=async(text,o={})=>{const key=getKey();if(!key)throw{code:'no_key'};
 const content=[];for(const b of o.images||[])content.push({type:'image',source:{type:'base64',media_type:'image/jpeg',data:await b64(b)}});content.push({type:'text',text});let r;
 try{r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',signal:o.signal,headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-sonnet-5-6',max_tokens:4000,messages:[{role:'user',content}]})})}catch(e){throw{code:e.name==='AbortError'?'cancelled':'offline'}}
 if(!r.ok)throw{code:r.status===401||r.status===403?'bad_key':r.status===429?'rate_limited':'upstream_error'};
 return{text:(await r.json()).content.filter(x=>x.type==='text').map(x=>x.text).join('')}};
sample.limits=async()=>({images:{}});
window.claude={use:async n=>n==='sample'?sample:await ready?{db,assets}[n]||null:null};
window.blobUrl=id=>urls[id]||'';

const api=async(h,p)=>{let r;try{r=await fetch(`https://${h}/w/api.php?`+new URLSearchParams({...p,format:'json',origin:'*'}))}catch{throw{code:'offline'}}if(!r.ok)throw{code:'wiki'};return r.json()};
const val=s=>s?.mainsnak?.datavalue?.value,live=(e,p)=>{const a=(e.claims?.[p]||[]).filter(s=>s.rank!=='deprecated'&&val(s)),b=a.filter(s=>s.rank==='preferred');return b.length&&p!=='P54'?b:a};
const q=(s,p)=>s.qualifiers?.[p]?.[0]?.datavalue?.value?.time||'',ids=(e,p)=>live(e,p).map(s=>val(s).id).filter(Boolean);
window.WIKI={
 async search(name){const j=await api('pl.wikipedia.org',{action:'query',generator:'search',gsrsearch:name+' piłkarz',gsrlimit:8,prop:'pageprops|extracts',ppprop:'wikibase_item',exintro:1,explaintext:1,exlimit:'max'});
  const ps=Object.values(j.query?.pages||{}).filter(p=>p.pageprops?.wikibase_item).sort((a,b)=>a.index-b.index);if(!ps.length)return[];
  const e=(await api('www.wikidata.org',{action:'wbgetentities',ids:ps.map(p=>p.pageprops.wikibase_item).join('|'),props:'claims'})).entities;
  return ps.map(p=>({name:p.title.replace(/ \(.*\)$/,''),title:p.title,text:p.extract||'',e:e[p.pageprops.wikibase_item]})).filter(p=>p.e&&ids(p.e,'P106').includes('Q937857'))},
 async details(p){const e=p.e,t=live(e,'P54').map(s=>({id:val(s).id,a:q(s,'P580'),z:!!s.qualifiers?.P582})).sort((a,b)=>a.a<b.a?-1:1),c=ids(e,'P1532')[0]||ids(e,'P27')[0],b=ids(e,'P19')[0],pos=ids(e,'P413');
  const all=[...new Set([c,b,...pos,...t.map(x=>x.id).reverse()].filter(Boolean))].slice(0,50),L=all.length?(await api('www.wikidata.org',{action:'wbgetentities',ids:all.join('|'),props:'labels',languages:'pl|en'})).entities:{},l=i=>L[i]?.labels?.pl?.value||L[i]?.labels?.en?.value||'';
  const nat=x=>/reprezentacja|national/i.test(l(x.id)),clubs=t.filter(x=>l(x.id)&&!nat(x)),now=clubs.filter(x=>!x.z&&x.a).pop(),ps=pos.map(l).join(' ').toLowerCase();
  const bd=val(live(e,'P569')[0]),d=bd?.precision===11&&new Date(bd.time.slice(1,11)+'T12:00:00'),h=val(live(e,'P2048')[0]);
  let bio=p.text.replace(/\s+/g,' ').replace(/(do \d{4} jako [^,;)]+, )?wym\. ?\[[^\]]*\][;,]? ?/,'').trim();if(bio.length>600){const i=bio.lastIndexOf('. ',600);bio=bio.slice(0,i>200?i+1:600)}
  const old=[...new Set(clubs.filter(x=>x!==now&&!/U-?\d\d|junior/i.test(l(x.id))).map(x=>l(x.id)))].filter(x=>!now||x!==l(now.id)),rep=[...new Set(t.filter(x=>nat(x)&&!/U-?\d\d|do lat|młodzież/i.test(l(x.id))).map(x=>l(x.id)))];
  return{name:p.name,club:now?l(now.id):'',country:c?l(c):'',pos:/bramkarz/.test(ps)?'BR':/napastnik|skrzydłow/.test(ps)?'NA':/pomocnik/.test(ps)?'PO':/obrońca|stoper/.test(ps)?'OB':'',
   info:{bio,born:[d&&d.toLocaleDateString('pl-PL',{day:'numeric',month:'long',year:'numeric'}),b&&l(b)].filter(Boolean).join(', '),height:h?Math.round(+h.amount*(/Q11573$/.test(h.unit)?100:1))+' cm':'',now:now?l(now.id):'',facts:[old.length&&'Wcześniejsze kluby: '+old.join(', '),rep.length&&'Drużyna narodowa: '+rep.join(', ').replace(/ w piłce nożnej( mężczyzn)?/g,'')].filter(Boolean),web:true,src:[{url:'https://pl.wikipedia.org/wiki/'+encodeURIComponent(p.title.replace(/ /g,'_')),title:'Wikipedia: '+p.title+' (CC BY-SA)'}],on:new Date().toLocaleDateString('pl-PL')}}}
};
window.KOPIA={key:getKey,setKey:k=>{try{k?localStorage.setItem('klucz',k):localStorage.removeItem('klucz')}catch{}},
 async make(){const parts=['{"klaser":1,"docs":',JSON.stringify(docs),',"blobs":{'],keys=await rq(st('blobs').getAllKeys());for(let i=0;i<keys.length;i++)parts.push((i?',':'')+JSON.stringify(keys[i])+':"'+await b64(await rq(st('blobs').get(keys[i])))+'"');parts.push('}}');
  const d=new Date;return new File(parts,`klaser-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.json`,{type:'application/json'})},
 async read(f){const j=JSON.parse(await f.text());if(j.klaser!==1||typeof j.docs!=='object')throw 0;
  for(const [k,v] of Object.entries(j.blobs||{})){const b=new Blob([Uint8Array.from(atob(v),c=>c.charCodeAt(0))],{type:'image/jpeg'});await wr('blobs',s=>s.put(b,k));setUrl(k,b)}
  await wr('docs',s=>{for(const [k,v] of Object.entries(j.docs))if(/^(cards|sets|app|teams|trades)\/[\w-]+$/.test(k)){s.put(v,k);docs[k]=v}});tell()}};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
