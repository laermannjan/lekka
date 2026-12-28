{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const memo=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('lekka.prototype.'+key))??fallback}catch{return fallback}};
const keepIn=(key,value)=>{try{value==null?localStorage.removeItem('lekka.prototype.'+key):localStorage.setItem('lekka.prototype.'+key,JSON.stringify(value))}catch{}};

/* ---------- Sammlung: jedes Rezept ist eine Textdatei ---------- */
const built=Object.fromEntries([...document.querySelectorAll('script.recipe')].map(x=>[x.dataset.id,x.textContent.trim()+'\n']));
let settings,before='';
let own=memo('books',{}),opened=memo('opened',{}),books=[];
const textOf=id=>id in own?own[id]:built[id];
function shelve(){
  books=[...new Set([...Object.keys(built),...Object.keys(own)])].filter(id=>textOf(id)).map(id=>({id,...parse(textOf(id))}));
  books.sort((a,b)=>(opened[b.id]||0)-(opened[a.id]||0)||a.meta.title.localeCompare(b.meta.title,'de'));
}
/* null löscht ein Rezept. Vor jeder Änderung kommt der alte Stand beiseite, so geht nie etwas verloren. */
function put(id,text){const v=aside(id);own={...own,[id]:text};keepIn('books',own);shelve();return v}
const slug=t=>{const s=t.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').normalize('NFD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'rezept';let id=s,n=2;while(textOf(id)||['neu','books','opened','draft','settings','einstellungen','versions','geloescht','looks','pictures'].includes(id)||/^(bilder|bearbeiten|versionen|version)-/.test(id))id=s+'-'+n++;return id};

/* ---------- Bilder: 0 ist das Titelbild, sonst die Nummer des Schritts ---------- */
const SHOTS={erdkruste:{4:'crust.jpg'}};
let pictures=memo('pictures',{});
const pictureOf=(b,n)=>{const own=(b.pictures||pictures[b.id])?.[n];return own===undefined?(n?SHOTS[b.id]?.[n]:b.meta.image)||'':own||''};
function hang(b,n,picture){aside(b.id);pictures={...pictures,[b.id]:{...pictures[b.id],[n]:picture}};keepIn('pictures',pictures)}

/* ---------- Frühere Versionen: Text und Bilder, wie sie vor einer Änderung waren ---------- */
const DAYS=30,DAY=864e5,ago=(days,hour,minute)=>new Date(new Date().setHours(hour,minute,0,0)-days*DAY).getTime();
const same=(a,b)=>a.text===b.text&&JSON.stringify(a.pictures)===JSON.stringify(b.pictures);
const now=id=>({text:textOf(id),pictures:pictures[id]||{}});
/* Damit es im Prototyp etwas zu sehen gibt */
const examples=()=>{
  const p=built.pfannkuchen,gone=$('gone').textContent.trim()+'\n';
  return{pfannkuchen:[{at:ago(9,17,40),text:p.replace('{125%g}','{100%g}').replace('{3}','{2}').replace(/\n== Servieren ==[\s\S]*/,''),pictures:{}},{at:ago(1,9,12),text:p.replace('{250%ml}','{300%ml}').replace(' und dünn verteilen',''),pictures:{}}],linsensalat:[{at:ago(3,19,5),text:gone,pictures:{}}]};
};
let versions=memo('versions',null)||examples();
for(const id in versions){versions[id]=versions[id].filter(v=>v.at>Date.now()-DAYS*DAY);if(!versions[id].length)delete versions[id]}
function aside(id){
  if(!textOf(id))return null;
  const v={at:Date.now(),...now(id)},others=(versions[id]||[]).filter(x=>!same(x,v));while(others.some(x=>x.at===v.at))v.at++;
  versions={...versions,[id]:[...others,v]};keepIn('versions',versions);return v;
}
function restore(id,v){pictures={...pictures,[id]:v.pictures};const replaced=textOf(id)?{at:0,...now(id)}:null;put(id,v.text);keepIn('pictures',pictures);return replaced}
const earlier=id=>(versions[id]||[]).filter(v=>!same(v,now(id))).toReversed();
const gone=()=>Object.keys(versions).filter(id=>!textOf(id)).map(id=>({id,v:versions[id].at(-1)})).sort((a,b)=>b.v.at-a.v.at);
const daysAgo=at=>Math.round((new Date().setHours(0,0,0,0)-new Date(at).setHours(0,0,0,0))/DAY);
const day=at=>daysAgo(at)<2?new Intl.RelativeTimeFormat('de',{numeric:'auto'}).format(-daysAgo(at),'day'):'am '+new Date(at).toLocaleDateString('de',{day:'numeric',month:'long'});
const time=at=>`${day(at).replace(/^am /,'')}, ${new Date(at).toLocaleTimeString('de',{hour:'2-digit',minute:'2-digit'})}`;
/* Woran man eine Version erkennt: was an ihr anders ist als jetzt */
function versus(v,current){
  const a=parse(v.text),b=parse(current.text),out=[];
  if(a.meta.title!==b.meta.title)out.push(`„${a.meta.title}“ statt „${b.meta.title}“`);
  if(a.meta.servings!==b.meta.servings)out.push(`für ${a.meta.servings} statt ${b.meta.servings}`);
  const flat=f=>f.total==null?'':(f.upto>f.total?show(f.total,f.unit)+'–':'')+show(f.upto,f.unit)+(f.unit?'\u00a0'+f.unit:'');
  const was=gather(a.steps).foods,is=gather(b.steps).foods;
  for(const f of was){const g=is.find(g=>g.name===f.name);if(!g)out.push('mit '+f.name);else if(flat(f)!==flat(g))out.push(`${flat(f)} ${f.name} statt ${flat(g)}`)}
  for(const g of is)if(!was.some(f=>f.name===g.name))out.push('ohne '+g.name);
  const words=s=>s.parts.map(p=>p.shown||p.text).join('')+s.notes.join(),name=(s,i)=>s.title||'Schritt '+(i+1);
  a.steps.forEach((s,i)=>{const t=b.steps.find(t=>t.title===s.title);if(!t)out.push(`mit Schritt „${name(s,i)}“`);else if(s.title&&words(s)!==words(t))out.push(`„${s.title}“ anders beschrieben`)});
  b.steps.forEach((s,i)=>{if(!a.steps.some(t=>t.title===s.title))out.push(`ohne Schritt „${name(s,i)}“`)});
  if(JSON.stringify(v.pictures)!==JSON.stringify(current.pictures))out.push('andere Bilder');
  return cap(out.join(', '))||'Kleine Änderung am Text';
}
let old=null;
function past(id){
  recipe=id&&books.find(b=>b.id===id);$('pastTitle').textContent=id?'Frühere Versionen':'Gelöscht';
  const items=id?earlier(id).map(v=>({hash:`version-${id}-${v.at}`,head:cap(time(v.at)),text:versus(v,now(id))}))
    :gone().map(({id,v})=>({hash:`version-${id}-${v.at}`,head:parse(v.text).meta.title,text:`${cap(day(v.at))} gelöscht, noch ${DAYS-daysAgo(v.at)} Tage`}));
  $('pastList').innerHTML=items.map(x=>`<li><button data-hash="${esc(x.hash)}"><strong>${esc(x.head)}</strong><small>${esc(x.text)}</small></button></li>`).join('');
  $('pastList').hidden=!items.length;$('pastNote').textContent=items.length?`Lekka hebt alles ${DAYS} Tage auf.`:'Hier ist nichts.';
}
$('pastList').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.hash)};
$('fromPast').onclick=()=>go(recipe?recipe.id:'',true);
$('toPast').onclick=()=>go('versionen-'+recipe.id);
$('toGone').onclick=()=>go('geloescht');
$('restore').onclick=()=>{
  const{id}=recipe,v=old,was=memo(id,{}),replaced=restore(id,v);if(replaced)keepIn(id,{...was,foods:[],steps:[]});
  go(id,true);toast('Wiederhergestellt',replaced&&(()=>{restore(id,replaced);keepIn(id,was);if(!$('book').hidden&&recipe.id===id)turn(id)}));
};

