/* Cooklang lesen und einzelne Mengen im Text ändern. Der Text der Datei bleibt immer die Quelle. */
const TOKEN=/([@#])(\??)([^@#~{}\n]+?)(?:\|([^{}\n]+?))?\{([^}]*)\}(?:\(([^)]*)\))?|~[^{\s]*\{([^}]*)\}/gu;
const METRIC=['g','kg','mg','ml','cl','l'],PARTS=[[0,''],[1/8,'⅛'],[1/4,'¼'],[1/3,'⅓'],[1/2,'½'],[2/3,'⅔'],[3/4,'¾'],[1,'']];
/* Einheiten, die sich ineinander umrechnen lassen */
const SIZE={mg:['Gewicht',.001],g:['Gewicht',1],kg:['Gewicht',1000],ml:['Volumen',1],cl:['Volumen',10],l:['Volumen',1000],TL:['Volumen',5],EL:['Volumen',15]};

/* Eine Menge ist immer eine Spanne; bei „285“ sind beide Enden gleich */
function range(text){const [low,high=low]=text.replace(/,/g,'.').split(/\s*[-–]\s*/).map(Number);return text.trim()?{amount:low,upto:high}:{amount:null,upto:null}}
const quantity=text=>{const [amount='',unit='']=text.replace(/^\s*=/,'').split('%');return{...range(amount),unit:unit.trim(),fixed:/^\s*=/.test(text)}};

function split(text){
  const out=[];let at=0;
  for(const m of text.matchAll(TOKEN)){
    if(m.index>at)out.push({text:text.slice(at,m.index)});
    if(m[1])out.push({kind:m[1]==='@'?'food':'tool',name:m[3].trim(),shown:(m[4]||m[3]).trim(),optional:m[2]==='?',...quantity(m[5]),note:m[6]||''});
    else out.push({kind:'time',text:m[7].replace('%',' ')});
    at=m.index+m[0].length;
  }
  if(at<text.length)out.push({text:text.slice(at)});
  return out;
}

/* Abschnitt = Schritt. Ohne Überschriften ist jeder Absatz ein Schritt. */
function parse(src){
  const [,front='',body]=src.replace(/\r/g,'').trim().match(/^(?:---\n([\s\S]*?)\n?---(?:\n|$))?([\s\S]*)$/);
  const meta={title:'',servings:'1',portion:'Portion, Portionen',tags:''};
  for(const line of front.split('\n')){const i=line.indexOf(':');if(i>0)meta[line.slice(0,i).trim()]=line.slice(i+1).trim()}
  const steps=[],lead=[],headed=/^=+\s*\S/m.test(body);
  for(const block of body.trim().split(/\n\s*\n/).flatMap(b=>b.split(/\n(?==)|(?<=^=.*)\n/m)).map(b=>b.trim()).filter(Boolean)){
    const head=block.match(/^=+\s*(.*?)\s*=*$/);
    if(head)steps.push({title:head[1],parts:[],notes:[]});
    else if(block[0]==='>')(steps.length?steps.at(-1).notes:lead).push(block.replace(/^>\s*/gm,'').replace(/\n/g,' '));
    else{
      if(!headed||!steps.length)steps.push({title:'',parts:[],notes:[]});
      const s=steps.at(-1);if(s.parts.length)s.parts.push({text:' '});s.parts.push(...split(block.replace(/\s*--\s.*$/gm,'').replace(/\n/g,' ')));
    }
  }
  return{meta,lead,tags:meta.tags.replace(/[\[\]]/g,'').split(',').map(t=>t.trim()).filter(Boolean),steps:steps.filter(s=>s.parts.length),extras:steps.filter(s=>!s.parts.length)};
}

/* Gleiche Zutaten aus allen Schritten zusammenzählen */
const keyOf=p=>p.name+'|'+p.unit;
function gather(steps){
  const foods=new Map(),tools=new Set();
  steps.forEach((s,i)=>s.parts.forEach(p=>{
    if(p.kind==='tool')tools.add(p.name);
    if(p.kind!=='food')return;
    const key=keyOf(p),f=foods.get(key)||{key,name:p.name,unit:p.unit,fixed:p.fixed,optional:p.optional,total:null,upto:null,uses:[]};
    if(p.amount!=null){f.total=(f.total||0)+p.amount;f.upto=(f.upto||0)+p.upto}
    f.optional&&=p.optional;f.uses.push({step:i+1,amount:p.amount,upto:p.upto,note:p.note});foods.set(key,f);
  }));
  return{foods:[...foods.values()],tools:[...tools]};
}

/* Zahlen */
const round=n=>n>=20?Math.round(n):n>=2?Math.round(n*2)/2:Math.round(n*10)/10;
const comma=n=>String(n).replace('.',',');
const nearest=n=>{const whole=Math.floor(n+1e-9),part=PARTS.reduce((a,b)=>Math.abs(b[0]-(n-whole))<Math.abs(a[0]-(n-whole))?b:a);return{whole,part}};
function show(n,unit){
  if(METRIC.includes(unit))return comma(round(n));
  if(n<.1)return'< ⅛';
  const{whole,part:[value,sign]}=nearest(n);
  return value===1?String(whole+1):(whole||'')+sign||'⅛';
}
/* Die Zahl, wie sie angezeigt wird, zum Speichern */
const neat=(n,unit)=>METRIC.includes(unit)?round(n):n<.1?Math.round(n*100)/100:(({whole,part})=>Math.round((whole+part[0])*100)/100)(nearest(n));
const written=(low,high,unit,fixed)=>(fixed?'=':'')+(low===high?low:low+'-'+high)+(unit?'%'+unit:'');
const convert=(n,from,to)=>from===to?n:SIZE[from]&&SIZE[to]&&SIZE[from][0]===SIZE[to][0]?n*SIZE[from][1]/SIZE[to][1]:null;

/* Den Text ändern: nur die Mengen von Zutaten, alles andere bleibt Zeichen für Zeichen gleich */
function rewrite(src,change){
  const start=(src.match(/^\s*---\n[\s\S]*?\n---\n/)||[''])[0].length;
  return src.slice(0,start)+src.slice(start).replace(TOKEN,(whole,sign,opt,name,alias,inner)=>{
    if(sign!=='@')return whole;
    const q=quantity(inner),next=q.amount==null?null:change({name:name.trim(),...q});
    return next==null?whole:whole.replace('{'+inner+'}','{'+next+'}');
  });
}
function setMeta(src,key,value){
  const line=new RegExp('^'+key+':.*$','m'),front=src.match(/^\s*---\n[\s\S]*?\n---\n/);
  if(!front)return`---\n${key}: ${value}\n---\n\n${src}`;
  return line.test(front[0])?src.replace(line,`${key}: ${value}`):src.replace(/---\n/,`---\n${key}: ${value}\n`);
}
/* Eine Skalierung fest in die Datei schreiben */
function scaleText(src,factor){
  const servings=Number(parse(src).meta.servings)||1;
  return setMeta(rewrite(src,q=>q.fixed?null:written(neat(q.amount*factor,q.unit),neat(q.upto*factor,q.unit),q.unit)),'servings',Math.round(servings*factor*100)/100);
}
/* Eine Zutat ändern; steht sie in mehreren Schritten, wird anteilig verteilt und die Summe stimmt genau */
function changeFood(src,food,low,high,unit){
  let left=food.uses.filter(u=>u.amount!=null).length,lowLeft=low,highLeft=high;
  const tidy=n=>Math.round(n*1000)/1000;
  return rewrite(src,q=>{
    if(keyOf(q)!==food.key)return null;
    const last=--left===0,a=last?tidy(lowLeft):neat(low*q.amount/food.total,unit),b=last?tidy(highLeft):neat(high*q.upto/food.upto,unit);
    lowLeft-=a;highLeft-=b;
    return written(a,b,unit,q.fixed);
  });
}

/* Was beim Schreiben auffallen sollte */
function check(src){
  const r=parse(src),found=[];
  if(!r.meta.title)found.push('Es fehlt ein Titel: „title: …“ oben zwischen den Strichen.');
  if(!(Number(r.meta.servings)>0))found.push('„servings“ braucht eine Zahl.');
  if(!r.steps.length)found.push('Es gibt noch keinen Schritt.');
  r.steps.forEach((s,i)=>{
    const where=s.title?`„${s.title}“`:`Schritt ${i+1}`;
    if(s.parts.filter(p=>p.kind==='time').length>1)found.push(`${where} hat mehrere Zeiten. Besser zwei Schritte.`);
    for(const p of s.parts){
      if(p.kind==='food'&&Number.isNaN(p.amount))found.push(`${where}: Die Menge von „${p.name}“ ist keine Zahl.`);
      if(!p.kind&&/[@#~]\S/.test(p.text))found.push(`${where}: Hinter „${p.text.match(/[@#~]\S*/)[0]}“ fehlt {}.`);
    }
  });
  return found;
}
if(typeof module!=='undefined')module.exports={parse,gather,check,rewrite,scaleText,changeFood,setMeta,convert,show,neat};
