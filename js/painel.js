(function () {
'use strict';
const config=window.DIVINE_SUPABASE, $=s=>document.querySelector(s);
const login=$('#login'), pane=$('#gestao'), edit=$('#produto'), list=$('#lista'), aviso=$('#aviso');
const field=n=>edit.elements.namedItem(n);
let jwt='', rows=[], snapshot=null;
const estoque=$('#grade-estoque'), galeria=$('#fotos-preview'), fotoSite='https://thomas4332.github.io/divine-essence/img/';
const editor=$('#editor'), cards=$('#lista-pecas'), search=$('#busca'), filter=$('#filtro'), signout=$('#sair');
const word=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const photo=/^(?:[A-Za-z0-9_-]{5,20}|[a-f0-9-]{36}\.(?:jpg|png|webp))$/;
// Confirmações somem sozinhas; erros ficam até a próxima ação.
let avisoTimer=0;
const msg=(t,erro=false)=>{
 clearTimeout(avisoTimer);aviso.textContent=t;aviso.classList.toggle('aviso--erro',erro);
 if(t&&!erro&&!t.endsWith('…'))avisoTimer=setTimeout(()=>{aviso.textContent='';},6000);
};
const titulo=t=>{$('#titulo').textContent=t;document.title=t+' | Divine Essence';};
// Alterações não salvas na ficha: pergunta antes de descartar.
let sujo=false;
const podeDescartar=()=>!sujo||window.confirm('Descartar as alterações não salvas desta ficha?');
async function api(path,options={}) {
 const headers={apikey:config.key,...(jwt?{Authorization:'Bearer '+jwt}:{}),...options.headers};
 const r=await fetch(config.url+path,{...options,headers});
 if(!r.ok&&path.startsWith('/auth/v1/token')&&r.status===400) throw new Error('E-mail ou senha incorretos.');
 if(r.status===429) throw new Error('Muitas tentativas. Aguarde um pouco e tente de novo.');
 if(path.startsWith('/rest/')&&r.status===404) throw new Error('O banco da loja ainda não recebeu a atualização do painel.');
 if(path.startsWith('/rest/')&&r.status===400) throw new Error('O banco recusou os dados. Confira os campos da ficha.');
 if(!r.ok) throw new Error(r.status===401?'Sessão inválida ou expirada. Saia e entre novamente.':r.status===403?'Sua conta não tem permissão para esta operação.':'Operação não concluída (HTTP '+r.status+').');
 const texto=await r.text();
 return texto?JSON.parse(texto):null;
}
const json={ 'Content-Type':'application/json' };
// Campos públicos da peça: os mesmos que o banco aceita. Estoque nunca entra aqui,
// porque quem visita o site consegue ler o catálogo publicado.
const publicos=['id','nome','categoria','descricao','marca','fonte','post','fotos','novidade'];
function node(tag,cls,text) {
 const n=document.createElement(tag); if(cls)n.className=cls; if(text!==undefined)n.textContent=text; return n;
}
function grade(d) {
 const salvos=Array.isArray(d.estoquePorVariacao)?d.estoquePorVariacao:null;
 const v=salvos||(Array.isArray(d.tamanhos)?d.tamanhos:[]);
 return v.map(x=>typeof x==='string'?{tamanho:x}:x).filter(x=>x&&typeof x.tamanho==='string'&&x.tamanho.trim());
}
function saldo(d) {
 const v=grade(d), q=v.map(x=>Number.isInteger(x.quantidade)&&x.quantidade>=0?x.quantidade:null);
 return q.some(n=>n>0)?'estoque':q.length&&q.every(n=>n===0)?'zerado':'nao-informado';
}
function estoqueTexto(d) {
 const v=grade(d), conhecidos=v.filter(x=>Number.isInteger(x.quantidade)&&x.quantidade>=0);
 const total=conhecidos.reduce((s,x)=>s+x.quantidade,0);
 if(!conhecidos.length)return 'Quantidade não informada';
 if(conhecidos.length<v.length)return total+' un. confirmadas · contagem parcial';
 return total===0?'Sem estoque':total+' un. em estoque';
}
function fotoValida(codigo, segundoPlano, falha) {
 if(typeof codigo!=='string'||!photo.test(codigo))return null;
 const img=node('img');img.loading=segundoPlano?'lazy':'eager';
 const remoto=/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(codigo);
 const caminhos=remoto?[config.url+'/storage/v1/object/public/divine-fotos/'+codigo]:
   ['img/'+codigo+'.jpg',fotoSite+codigo+'.jpg'];
 let idx=0;
 img.addEventListener('error',()=>{idx++; if(idx<caminhos.length)img.src=caminhos[idx];else if(falha)falha(img);});
 img.src=caminhos[0];
 return img;
}
function adicionarVariante(v={}, autofocus=false) {
 const linha=node('div','variante');
 const controles=[['Tamanho','tamanho',v.tamanho,12],['Cor','cor',v.cor,35],['Modelo','modelo',v.modelo,35],['Quantidade','quantidade',v.quantidade,6]];
 for(const [nome,tag,valor,max] of controles){
  const l=node('label',null,nome), input=node('input');input.dataset.campo=tag;input.value=valor??'';
  if(tag==='quantidade'){input.type='number';input.min='0';input.max='100000';input.step='1';input.placeholder='Não informada';input.inputMode='numeric';}
  else {input.type='text';input.maxLength=max;input.placeholder=tag==='tamanho'?'P, 38, Único':'Opcional';if(tag==='tamanho')input.required=true;}
  l.append(input);linha.append(l);
 }
 const tirar=node('button','botao botao--contorno','Remover opção');tirar.type='button';
 tirar.addEventListener('click',()=>{linha.remove();sujo=true;$('#estoque-vazio').hidden=!!estoque.children.length;$('#nova-variante').focus();});
 linha.append(tirar);estoque.append(linha);$('#estoque-vazio').hidden=true;
 if(autofocus)linha.querySelector('input').focus();
}
function lerEstoque() {
 const vistos=new Set();
 return [...estoque.querySelectorAll('.variante')].map(linha=>{
  const get=n=>linha.querySelector('[data-campo="'+n+'"]').value.trim();
  const tamanho=get('tamanho'),cor=get('cor'),modelo=get('modelo'),q=get('quantidade');
  const quantidade=q===''?null:Number(q), chave=word(tamanho)+'|'+word(cor)+'|'+word(modelo);
  if(!tamanho||vistos.has(chave))throw new Error('Informe o tamanho e evite opções repetidas.');
  if(quantidade!==null&&(!Number.isInteger(quantidade)||quantidade<0||quantidade>100000))throw new Error('Use uma quantidade inteira ou deixe em branco.');
  vistos.add(chave);return {tamanho,...(cor?{cor}:{}),...(modelo?{modelo}:{}),quantidade};
 });
}
function displayRows() {
 const shown=rows.filter(r=>(filter.value==='todas'||(filter.value==='visiveis'&&!r.somenteVitrine&&r.publicado)||(filter.value==='ocultas'&&!r.somenteVitrine&&!r.publicado)||(filter.value==='vitrine'&&r.somenteVitrine)||saldo(r.dados||{})===filter.value)&&
  word([r.dados?.nome,r.dados?.marca,r.dados?.categoria,r.id].join(' ')).includes(word(search.value.trim())));
 $('#resumo').textContent=shown.length?shown.length+' de '+rows.length+(rows.length===1?' peça':' peças'):
  rows.length?'Nenhuma peça encontrada com estes filtros.':'Nenhuma peça cadastrada.';
 cards.replaceChildren(...shown.map(row=>{
  const d=row.dados||{}, item=node('li'), button=node('button','peca');
  button.type='button'; button.setAttribute('aria-pressed',String(!editor.hidden&&list.value===row.id));
  const first=Array.isArray(d.fotos)?d.fotos[0]:null;
  const badge=node('span','peca__selo','DE');badge.setAttribute('aria-hidden','true');button.append(badge);
  const img=fotoValida(first,false,erro=>erro.replaceWith(badge));
  if(img){img.alt='';img.setAttribute('width','58');img.setAttribute('height','58');badge.replaceWith(img);}
  const txt=node('span','peca__texto');
  txt.append(node('span','peca__nome',d.nome||row.id),node('span','peca__legenda',[d.marca,d.categoria].filter(Boolean).join(' · ')||'Sem categoria'));
  const vars=grade(d).map(x=>[x.tamanho,x.cor,x.modelo].filter(Boolean).join(' · '));
  txt.append(node('span','peca__legenda',vars.length?vars.join(' / '):'Tamanhos não informados'),node('span','peca__estoque peca__estoque--'+saldo(d),estoqueTexto(d)));
  button.append(txt,node('span',row.publicado&&!row.somenteVitrine?'etiqueta etiqueta--visivel':'etiqueta',row.somenteVitrine?'Fora do painel':row.publicado?'Vitrine':'Oculta'));
  button.addEventListener('click',()=>openEditor(row.id));
  item.append(button);return item;
 }));
}
function openEditor(id) {
 if(!podeDescartar())return;
 list.value=id; fill(id); editor.hidden=false; displayRows(); $('#editor-titulo').focus();
}
function closeEditor(focus) {
 const i=[...cards.querySelectorAll('button')].findIndex(b=>b.getAttribute('aria-pressed')==='true');
 editor.hidden=true;list.value='';edit.reset();sujo=false;displayRows();
 if(focus)(cards.querySelectorAll('button')[i]||$('#nova')).focus();
}
function fill(id) {
 const row=rows.find(r=>r.id===id), d=row?.dados||{};
 edit.reset();
 $('#editor-titulo').textContent=row?(d.nome||row.id):'Nova peça';
 $('#aviso-importacao').hidden=!row?.somenteVitrine;
 for(const n of ['id','nome','categoria','descricao','marca','fonte','post']) field(n).value=d[n]||'';
 field('id').readOnly=Boolean(row);
 field('fotos').value=(d.fotos||[]).join('\n');
 field('novidade').checked=Boolean(d.novidade); field('publicado').checked=Boolean(row?.publicado);
 estoque.replaceChildren(); $('#estoque-vazio').hidden=!!grade(d).length; grade(d).forEach(v=>adicionarVariante(v));
 galeria.replaceChildren();
 (Array.isArray(d.fotos)?d.fotos:[]).forEach((f,i)=>{
  const img=fotoValida(f,false,erro=>{erro.hidden=true;});if(!img)return;
  img.alt='Foto '+(i+1)+' de '+(d.nome||'esta peça');
  galeria.append(img);
 });
 sujo=false;idManual=false;
}
async function refresh(id='') {
 const live=await api('/rest/v1/divine_catalogo?select=id,dados,publicado,ordem&order=ordem.asc,id.asc');
 const estoques=new Map((await api('/rest/v1/divine_estoque?select=peca_id,variacoes')).map(e=>[e.peca_id,e.variacoes]));
 if(snapshot===null){
  try{const r=await fetch('data/produtos.json',{cache:'no-cache'});if(!r.ok)throw new Error('Catálogo de referência indisponível');const data=await r.json();snapshot=Array.isArray(data)?data:[];}catch(_){snapshot=null;}
 }
 const ref=new Map((snapshot||[]).map(d=>[d.id,d]));
 rows=live.map(row=>({...row,dados:{...ref.get(row.id),...row.dados,...(estoques.has(row.id)?{estoquePorVariacao:estoques.get(row.id)}:{})}}));
 for(const id of live.map(x=>x.id))ref.delete(id);
 rows.push(...[...ref.values()].map(d=>({id:d.id,dados:d,somenteVitrine:true,publicado:false,ordem:0})));
 list.replaceChildren(new Option('Cadastrar nova peça',''),...rows.map(r=>new Option(r.dados.nome+(r.publicado?'':' (oculta)'),r.id)));
 const ativos=rows.filter(r=>!r.somenteVitrine), shown=ativos.filter(r=>r.publicado).length;
 $('#total').textContent=ativos.length; $('#visiveis').textContent=shown; $('#ocultas').textContent=ativos.length-shown;
 const cats=[...new Set([...rows.map(r=>r.dados.categoria).filter(Boolean),'Vestidos e saias','Conjuntos','Jeans e shorts','Blusas e tops','Calças'])].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 field('categoria').replaceChildren(new Option('Selecione…',''),...cats.map(c=>new Option(c,c)));
 list.value=id; if(id)fill(id); displayRows();
}
// Ao enviar, a senha volta a ficar oculta: não fica à vista nem se a entrada falhar.
const mostrarSenha=$('#mostrar-senha');
function exibirSenha(v){mostrarSenha.checked=v;login.elements.namedItem('password').type=v?'text':'password';}
mostrarSenha.addEventListener('change',()=>exibirSenha(mostrarSenha.checked));
login.addEventListener('submit',async e=>{
 e.preventDefault(); exibirSenha(false); const submit=login.querySelector('button'); submit.disabled=true; msg('Entrando…');
 try {
 const v=new FormData(login);
 const data=await api('/auth/v1/token?grant_type=password',{method:'POST',headers:json,body:JSON.stringify({email:v.get('email'),password:v.get('password')})});
 jwt=data.access_token; if(!jwt) throw new Error('Não consegui iniciar a sessão.');
 if(!(await api('/rest/v1/divine_admins?select=user_id&limit=1')).length) throw new Error('Esta conta ainda não foi autorizada para o painel.');
 await pedirCodigo(); login.reset(); login.hidden=true; etapa2.hidden=false; $('#etapa2-titulo').focus(); msg('');
 } catch(err){jwt='';login.elements.namedItem('password').value='';msg(err.message,true);} finally{submit.disabled=false;}
});
// Segunda etapa: sem o código do aplicativo, o painel não abre. A tela só orienta;
// quem barra de verdade são as regras do banco, que exigem sessão "aal2".
const etapa2=$('#etapa2'), qr=$('#etapa2-qr'), chave=$('#etapa2-chave'), codigo=etapa2.elements.namedItem('codigo');
let fator='';
async function pedirCodigo() {
 const fatores=((await api('/auth/v1/user')).factors||[]).filter(f=>f.factor_type==='totp');
 const pronto=fatores.find(f=>f.status==='verified');
 $('#etapa2-cadastro').hidden=!!pronto;
 if(pronto){fator=pronto.id;return;}
 for(const f of fatores)await api('/auth/v1/factors/'+encodeURIComponent(f.id),{method:'DELETE'});
 const novo=await api('/auth/v1/factors',{method:'POST',headers:json,body:JSON.stringify({factor_type:'totp',friendly_name:'Painel Divine Essence'})});
 const svg=String(novo?.totp?.qr_code||'').replace(/^data:image\/svg\+xml;utf-?8,/i,'');
 if(!novo?.id||!novo.totp?.secret||!svg.trimStart().startsWith('<'))throw new Error('Não consegui preparar a verificação em duas etapas.');
 fator=novo.id;
 // Como imagem, o SVG não executa script.
 qr.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 chave.textContent=novo.totp.secret.match(/.{1,4}/g).join(' ');
}
function limparEtapa2(){fator='';etapa2.reset();etapa2.hidden=true;qr.removeAttribute('src');chave.textContent='';}
etapa2.addEventListener('submit',async e=>{
 e.preventDefault();const submit=etapa2.querySelector('[type=submit]');if(submit.disabled||!fator)return;
 submit.disabled=true;msg('Conferindo…');
 try{
  const rota='/auth/v1/factors/'+encodeURIComponent(fator);
  const desafio=await api(rota+'/challenge',{method:'POST',headers:json,body:'{}'});
  let sessao;
  try{sessao=await api(rota+'/verify',{method:'POST',headers:json,body:JSON.stringify({challenge_id:desafio.id,code:codigo.value.trim()})});}
  catch(err){throw /HTTP 4/.test(err.message)?new Error('Código incorreto ou vencido. Use o que aparece agora no aplicativo.'):err;}
  if(!sessao?.access_token)throw new Error('Não consegui iniciar a sessão.');
  jwt=sessao.access_token;await refresh();limparEtapa2();
  pane.hidden=false;signout.hidden=false;document.body.classList.add('com-sessao');titulo('Catálogo');search.focus();msg('');
 }catch(err){codigo.value='';codigo.focus();msg(err.message,true);}finally{submit.disabled=false;}
});
$('#etapa2-voltar').addEventListener('click',async()=>{
 limparEtapa2();login.hidden=false;login.elements.namedItem('email').focus();msg('');
 try{await api('/auth/v1/logout?scope=local',{method:'POST'});}catch(_){}
 jwt='';
});
// Outro site não pode exibir o painel dentro de um quadro para capturar cliques.
if(window.top!==window.self){login.hidden=true;msg('Abra o painel diretamente no navegador.',true);}
// Abre a foto de verdade (arquivo falso é recusado) e grava uma cópia nova em JPG, sem
// localização nem outros dados do celular.
async function prepararFoto(f) {
 let img;
 try{img=await createImageBitmap(f);}catch(_){throw new Error('O arquivo "'+f.name+'" não é uma foto válida.');}
 try{
  if(img.width*img.height>60e6)throw new Error('A foto "'+f.name+'" é grande demais.');
  const escala=Math.min(1,1600/Math.max(img.width,img.height)), tela=document.createElement('canvas');
  tela.width=Math.max(1,Math.round(img.width*escala));tela.height=Math.max(1,Math.round(img.height*escala));
  const c=tela.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,tela.width,tela.height);c.drawImage(img,0,0,tela.width,tela.height);
  const copia=await new Promise(ok=>tela.toBlob(ok,'image/jpeg',.88));
  if(!copia)throw new Error('Não consegui preparar a foto "'+f.name+'".');
  return copia;
 }finally{img.close();}
}
search.addEventListener('input',displayRows);
filter.addEventListener('change',displayRows);
$('#nova').addEventListener('click',()=>openEditor(''));
$('#nova-variante').addEventListener('click',()=>{adicionarVariante({},true);sujo=true;});
let idManual=false;
edit.addEventListener('input',e=>{
 sujo=true;
 if(e.target===field('id'))idManual=true;
 if(e.target===field('nome')&&!list.value&&!idManual)field('id').value=word(field('nome').value).replace(/[^a-z0-9]+/g,'-').slice(0,60).replace(/^-+|-+$/g,'');
});
window.addEventListener('beforeunload',e=>{if(sujo)e.preventDefault();});
$('#fechar-editor').addEventListener('click',()=>{if(podeDescartar())closeEditor(true);});
$('#sair').addEventListener('click',async ()=>{
 if(!podeDescartar())return;
 try{await api('/auth/v1/logout',{method:'POST'});}catch(_){}
 jwt='';rows=[];resetPedidos();estoque.replaceChildren();galeria.replaceChildren();search.value='';filter.value='todas';closeEditor(false);list.replaceChildren();pane.hidden=true;signout.hidden=true;login.hidden=false;document.body.classList.remove('com-sessao');titulo('Painel da loja');login.elements.namedItem('email').focus();msg('Você saiu.');
});
edit.addEventListener('submit',async e=>{
 e.preventDefault();const submit=edit.querySelector('button');submit.disabled=true;msg('Salvando…');
 try{
 const selected=rows.find(r=>r.id===list.value), current=selected?.somenteVitrine?null:selected;
 const d={}; for(const n of publicos)if(selected?.dados?.[n]!==undefined)d[n]=selected.dados[n];
 for(const n of ['id','nome','categoria','descricao','marca','fonte','post']) { const val=field(n).value.trim(); if(val)d[n]=val; else delete d[n]; }
 if(!/^[a-z0-9-]{1,60}$/.test(d.id||'')||!d.nome||!d.categoria)throw new Error('Preencha identificador, nome e categoria.');
 if(d.fonte&&!/^https:\/\/www\.(lancaperfume|myfavorite|shoulder)\.com\.br\/[a-z0-9\/-]+$/.test(d.fonte))throw new Error('Informe um link oficial de uma marca autorizada.');
 const variacoes=lerEstoque();
 d.novidade=field('novidade').checked; d.fotos=field('fotos').value.split(/\s+/).filter(Boolean);
 const files=[...field('novas').files], ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
 if(!d.fotos.every(f=>photo.test(f))||d.fotos.length+files.length>12||!d.fotos.length&&!files.length)throw new Error('Informe entre 1 e 12 fotos válidas.');
 if(files.some(f=>!ext[f.type]||f.size>8388608||!f.size))throw new Error('Selecione fotos JPG, PNG ou WebP de até 8 MB.');
 if(!list.value && rows.some(r=>r.id===d.id))throw new Error('Esse identificador já existe. Selecione a peça na lista.');
 const prontas=[];for(const f of files)prontas.push(await prepararFoto(f));
 for(const f of prontas){const n=crypto.randomUUID()+'.jpg';await api('/storage/v1/object/divine-fotos/'+n,{method:'POST',headers:{'Content-Type':'image/jpeg'},body:f});d.fotos.push(n);field('fotos').value=d.fotos.join('\n');}
 const payload={id:d.id,dados:d,publicado:field('publicado').checked,ordem:current?.ordem??(Math.min(0,...rows.map(r=>r.ordem))-10)};
 const saved=await api('/rest/v1/divine_catalogo'+(current?'?id=eq.'+encodeURIComponent(current.id):''),{method:current?'PATCH':'POST',headers:{...json,Prefer:'return=representation'},body:JSON.stringify(payload)});
 if(!saved?.length)throw new Error('A peça não foi gravada. Confira sua permissão.');
 try{await api('/rest/v1/divine_estoque?on_conflict=peca_id',{method:'POST',headers:{...json,Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({peca_id:d.id,variacoes})});}
 catch(err){throw new Error('A peça foi salva, mas o estoque não: '+err.message);}
 await refresh(d.id);msg(payload.publicado?'Peça salva. Já aparece no site.':'Peça salva como oculta. Ela não aparece no site.');
 }catch(err){msg(err.message,true);}finally{submit.disabled=false;}
});

// Pedidos privados: as permissões são aplicadas no Supabase, não na interface.
const nav=[...document.querySelectorAll('[data-painel]')];
const ordemForm=$('#pedido-form'), ordList=$('#lista-pedidos'), ordStatus=$('#pedidos-resumo');
const canais={whatsapp:'WhatsApp',instagram:'Instagram',loja:'Loja física',outro:'Outro'};
const situacoes={confirmado:'Confirmado',entregue:'Entregue',cancelado:'Cancelado'};
let pedidos=[], pedidoId=null, pedFetch=0, pedidosProntos=false, pendente=false, vista='catalogo';
function secao(nome) {
 vista=nome;
 nav.forEach(b=>{const ativa=b.dataset.painel===nome;b.setAttribute('aria-pressed',String(ativa));$('#'+b.getAttribute('aria-controls')).hidden=!ativa;});
 titulo({catalogo:'Catálogo',pedidos:'Pedidos',visitas:'Visitas'}[nome]);
 if(nome==='pedidos')carregarPedidos();
}
nav.forEach(b=>b.addEventListener('click',()=>secao(b.dataset.painel)));
const of=n=>ordemForm.elements.namedItem(n);
const ids=/^[a-f0-9-]{36}$/i;
function fecharPedido(restaurar) {
 ordemForm.reset();pedidoId=null;of('referencia').readOnly=false;ordemForm.hidden=true;
 if(restaurar)$('#novo-pedido').focus();
}
function abrirPedido(o) {
 if(pendente)return;
 ordemForm.reset();pedidoId=o?.id||null;of('referencia').readOnly=Boolean(pedidoId);
 $('#pedido-form-titulo').textContent=pedidoId?'Editar pedido':'Novo pedido';
 of('data_pedido').value=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Recife'}).format(new Date());
 if(o)for(const k of ['referencia','cliente','itens','canal','situacao','data_pedido'])of(k).value=o[k]||'';
 ordemForm.hidden=false;(pedidoId?of('situacao'):of('referencia')).focus();
}
function resetPedidos() {
 pedFetch++;pedidosProntos=false;pedidos=[];ordList.replaceChildren();ordStatus.textContent='';
 $('#busca-pedido').value='';$('#filtro-pedido').value='';
 ['confirmados','entregues','cancelados'].forEach(s=>$('#ord-'+s).textContent='—');
 fecharPedido(false);secao('catalogo');
}
function mostrarPedidos() {
 if(!pedidosProntos)return;
 const busca=word($('#busca-pedido').value.trim()), situacao=$('#filtro-pedido').value;
 const filtrados=pedidos.filter(o=>(!situacao||o.situacao===situacao)&&word([o.referencia,o.cliente,o.itens].join(' ')).includes(busca));
 ordList.replaceChildren(...filtrados.map(o=>{
  const item=node('li','pedido-item'), linha=node('div','pedido-item__topo'), textos=node('div');
  textos.append(node('strong',null,o.referencia+(o.cliente?' · '+o.cliente:'')),node('span','etiqueta etiqueta--'+o.situacao,situacoes[o.situacao]),node('p','secundario',[o.data_pedido.split('-').reverse().join('/'),canais[o.canal]].join(' · ')));
  const edit=node('button','botao botao--contorno','Editar');edit.type='button';edit.setAttribute('aria-label','Editar pedido '+o.referencia);edit.addEventListener('click',()=>abrirPedido(o));
  linha.append(textos,edit);item.append(linha,node('p','pedido-item__itens',o.itens));return item;
 }));
 for(const [campo,status] of [['confirmados','confirmado'],['entregues','entregue'],['cancelados','cancelado']])$('#ord-'+campo).textContent=pedidos.filter(o=>o.situacao===status).length;
 ordStatus.textContent=pedidos.length?filtrados.length+' de '+pedidos.length+' pedidos recentes. Até 100 exibidos.':'Nenhum pedido registrado.';
}
const rotaPedidos='/rest/v1/divine_pedidos';
async function carregarPedidos() {
 const sessao=jwt, atual=++pedFetch;
 if(!sessao)return;
 pedidosProntos=false;ordStatus.textContent='Carregando pedidos…';
 try {
  const resposta=await api(rotaPedidos+'?select=id,referencia,cliente,itens,canal,situacao,data_pedido&order=data_pedido.desc,criado_em.desc&limit=100');
  if(jwt!==sessao||atual!==pedFetch)return;
  pedidos=Array.isArray(resposta)?resposta:[];pedidosProntos=true;mostrarPedidos();
 }catch(_){if(jwt===sessao&&atual===pedFetch){ordList.replaceChildren();['confirmados','entregues','cancelados'].forEach(s=>$('#ord-'+s).textContent='—');ordStatus.textContent='Não foi possível carregar os pedidos. Abra a aba novamente para tentar.';}}
}
$('#novo-pedido').addEventListener('click',()=>abrirPedido());
$('#fechar-pedido').addEventListener('click',()=>{if(!pendente)fecharPedido(true);});
$('#busca-pedido').addEventListener('input',()=>mostrarPedidos());
$('#filtro-pedido').addEventListener('change',()=>mostrarPedidos());
ordemForm.addEventListener('submit',async e=>{
 e.preventDefault(); if(pendente||!jwt)return;
 const sessao=jwt, id=pedidoId, botao=ordemForm.querySelector('[type=submit]'), dados={};
 for(const k of ['cliente','itens','canal','situacao','data_pedido'])dados[k]=of(k).value.trim();
 dados.cliente=dados.cliente||null;if(!id)dados.referencia=of('referencia').value.trim();
 if(!dados.itens||(!id&&!dados.referencia)||(id&&!ids.test(id))) {ordStatus.textContent='Preencha a referência e as peças do pedido.';return;}
 pendente=true;botao.disabled=true;ordStatus.textContent='Salvando pedido…';
 try{
  const resposta=await api(rotaPedidos+(id?'?id=eq.'+encodeURIComponent(id):''),{method:id?'PATCH':'POST',headers:{...json,Prefer:'return=representation'},body:JSON.stringify(dados)});
  if(jwt!==sessao)return;
  if(!Array.isArray(resposta)||resposta.length!==1)throw new Error('O pedido não foi salvo.');
  fecharPedido(vista==='pedidos');await carregarPedidos();
  if(jwt===sessao)msg('Pedido salvo.');
 }catch(err){if(jwt===sessao)ordStatus.textContent=err.message.includes('409')?'Essa referência já está cadastrada.':'Não consegui salvar o pedido. Confira os dados e tente novamente.';}
 finally{pendente=false;botao.disabled=false;}
});
})();