/* Fotos vom Handy sind viel größer, als das Rezept sie braucht */
async function shrink(file){
  const url=URL.createObjectURL(file),img=new Image();img.src=url;
  try{await img.decode()}finally{URL.revokeObjectURL(url)}
  const k=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');
  c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.8);
}
function shots(id){
  recipe=books.find(b=>b.id===id);
  $('pics').innerHTML=[['Fertiges Gericht',0],...recipe.steps.map((s,i)=>[s.title||'Schritt '+(i+1),i+1])].map(([name,n])=>{const p=pictureOf(recipe,n);return`<li><label>${p?`<img src="${esc(p)}" alt="">`:'<span class="tile">+</span>'}<span>${esc(name)}</span><input type="file" accept="image/*" id="pic-${n}" data-n="${n}"></label>${p?`<button class="small" data-drop="${n}">Entfernen</button>`:''}</li>`}).join('');
}
function putPicture(n,picture,message){
  const b=recipe,was=now(b.id),show=()=>{if(!$('shots').hidden)shots(b.id);else if(!$('book').hidden)turn(b.id)};
  hang(b,n,picture);show();toast(message,()=>{restore(b.id,was);show()});
}
$('pics').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{putPicture(Number(e.target.dataset.n),await shrink(file),'Bild hinzugefügt')}catch{toast('Dieses Bild lässt sich nicht lesen')}};
$('pics').onclick=e=>{const n=e.target.dataset.drop;if(n)putPicture(Number(n),null,'Bild entfernt')};
$('fromPics').onclick=()=>go(recipe.id,true);

/* ---------- Liste und Suche ---------- */
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
function match(b,q){
  if(!q)return[0,''];
  if(fold(b.meta.title).includes(q))return[0,''];
  if(b.tags.some(t=>fold(t).includes(q)))return[1,''];
  const food=gather(b.steps).foods.find(f=>fold(f.name).includes(q));
  return food?[2,'mit '+food.name]:null;
}
function progress(b){
  const n=(memo(b.id,{}).steps||[]).length;
  return n&&n<b.steps.length?`${n} von ${b.steps.length} Schritten erledigt`:'';
}
function list(){
  const raw=$('find').value.trim(),q=fold(raw),link=/^https?:\/\/\S+$/i.test(raw);
  const hits=link?[]:books.map(b=>[b,match(b,q)]).filter(x=>x[1]).sort((a,b)=>a[1][0]-b[1][0]);
  $('rows').innerHTML=hits.map(([b,[,why]])=>`<button data-id="${esc(b.id)}">${pictureOf(b,0)?`<img src="${esc(pictureOf(b,0))}" alt="">`:`<span class="tile">${esc(cap(b.meta.title)[0]||'?')}</span>`}<span><strong>${esc(b.meta.title||'Ohne Titel')}</strong><small>${esc(why||progress(b)||cap(b.tags.join(', ')))}</small></span></button>`).join('')
    +(link?`<p class="quiet" style="padding:14px 0">Link erkannt. Rezepte von Webseiten zu holen, kann der Prototyp noch nicht. Füge stattdessen den Rezepttext ein.</p>`
    :!raw&&!books.length?'<p class="quiet" style="padding:14px 0">Noch keine Rezepte.</p>'
    :raw?`<button class="do" data-new="${esc(cap(raw))}"><span class="tile">+</span><span><strong>„${esc(cap(raw))}“ als neues Rezept</strong></span></button>`:'');
  $('toGone').hidden=!!raw||!gone().length;
}
$('find').oninput=()=>{list();roll('list').scrollTop=0};
/* Das iPhone schiebt sonst alles hoch, um das Feld zu zeigen. Es steht dann aber schon oben. */
$('find').ontouchend=e=>{if(document.activeElement===e.target)return;e.preventDefault();e.target.focus({preventScroll:true})};
$('find').onpaste=e=>{const t=e.clipboardData?.getData('text/plain')||'';if(/\n/.test(t.trim())){e.preventDefault();startNew(t.trim()+'\n')}};
$('rows').onclick=e=>{const b=e.target.closest('button');if(!b)return;b.dataset.new?startNew(blank(b.dataset.new)):go(b.dataset.id)};
$('add').onclick=()=>startNew(memo('draft','')||blank(''));
const blank=title=>`---\ntitle: ${title}\nservings: 4\nportion: Portion, Portionen\ntags: []\n---\n\n== Erster Schritt ==\n\n`;

