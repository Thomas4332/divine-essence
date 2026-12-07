'use strict';
const P='https://www.instagram.com/divineessence.moda/p/';
const catalog=[
 {id:'jeans-escuro',name:'Blusa escura com jeans',type:'Jeans e shorts',desc:'Blusa escura e jeans em uma produção casual fotografada em frente à loja.',photos:['DgXy86dJYeU']},
 {id:'camiseta-estampada',name:'Camiseta estampada com jeans',type:'Jeans e shorts',desc:'Camiseta clara com estampa frontal e jeans de lavagem escura. Veja os três enquadramentos.',photos:['DgNcid-MBNY','DgNcYFEsZLl','DgNbcMgsUBp']},
 {id:'conjunto-rosa',name:'Conjunto rosa com acabamento listrado',type:'Conjuntos',desc:'Blusa rosa de gola contrastante e short com amarração, em foto publicada pela loja.',photos:['DgAYkeYMsjp']},
 {id:'vestido-escuro',name:'Vestido escuro com bolsa estruturada',type:'Vestidos e saias',desc:'Look com vestido escuro e bolsa de alça curta, fotografado ao ar livre.',photos:['Df8Gridssk_']},
 {id:'look-bege',name:'Look bege de duas peças',type:'Conjuntos',desc:'Produção bege com parte de cima e peça curta, em dois enquadramentos em frente à vitrine.',photos:['Df7aPPluBQ9','Df7aGTjBjtq']},
 {id:'camiseta-preta',name:'Camiseta preta e short jeans',type:'Jeans e shorts',desc:'Camiseta preta com lettering e short jeans claro. Veja a foto de corpo inteiro e o detalhe da parte de cima.',photos:['Df5dMIXvNIG','Df5dS0AvhYt']}
];
const el=id=>document.getElementById(id);
const grid=el('grid'), query=el('query'), category=el('category'), favBtn=el('favorites'), modal=el('look');
let favorites=new Set();try{favorites=new Set(JSON.parse(localStorage.getItem('divine-colecoes-favoritos')||'[]'));}catch{}
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const src=k=>'img/'+k+'.jpg';
const wa=p=>'https://wa.me/5583993433652?text='+encodeURIComponent('Olá! Vi este look no catálogo da Divine Essence: '+p.name+'. Podem me informar os tamanhos disponíveis e o valor? Publicação: '+P+p.photos[0]+'/');
let opener=null;
function make(tag,props={},value=''){const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='className')n.className=v;else n.setAttribute(k,v);} if(value)n.textContent=value;return n;}
function open(p, trigger){
 opener=trigger;
 el('look-title').textContent=p.name;el('look-category').textContent=p.type;el('look-desc').textContent=p.desc;
 const choose=i=>{el('look-img').src=src(p.photos[i]);el('look-img').alt=p.name+', foto '+(i+1);el('look-source').href=P+p.photos[0]+'/';el('look-wa').href=wa(p);[...el('gallery').children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));};
 el('gallery').replaceChildren();
 if(p.photos.length>1)p.photos.forEach((k,i)=>{const b=make('button',{type:'button','aria-label':'Foto '+(i+1)+' de '+p.photos.length,'aria-pressed':'false'});b.append(make('img',{src:src(k),alt:''}));b.addEventListener('click',()=>choose(i));el('gallery').append(b);});
 choose(0);modal.showModal();el('close').focus();
}
function card(p){
 const n=make('article',{className:'card'});
 const photo=make('button',{className:'photo-btn',type:'button','aria-label':'Abrir '+p.name});photo.append(make('img',{src:src(p.photos[0]),alt:p.name,loading:'lazy',decoding:'async'}));photo.addEventListener('click',ev=>open(p,ev.currentTarget));
 const heart=make('button',{className:'heart',type:'button'});
 const heartUI=()=>{const on=favorites.has(p.id);heart.setAttribute('aria-pressed',String(on));heart.setAttribute('aria-label',(on?'Remover dos favoritos: ':'Salvar nos favoritos: ')+p.name);heart.textContent=on?'♥':'♡';};heartUI();
 heart.addEventListener('click',()=>{if(favorites.has(p.id))favorites.delete(p.id);else favorites.add(p.id);try{localStorage.setItem('divine-colecoes-favoritos',JSON.stringify([...favorites]));}catch{}if(favBtn.getAttribute('aria-pressed')==='true')render();else heartUI();});
 const copy=make('div',{className:'card-text'});copy.append(make('span',{className:'badge'},p.type),make('h3',{},p.name));
 const detail=make('button',{className:'detail-btn',type:'button'},p.photos.length===1?'Ver foto':'Ver '+p.photos.length+' fotos');detail.addEventListener('click',ev=>open(p,ev.currentTarget));const contact=make('a',{className:'card-contact',href:wa(p),target:'_blank',rel:'noopener','aria-label':'Consultar '+p.name+' no WhatsApp'},'Consultar no WhatsApp');copy.append(detail,contact);n.append(photo,heart,copy);return n;
}
function render(){const words=norm(query.value).split(/\s+/).filter(Boolean);const results=catalog.filter(p=>(!category.value||category.value===p.type)&&(favBtn.getAttribute('aria-pressed')==='false'||favorites.has(p.id))&&words.every(w=>norm(p.name+' '+p.type+' '+p.desc).includes(w)));grid.replaceChildren(...results.map(card));el('count').textContent=results.length===1?'1 look encontrado':results.length+' looks encontrados';el('empty').hidden=results.length!==0;}
document.querySelectorAll('[data-collection]').forEach(link=>link.addEventListener('click',ev=>{ev.preventDefault();query.value='';category.value=link.dataset.collection;favBtn.setAttribute('aria-pressed','false');render();el('vitrine').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});history.replaceState(null,'','#vitrine');category.focus({preventScroll:true});}));
query.addEventListener('input',render);category.addEventListener('change',render);favBtn.addEventListener('click',()=>{favBtn.setAttribute('aria-pressed',String(favBtn.getAttribute('aria-pressed')==='false'));render();});
el('reset').addEventListener('click',()=>{query.value='';category.value='';favBtn.setAttribute('aria-pressed','false');render();query.focus();});
modal.addEventListener('close',()=>{if(opener?.isConnected)opener.focus();opener=null;});
el('close').addEventListener('click',()=>modal.close());modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();}});
render();