/* ---------- Seiten ---------- */
const go=(hash,instead)=>{if(location.hash.slice(1)===hash)route();else if(instead)location.replace('#'+hash);else location.hash=hash};
const roll=id=>$(id).querySelector('.roll');
/* Wie weit man wo gescrollt hat: Zurück landet man dort, wo man war. Ein Rezept aus der Liste beginnt oben. */
let places={},here=null;
function route(){
  if(here&&roll(here.view))places[here.hash]=roll(here.view).scrollTop;
  const hash=decodeURIComponent(location.hash.slice(1)),edit=hash.startsWith('bearbeiten-')?hash.slice(11):null,pics=hash.startsWith('bilder-')?hash.slice(7):null,story=hash.startsWith('versionen-')?hash.slice(10):null;
  const[,oldId,oldAt]=hash.match(/^version-(.+)-(\d+)$/)||[];old=versions[oldId]?.find(v=>v.at===Number(oldAt))||null;
  const view=hash==='einstellungen'?'prefs':hash==='neu'||edit&&textOf(edit)?'write':pics&&textOf(pics)?'shots':hash==='geloescht'||story&&textOf(story)?'past':old||textOf(hash)?'book':'list';
  if(view!=='prefs')before=hash;
  for(const v of['list','book','shots','past','write','prefs'])$(v).hidden=v!==view;
  if(editing)stop();
  if(view==='list')list();
  if(view==='past')past(story);
  if(old&&view==='book')turn(oldId);
  else if(view==='book'){opened={...opened,[hash]:Date.now()};keepIn('opened',opened);turn(hash)}
  if(view==='write')compose(edit);
  if(view==='shots')shots(pics);
  if(view==='prefs')choices();
  if(view==='list')places={'':places['']};
  if(roll(view))roll(view).scrollTop=places[hash]||0;
  here={view,hash};
}
addEventListener('hashchange',route);
$('back').onclick=()=>{if(old)return go(textOf(recipe.id)?'versionen-'+recipe.id:'geloescht',true);$('find').value='';shelve();go('')};

/* ---------- Rezept anzeigen ---------- */
let recipe,foods,tools,base,one,many,state={factor:1,foods:[],steps:[]};
const save=()=>keepIn(recipe.id,state);
const scaled=(n,fixed)=>fixed?n:n*state.factor;
const count=n=>{const w=Math.floor(n+1e-9),part={.25:'¼',.5:'½',.75:'¾'}[Math.round((n-w)*1000)/1000];return part?(w||'')+part:comma(Math.round(n*100)/100)};
const dash=s=>s.replace(/(\d)-(\d)/g,'$1–$2');
const tight=s=>s.replace(/ /g,'\u00a0');
/* Jedes Wort im Aussehen, das für seine Art gewählt ist. In Kurzfassung und Liste zählt davon nur die Farbe. */
function mark(kind,html,where='text'){
  const style=settings[kind],color=where==='brief'&&!style.brief?'none':style.color;
  const box=style.box&&(where==='text'||where==='brief'&&kind==='time'),tinted=color!=='none'&&color!=='soft';
  return `<span data-kind="${kind}" class="mk${where==='brief'?'':' '+style.font}${tinted?' tinted':''}${box?' box':''}" style="color:var(--c-${color})${box?`;background:var(--c-${color}-box)`:''}">${html}</span>`;
}
/* Temperaturen und freie Zeitangaben im normalen Text finden */
const plain=(s,where='aside')=>esc(dash(s)).replace(/(\d+(?:–\d+)?) (°C|h|min)(?![\p{L}])/gu,(_,n,u)=>mark(u==='°C'?'heat':'time',`<span class="u">${n}\u00a0${u}</span>`,where));
const clock=(p,where='text')=>`<span class="clock">${mark('time',`<span class="u">${tight(esc(dash(p.text)))}</span>`,where)}</span>`;
const span=(n,f,upto=n)=>{const low=show(scaled(n,f.fixed),f.unit),high=show(scaled(upto,f.fixed),f.unit);return low===high?low:low+'–\u2060'+high};
const measure=(n,f,upto)=>span(n,f,upto)+(f.unit?'\u00a0'+esc(f.unit):'');
function part(p,place=settings.place){
  if(!p.kind)return plain(p.text,'text');
  if(p.kind==='time')return clock(p);
  const name=esc(p.shown),note=text=>mark('note',plain(text,'text')),rest=p.note?' '+note(`(${p.note})`):'';
  if(place==='list')return mark(p.kind,name);
  if(p.amount==null)return mark(p.kind,name)+rest;
  const joined=p.kind==='tool'||settings.joined,amount=measure(p.amount,p,p.upto),own=joined?p.kind:'amount';
  if(place==='brackets')return mark(p.kind,name)+' '+note('(')+mark(own,amount)+note(p.note?`; ${p.note})`:')');
  const gap=p.unit?' ':'\u00a0',pair=place==='before'?[[own,amount],[p.kind,name]]:[[p.kind,name],[own,amount]];
  return(joined?mark(p.kind,pair.map(x=>x[1]).join(gap)):pair.map(x=>mark(...x)).join(gap))+rest;
}
const need=s=>s.parts.filter(p=>p.kind==='food'||p.kind==='tool'&&p.note).map(p=>`<li><span>${mark(p.kind,esc(p.name),'brief')}${p.optional||p.note?`<small>${mark('note',[p.optional?'optional':'',plain(p.note,'brief')].filter(Boolean).join(', '),'brief')}</small>`:''}</span><strong>${p.amount==null?'':mark(settings.joined?'food':'amount',measure(p.amount,p,p.upto),'brief')}</strong></li>`).join('');
const titleOf=n=>recipe.steps[n-1].title||'Schritt '+n;
function uses(f){
  if(f.uses.length<2){const t=[f.optional?'optional':'',f.uses[0].note].filter(Boolean).join(', ');return t&&`<span>${esc(t)}</span>`}
  return f.uses.map(u=>`<span><span>${esc(titleOf(u.step))}${u.note?', '+esc(u.note):''}</span><span class="u">${u.amount==null?'':measure(u.amount,f,u.upto)}</span></span>`).join('');
}
const row=(s,i)=>`<li data-i="${i}"${s.title?'':' class="untitled"'}><input type="checkbox" id="step-${i}" aria-labelledby="head-${i}"><div><div class="top"><h3 id="head-${i}" data-n="${i+1}">${esc(s.title)}</h3><p class="glance">${s.parts.filter(p=>p.kind==='time').map(p=>clock(p,'brief')).join('')}</p></div><ul class="need"></ul><p class="text"></p>${s.notes.map(n=>`<p class="note">${plain(n)}</p>`).join('')}</div></li>`;
function fill(li,s){li.querySelector('.text').innerHTML=s.parts.map(p=>part(p)).join('');li.querySelector('.need').innerHTML=need(s)}
function turn(id){
  recipe=old?{id,pictures:old.pictures,...parse(old.text)}:books.find(b=>b.id===id);({foods,tools}=gather(recipe.steps));$('book').classList.toggle('old',!!old);
  base=Number(recipe.meta.servings)||1;[one,many=one]=recipe.meta.portion.split(/,\s*/);
  state={factor:1,foods:[],steps:[],...old?{}:memo(id,{})};if(!(state.factor>0))state.factor=1;
  $('title').textContent=recipe.meta.title||'Ohne Titel';$('lead').textContent=recipe.lead.join(' ');
  $('stamp').hidden=!old;if(old)$('stamp').textContent=textOf(id)?`Version ${daysAgo(old.at)<2?'von':'vom'} ${time(old.at)}. Anders als jetzt: ${versus(old,now(id))}.`:`${cap(day(old.at))} gelöscht.`;
  $('toPast').hidden=!!old||!earlier(id).length;ask(false);$('revive').hidden=!old;
  const front=pictureOf(recipe,0);$('photo').hidden=!front;if(front)$('photo').src=front;
  const src=/^https?:/.test(recipe.meta.source||'')?recipe.meta.source:'';$('source').hidden=!src;$('source').href=src||'#';$('source').textContent=recipe.meta.author?'Nach '+recipe.meta.author:'Quelle';
  $('extras').innerHTML=recipe.extras.map(x=>`<section class="extra"><h3>${esc(x.title)}</h3>${x.notes.map(n=>`<p class="note">${plain(n)}</p>`).join('')}</section>`).join('');
  $('tools').innerHTML=tools.length?'<span>Außerdem</span>'+tools.map(t=>mark('tool',esc(t))).join(' '):'';
  $('foods').innerHTML=foods.map((f,i)=>`<li data-i="${i}"><input type="checkbox" id="food-${i}" aria-label="${esc(f.name)}"><span class="name">${esc(f.name)}</span><span class="slot"></span><span class="uses"></span></li>`).join('');
  $('steps').innerHTML=recipe.steps.map(row).join('');[...$('steps').children].forEach((li,i)=>{const p=pictureOf(recipe,i+1);if(p)li.querySelector('.text').insertAdjacentHTML('afterend',`<img class="shot" src="${esc(p)}" alt="">`)});shorten(settings.start==='brief');
  draw();
}
const word=n=>[.25,.5,.75,1].some(x=>Math.abs(n-x)<.001)?one:many;
/* Portionen: ¼, ½, 1, 1½, 2, danach in ganzen Schritten. Von 0,8 aus geht es auf die nächste Stufe. */
const LOW=[.25,.5,1,1.5,2],near=1e-6;
const up=n=>LOW.find(x=>x>n+near)??Math.floor(n+near)+1;
const down=n=>n>2+near?Math.max(2,Math.ceil(n-near)-1):LOW.findLast(x=>x<n-near)??LOW[0];
function draw(){
  const n=base*state.factor,same=Math.abs(state.factor-1)<1e-9;
  $('yield').textContent=count(n);$('per').textContent=word(n);$('less').disabled=n<=LOW[0]+near;$('again').hidden=same;
  [...$('foods').children].forEach((li,i)=>{
    const f=foods[i],done=state.foods.includes(i);
    li.querySelector('.slot').innerHTML=f.total==null?'':f.fixed||old?`<span class="fixed">${measure(f.total,f,f.upto)}</span>`:`<button class="amount" id="amount-${i}" aria-label="Menge ${esc(f.name)} ändern, jetzt ${measure(f.total,f,f.upto)}">${measure(f.total,f,f.upto)}</button>`;
    li.querySelector('.uses').innerHTML=uses(f);li.classList.toggle('done',done);$('food-'+i).checked=done;
  });
  [...$('steps').children].forEach((li,i)=>{
    const done=state.steps.includes(i);
    fill(li,recipe.steps[i]);li.classList.toggle('done',done);$('step-'+i).checked=done;
  });
  $('clear').hidden=!state.foods.length&&!state.steps.length;
}
const set=next=>{state={...state,...next};save();draw()};
const flip=(l,i)=>l.includes(i)?l.filter(x=>x!==i):[...l,i];
for(const kind of['foods','steps'])$(kind).addEventListener('click',e=>{
  const li=e.target.closest('li[data-i]');if(old||!li||String(getSelection()))return;
  const i=Number(li.dataset.i);
  if(e.target.closest('.edit'))return;
  if(e.target.closest('.amount'))return editFood(i);
  set({[kind]:flip(state[kind],i)});
});
$('more').onclick=()=>set({factor:up(base*state.factor)/base});
$('less').onclick=()=>set({factor:down(base*state.factor)/base});
$('reset').onclick=()=>set({factor:1});
$('keep').onclick=()=>change(scaleText(textOf(recipe.id),state.factor),{factor:1},'Als Standard festgelegt');
$('clear').onclick=()=>set({foods:[],steps:[]});
const shorten=on=>{$('steps').classList.toggle('brief',on);$('brief').setAttribute('aria-pressed',on);$('full').setAttribute('aria-pressed',!on)};
/* Der Schritt, den man gerade liest, bleibt stehen */
function view(on){
  const at=[...$('steps').children].find(li=>li.getBoundingClientRect().bottom>innerHeight/3),top=at?.getBoundingClientRect().top;
  shorten(on);if(at&&top<innerHeight)roll('book').scrollTop+=at.getBoundingClientRect().top-top;
}
$('full').onclick=()=>view(false);$('brief').onclick=()=>view(true);
$('toEdit').onclick=()=>go('bearbeiten-'+recipe.id);
$('toPics').onclick=()=>go('bilder-'+recipe.id);
$('toLooks').onclick=()=>go('einstellungen');

/* ---------- Einstellungen: reine Darstellung, pro Gerät ---------- */
const KINDS={food:'Zutaten',amount:'Mengen',note:'Zusätze',tool:'Geräte',time:'Zeiten',heat:'Temperaturen'};
const FONTS={normal:'Normal',bold:'Fett',italic:'Kursiv'};
const HUES={red:'Rot',orange:'Orange',yellow:'Gelb',green:'Grün',teal:'Türkis',blue:'Blau',violet:'Violett',pink:'Pink'};
const COLORS={none:'Wie der Text',soft:'Abgedunkelt',...HUES};
const OTHERS={
  size:['Schriftgröße',{small:'Klein',normal:'Normal',large:'Groß'}],
  start:['Rezepte öffnen',{full:'Ausführlich',brief:'Kurz'}],
  look:['Hell oder dunkel',{auto:'Automatisch',light:'Hell',dark:'Dunkel'}],
};
const PALETTES={calm:'Ruhig',vivid:'Kräftig',earthy:'Erdig',pastel:'Pastell',mono:'Grau'};
const ACCENTS={neutral:'Neutral',...HUES};
const STANDARD={
  food:{font:'bold',color:'none',box:false,brief:true},
  amount:{font:'normal',color:'soft',box:false,brief:false},
  note:{font:'normal',color:'none',box:false,brief:true},
  tool:{font:'normal',color:'blue',box:true,brief:true},
  time:{font:'normal',color:'green',box:true,brief:true},
  heat:{font:'normal',color:'red',box:false,brief:true},
  place:'before',joined:true,size:'normal',start:'full',palette:'calm',accent:'neutral',strike:true,look:'auto'};
const SAMPLE=parse('== Vorteig ansetzen ==\n\n@Anstellgut{50%g}(reif) und @Wasser{285%g}(ca. 50 °C) in einer #Schüssel{} verrühren. Zugedeckt ~{12%h} gären lassen.').steps[0];
const EXAMPLES={food:'Wasser',amount:'285\u00a0g',note:'(reif)',tool:'Schüssel',time:'12\u00a0h',heat:'50\u00a0°C'};
let short=false,ticked=false,kind='food';
function apply(){
  const root=document.documentElement.dataset;root.size=settings.size;root.look=settings.look;root.palette=settings.palette;root.accent=settings.accent;root.strike=settings.strike;
  for(const list of document.querySelectorAll('.steps'))list.dataset.style=settings.place;
}
function preview(){
  const now=state;state={factor:1,foods:[],steps:[]};
  $('sample').innerHTML=row(SAMPLE,0).replace(/ id="[^"]*"| aria-labelledby="[^"]*"| data-i="0"/g,'').replace('<input ','<input disabled aria-hidden="true" ');
  fill($('sample').firstElementChild,SAMPLE);$('sample').classList.toggle('brief',short);$('sample').firstElementChild.classList.toggle('done',ticked);$('sample').querySelector('input').checked=ticked;$('flip').textContent=short?'Ausführlich':'Kurz';
  state=now;for(const x of $('sample').querySelectorAll('.mk'))x.classList.toggle('on',x.dataset.kind===kind||kind==='amount'&&settings.joined&&x.dataset.kind==='food');
  $('plainAgain').hidden=JSON.stringify(settings)===JSON.stringify(STANDARD);
}
const one1=(name,value,label,on)=>`<label><input type="radio" name="${name}" id="${name}-${value}" value="${value}"${on?' checked':''}><span>${label}</span></label>`;
const some=(name,text,on)=>`<label class="tick">${text}<input type="checkbox" role="switch" name="${name}" id="${name}"${on?' checked':''}></label>`;
const pick=(value,label)=>`<label class="pick"><input type="radio" name="palette" id="palette-${value}" value="${value}"${settings.palette===value?' checked':''}><span>${label}</span><b data-palette="${value}" aria-hidden="true">${Object.keys(HUES).map(c=>`<i style="color:var(--c-${c});background:var(--c-${c}-box)">a</i>`).join('')}</b><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7"/></svg></label>`;
const seg=(title,name,values,now,wide)=>`<fieldset class="choice">${title&&`<legend>${title}</legend>`}<div class="seg${wide?' '+wide:''}">${values.map(([v,label])=>one1(name,v,label,v===now)).join('')}</div></fieldset>`;
function choices(){
  const state0=state;state={factor:1,foods:[],steps:[]};
  const water={...SAMPLE.parts.filter(p=>p.kind==='food')[1],note:''};
  const style=settings[kind],joined=kind==='amount'&&settings.joined;
  /* Ein Wort, wie es mit dieser Farbe aussähe */
  const worn=color=>{const was=settings;settings={...was,[kind]:{...style,color}};const html=mark(kind,EXAMPLES[kind]);settings=was;return html};
  $('looks').innerHTML=seg('','kind',Object.entries(KINDS),kind,'three')+'<div class="pile" id="panel">'
    +(kind==='amount'?seg('Stellung','place',['before','behind','brackets','list'].map(v=>[v,v==='list'?'Als Liste':part(water,v)]),settings.place,'wide')+some('joined','Wie die Zutat',settings.joined):'')
    +(joined?'':`<fieldset class="choice"><legend>Farbe: ${COLORS[style.color]}</legend><div class="words">${Object.entries(COLORS).map(([v,label])=>`<label><input type="radio" name="${kind}-color" id="${kind}-color-${v}" value="${v}" aria-label="${label}"${v===style.color?' checked':''}>${HUES[v]?worn(v):`<span>${label}</span>`}</label>`).join('')}</div></fieldset>`
      +seg('Schrift',kind+'-font',Object.entries(FONTS).map(([v,label])=>[v,`<span class="${v}">${label}</span>`]),style.font)
      +some(kind+'-box','Im Kästchen',style.box)+(style.color==='none'?'':some(kind+'-brief','In der Kurzfassung farbig',style.brief)))
    +'</div>';
  state=state0;
  $('tones').innerHTML=`<fieldset class="choice"><legend>Farbpalette</legend><div class="pile">${Object.entries(PALETTES).map(x=>pick(...x)).join('')}</div></fieldset>`
    +`<fieldset class="choice"><legend>Akzentfarbe: ${ACCENTS[settings.accent]}</legend><div id="accents">${Object.entries(ACCENTS).map(([v,label])=>`<input type="radio" name="accent" id="accent-${v}" value="${v}" data-accent="${v}" aria-label="${label}"${v===settings.accent?' checked':''}>`).join('')}</div></fieldset>`;
  $('choices').innerHTML=`<div class="pile choice">${some('strike','Erledigte Schritte durchstreichen',settings.strike)}</div>`
    +Object.entries(OTHERS).map(([key,[name,values]])=>seg(name,key,Object.entries(values),settings[key])).join('');
  preview();
}
const choose=change=>{settings={...settings,...change};keepIn('looks',settings);apply();choices()};
const about=next=>{kind=next;choices()};
$('looks').onchange=e=>{
  const{name,type,checked,value,id}=e.target,to=type==='checkbox'?checked:value,what=name.split('-')[1];
  if(name==='kind')about(value);else{short=what==='brief';ticked=false;choose(what?{[kind]:{...settings[kind],[what]:to}}:{[name]:to})}$(id)?.focus({preventScroll:true});
};
$('choices').onchange=e=>{const{name,type,checked,value,id}=e.target;ticked=name==='strike';choose({[name]:type==='checkbox'?checked:value});$(id)?.focus({preventScroll:true})};
$('tones').onchange=$('choices').onchange;
$('sample').onclick=e=>{const word=e.target.closest('.mk');if(word)about(word.dataset.kind)};
$('flip').onclick=()=>{short=!short;preview()};
$('plainAgain').onclick=()=>{settings={...STANDARD};keepIn('looks',null);apply();choices()};
$('gear').onclick=()=>go('einstellungen');
$('leave').onclick=()=>go(before,true);

/* ---------- Rezept dauerhaft ändern, immer mit Rückgängig ---------- */
let timer;
function toast(text,back,time=back?9000:3000){
  clearTimeout(timer);$('toast').hidden=false;$('toast').firstElementChild.textContent=text;
  $('toast').lastElementChild.hidden=!back;$('toast').lastElementChild.onclick=()=>{$('toast').hidden=true;back()};
  timer=setTimeout(()=>$('toast').hidden=true,time);
}
function change(text,next,message){
  const id=recipe.id,before=now(id),was=state;
  put(id,text);keepIn(id,{...state,...next});turn(id);
  toast(message,()=>{restore(id,before);keepIn(id,was);if(!$('book').hidden&&recipe.id===id)turn(id)});
}

/* ---------- Umrechnen: Man tippt ein, wie viel man von einer Zutat hat, und alles andere geht mit ---------- */
const number=s=>{const n=Number(String(s).trim().replace(',','.'));return n>0?n:null};
const typed=box=>{const v=[...box.querySelectorAll('input')].map(x=>number(x.value));return v.every(Boolean)&&v.at(-1)>=v[0]?[v[0],v.at(-1)]:null};
const field=(value,label,id='')=>`<input${id&&` id="${id}"`} inputmode="decimal" enterkeyhint="done" autocomplete="off" aria-label="${esc(label)}" value="${value}">`;
const TICK='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
/* editing: die Zutat, deren Menge gerade ein Feld ist, mit den Zahlen vorher */
let editing=null,touched=0;
function editFood(i){
  if(editing)stop();
  const f=foods[i],raw=n=>comma(METRIC.includes(f.unit)?round(scaled(n)):Math.round(scaled(n)*100)/100),low=raw(f.total),high=raw(f.upto),slot=$('foods').children[i].querySelector('.slot');
  slot.innerHTML=`<span class="edit"><button class="main" id="ok" aria-label="Umrechnen">${TICK}</button>${field(low,'Menge '+f.name,'low')}${high===low?'':'–'+field(high,'Menge bis','high')}${esc(f.unit)}</span>`;
  editing={f,low,high,box:slot.firstChild};$('low').focus();$('low').select();
}
function stop(){editing=null;draw()}
function accept(){
  if(!editing)return;
  const{f,low,high,box}=editing,now=typed(box);if(!now)return;
  const lower=$('low').value!==low,upper=$('high')&&$('high').value!==high;stop();
  if(lower)set({factor:now[0]/f.total});else if(upper)set({factor:now[1]/f.upto});
}
$('foods').addEventListener('click',e=>{if(e.target.closest('#ok'))accept()});
$('foods').addEventListener('input',()=>{if(editing)$('ok').disabled=!typed(editing.box)});
for(const type of['pointerdown','pointerup'])addEventListener(type,()=>touched=Date.now(),true);
/* Daneben tippen bricht ab und tut sonst nichts, außer auf eine andere Menge.
   Das hängt am Rezept und nicht an der ganzen Seite: Sonst meldet das iPhone Tipps auf bloßen Text gar nicht. */
$('book').addEventListener('click',e=>{if(!editing||e.target.closest('.edit'))return;const i=e.target.closest('.amount')?.closest('li').dataset.i;e.stopPropagation();e.preventDefault();stop();if(i)editFood(Number(i))},true);
addEventListener('keydown',e=>{if(!editing)return;if(e.key==='Enter'&&e.target.closest('.edit input')){e.preventDefault();accept()}if(e.key==='Escape')stop()});
/* Hat die Tastatur einen eigenen Haken, nimmt er nur das Feld weg: das heißt fertig */
addEventListener('focusout',e=>{if(editing&&e.target.closest?.('.edit')&&!e.relatedTarget&&Date.now()-touched>500&&document.hasFocus())accept()});

/* ---------- Bearbeiten: Hier rechnet nichts mit. Mengen und Text sind zwei Ansichten desselben Rezepts. ---------- */
let writing=null,first='';
/* origin: der Text, auf den sich die Felder beziehen. Jede Eingabe wird neu auf ihn angewendet. */
let origin='';
function figures(){
  origin=$('text').value;const r=parse(origin),[one,many=one]=r.meta.portion.split(/,\s*/),servings=Number(r.meta.servings)||1,{factor=1}=memo(writing,{});let n=0;
  const line=(name,note,fields,unit,data)=>`<li${data}><span>${esc(name)}${note?` <small>${esc(dash(note))}</small>`:''}</span><span class="fields">${fields.replace(/<input[^>]*>/g,'<label>$&</label>')}</span><span class="unit">${esc(unit)}</span></li>`;
  $('figures').innerHTML=`<h1 class="page-title">${esc(r.meta.title||'Ohne Titel')}</h1>`
    +(Math.abs(factor-1)>1e-9?'<p class="quiet">Hier stehen die gespeicherten Mengen, nicht die umgerechneten.</p>':'')
    +`<ul class="pile">${line('Rezept ergibt','',field(comma(servings),'Rezept ergibt'),servings===1?one:many,' data-servings')}</ul>`
    +r.steps.map((s,i)=>{const list=s.parts.filter(p=>p.kind==='food'&&p.amount!=null);return list.length?`<h2>${esc(s.title||'Schritt '+(i+1))}</h2><ul class="pile">${list.map(p=>line(p.name,p.note,field(comma(p.amount),'Menge '+p.name)+(p.upto===p.amount?'':'–'+field(comma(p.upto),'Menge bis')),p.unit,` data-n="${n++}"`)).join('')}</ul>`:''}).join('');
}
$('figures').addEventListener('input',()=>{
  let text=origin,wrong=false;
  for(const li of $('figures').querySelectorAll('li')){
    const now=typed(li);li.classList.toggle('wrong',!now);if(!now){wrong=true;continue}
    if([...li.querySelectorAll('input')].every(x=>x.value===x.defaultValue))continue;
    text='servings'in li.dataset?setMeta(text,'servings',now[0]):changeUse(text,Number(li.dataset.n),...now);
  }
  $('text').value=text;inspect();if(wrong)$('store').disabled=true;
});
/* Auf dem iPhone entscheidet die Lage beim Antippen, wie weit die Seite rutscht. Darum kommt das Feld vorher in die obere Hälfte: So bleiben es und Speichern im Bild. */
const touch=matchMedia('(pointer:coarse)');
function reach(x){if(!touch.matches)return;$('write').classList.add('typing');$('figures').scrollTop+=x.getBoundingClientRect().top-innerHeight/4}
$('figures').addEventListener('mousedown',e=>{if(touch.matches&&e.target.matches('label'))e.preventDefault()});
$('figures').addEventListener('click',e=>{const x=e.target.closest('label')?.control;if(!x)document.activeElement.blur();else if(x!==document.activeElement)reach(x)});
$('figures').addEventListener('focusin',e=>{if(e.target.select)e.target.select()});
$('figures').addEventListener('focusout',e=>{if(!e.relatedTarget)$('write').classList.remove('typing')});
$('figures').addEventListener('keydown',e=>{if(e.key!=='Enter')return;const all=[...$('figures').querySelectorAll('input')],next=all[all.indexOf(e.target)+1];e.preventDefault();if(next){reach(next);next.focus()}else e.target.blur()});
function present(mode){
  $('write').dataset.mode=mode;$('toFigures').setAttribute('aria-pressed',mode==='figures');$('toText').setAttribute('aria-pressed',mode==='text');
  if(mode==='figures'){figures();$('figures').scrollTop=0}else{inspect();$('text').scrollTop=0}
}
$('toFigures').onclick=()=>present('figures');$('toText').onclick=()=>present('text');
function startNew(text){keepIn('draft',text);if(location.hash==='#neu')compose(null);else location.hash='neu'}
function compose(id){
  writing=id;first=id?textOf(id):memo('draft','')||blank('');$('text').value=first;$('tasks').hidden=!id;inspect();present(id?'figures':'text');
  if(!id){const at=first.indexOf('title: ')+7;if(at>6&&first[at]==='\n'){$('text').focus();$('text').setSelectionRange(at,at)}}
}
function inspect(){
  const r=parse($('text').value),g=gather(r.steps),found=check($('text').value);
  $('store').disabled=!r.meta.title||!r.steps.length;
  const n=(k,a,b)=>k+' '+(k===1?a:b),stop=/^Es fehlt ein Titel|^Es gibt noch keinen Schritt/;
  /* Wer noch nichts geschrieben hat, hat auch noch nichts falsch gemacht */
  $('report').innerHTML=!writing&&$('text').value===blank(r.meta.title)?'':`<p>${n(r.steps.length,'Schritt','Schritte')}, ${n(g.foods.length,'Zutat','Zutaten')}, ${n(g.tools.length,'Gerät','Geräte')}</p><ul>${found.map(f=>`<li${stop.test(f)?' class="stop"':''}>${esc(f)}</li>`).join('')}</ul>`;
}
/* Mit der Tastatur wird das Feld niedriger: Die angetippte Zeile bleibt darin zu sehen */
let tapped=0;
$('text').onpointerdown=e=>tapped=e.clientY;
$('text').onfocus=()=>requestAnimationFrame(()=>{const t=$('text'),over=tapped-t.getBoundingClientRect().bottom+60;if(over>0)t.scrollTop+=over});
$('text').oninput=()=>{if(!writing)keepIn('draft',$('text').value);inspect()};
$('cancel').onclick=()=>{
  const id=writing,text=$('text').value,changed=text!==first,mode=$('write').dataset.mode;
  if(!id){if(!changed)keepIn('draft',null);go('',true);if(changed)toast('Entwurf behalten, + öffnet ihn wieder');return}
  go(id,true);if(changed)toast('Änderungen verworfen',()=>{go('bearbeiten-'+id);setTimeout(()=>{$('text').value=text;inspect();present(mode)})});
};
$('store').onclick=()=>{
  const text=$('text').value.trim()+'\n';
  if(!writing){const id=slug(parse(text).meta.title);put(id,text);keepIn('draft',null);go(id,true);return toast('Rezept gespeichert')}
  const id=writing,before=now(id),old=before.text,was=memo(id,{});if(text!==old)put(id,text);
  if(parse(old).steps.length!==parse(text).steps.length||gather(parse(old).steps).foods.length!==gather(parse(text).steps).foods.length)keepIn(id,{...was,foods:[],steps:[]});
  go(id,true);if(text!==old)toast('Gespeichert',()=>{restore(id,before);keepIn(id,was);if(!$('book').hidden&&recipe.id===id)turn(id)});
};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('text').value);toast('Rezepttext kopiert')}catch{toast('Kopieren wurde nicht erlaubt')}};
/* Löschen fragt nach: Statt der Leiste steht dort der Knopf dafür. Daneben tippen bricht ab und tut sonst nichts. */
let asking=false;
function ask(on){asking=on;$('sure').hidden=!on;$('view').hidden=on||!!old}
$('drop').onclick=()=>ask(true);
$('book').addEventListener('click',e=>{if(!asking||e.target.closest('#really,#drop'))return;e.stopPropagation();e.preventDefault();ask(false)},true);
addEventListener('keydown',e=>{if(asking&&e.key==='Escape')ask(false)});
/* Lesen, Umrechnen, Abhaken und Schreiben gehen immer, alles andere braucht den Server */
function reachable(){for(const id of['drop','really','toPics','toPast','toGone','keep','restore'])$(id).disabled=!navigator.onLine}
addEventListener('online',reachable);addEventListener('offline',reachable);reachable();
$('really').onclick=()=>{ask(false);const id=recipe.id,before=now(id),title=parse(before.text).meta.title;put(id,null);go('',true);toast(`${title} gelöscht`,()=>{restore(id,before);if(!$('list').hidden)list()})};
/* Sonderzeichen sind auf der Handytastatur mühsam: Wörter markieren, Knopf tippen */
$('keys').onpointerdown=e=>e.preventDefault();
$('keys').onclick=e=>{
  const kind=e.target.dataset.k;if(!kind)return;
  const t=$('text'),a=t.selectionStart,b=t.selectionEnd,sel=t.value.slice(a,b).trim(),m=sel.match(/^(\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?)\s*(?:(mg|g|kg|ml|cl|l|TL|EL|Prisen?|Bund|Zehen?|Dosen?|min|h|Minuten?|Stunden?)\b)?\s*(.*)$/u);
  const amount=m?m[1].replace(/,/g,'.').replace(/\s*[-–]\s*/,'-')+(m[2]?'%'+m[2]:''):'',gap=a&&t.value.slice(0,a).trimEnd()!==''?'\n\n':'';
  const[text,back]=kind==='food'?[`@${m?m[3]:sel}{${amount}}`,amount?0:1]:kind==='tool'?[`#${sel}{}`,sel?0:2]:kind==='time'?[`~{${amount||'%min'}}`,amount?0:5]:kind==='step'?[`${gap}== ${sel} ==\n\n`,sel?0:5]:[`${gap}> ${sel}`,0];
  const space=!sel&&kind!=='step'&&kind!=='note'&&a&&/\S/.test(t.value[a-1])?' ':'';
  let from=a;if(kind==='step'||kind==='note'){while(from>0&&/\s/.test(t.value[from-1]))from--}
  t.focus();t.setRangeText(space+text,from,b,'end');const at=from+space.length+text.length-(kind==='food'&&!sel?2:back);t.setSelectionRange(at,at);t.oninput();
};

settings={...STANDARD,...memo('looks',{})};
/* Früher hatten die Akzentfarben eigene Namen */
settings.accent={pumpkin:'orange',plum:'pink',petrol:'teal'}[settings.accent]??settings.accent;if(!PALETTES[settings.palette])settings.palette='vivid';
apply();
shelve();route();
}
