/* DESCONSIDERAR ITENS na aba FERRAMENTAS POR PRENSA (pedidos do Edvaldo, 15/12/2026).
   - Cada linha da lista (ferramenta × pedido) tem, só para o dono, a lista "Desconsiderar…" com os motivos (MOTIVOS).
     Escolher o motivo só MARCA o item (rascunho na tela, linha amarela); dá para marcar vários, desfazer cada um ou DESCARTAR tudo.
     15/12 tarde (Edvaldo): "preciso desconsiderar vários itens e só depois salvar; pedir senha em todo item é complexo".
   - Barra fixa embaixo: "N alterações · SALVAR · DESCARTAR". SALVAR grava TUDO numa publicação só (ação desconsiderar_lote,
     cada item vira uma linha no histórico) e dispara UM recálculo, sem pedir senha (pedido dele; o recálculo só traz o ajuste
     online, lê o Acesys pelo banco em modo leitura, recalcula e publica: botão 2, ~1 min).
   - Reconsiderar (no quadro "Itens desconsiderados" ou na linha ainda não recalculada) também entra no rascunho.
   - O rascunho fica na página principal (sobrevive à recarga do painel quando sai publicação nova) até salvar ou descartar.
   - Gravado em _gestao.itensDesconsiderados: {'FERRAMENTA|PEDIDO': {ferramenta, pedido, cliente, prensa, kg, motivo, em}}.
   - O PC traz pela sincronização e conciliacao/ppcp_web.py zera o saldo a produzir das linhas desse item antes de montar a
     Carga vs Capacidade, as somas P7/P4/pintura e as listas por prensa; devolve resumo_diario.capacidade.desconsiderados.
     Sem o atualizador (fora do computador PCP), vale na próxima atualização.
   - 15/12 (Edvaldo: "a inteligência tem que estar no site"): quando a publicação traz capacidade.entrada, a carga é refeita no
     navegador (carga-navegador.js) já sem os desconsiderados; o SALVAR não chama mais o computador PCP.
   - 16/12 (Edvaldo: "desconsiderar desse mês não quer dizer que sai da programação, ele entra mês que vem e deve permanecer
     no número total"): SALDO CANCELADO e SALDO RESIDUAL saem da carga; os demais motivos saem só de dezembro e vão para a
     reserva de janeiro (destino 'janeiro' em capacidade.desconsiderados). */
(()=>{
 'use strict';
 const MOTIVOS=['FERRAMENTA EM TESTE','SALDO CANCELADO','SALDO RESIDUAL','FERRAMENTA EM FABRICAÇÃO','BLOQUEIO COMERCIAL','REPROGRAMAR PARA O MÊS QUE VEM','FALTA DE LIGA ESPECÍFICA'];
 const MAX=300;
 const nome=x=>String(x??'').trim();
 const ped=x=>String(x??'').split('.')[0].trim();
 const chave=(fe,p)=>nome(fe).toUpperCase()+'|'+ped(p);
 const mapa=snap=>{const m=snap?._gestao?.itensDesconsiderados;return m&&typeof m==='object'?m:{}};
 // procura o item (ferramenta × pedido) na lista completa da publicação
 function achar(snap,fe,p){const F=snap?.resumo_diario?.capacidade?.ferramentas||{},FE=nome(fe).toUpperCase();
  for(const g of ['P7','P4','SEM'])for(const x of F[g]?.itens||[]){if(nome(x.ferramenta).toUpperCase()!==FE)continue;
   const l=(x.lista||[]).find(y=>ped(y.pedido)===p);if(l)return {ferramenta:nome(x.ferramenta),prensa:g==='SEM'?'':g,cliente:nome(l.cliente),kg:Math.round(Number(l.kg||0)*100)/100}}
  return null}

 /* Validação e gravação (chamada por centralViews.action). */
 function aplicar(next,body){
  const fe=nome(body.ferramenta),p=ped(body.pedido),motivo=String(body.motivo??'');
  if(!fe||fe.length>40||fe==='(sem ferramenta)')throw Error('Ferramenta inválida.');
  if(!/^\d{1,12}$/.test(p))throw Error('Pedido inválido.');
  if(motivo&&!MOTIVOS.includes(motivo))throw Error('Escolha um dos motivos da lista.');
  next._gestao??={};const t=next._gestao.itensDesconsiderados??={};
  const k=chave(fe,p),antes=Object.keys(t).find(x=>x.toUpperCase()===k);
  if(!motivo){if(!antes)throw Error('O item '+fe+' · pedido '+p+' não está desconsiderado.');const era=t[antes];delete t[antes];
   return 'Reconsiderado '+fe+' · pedido '+p+' (estava desconsiderado: '+era.motivo+')'}
  const info=achar(next,fe,p);
  if(!info&&!antes)throw Error('Item '+fe+' · pedido '+p+' não está na carteira desta publicação.');
  if(!antes&&Object.keys(t).length>=MAX)throw Error('Limite de '+MAX+' itens desconsiderados.');
  const v={...(antes?t[antes]:{}),...(info||{}),ferramenta:info?.ferramenta||t[antes]?.ferramenta||fe,pedido:p,motivo,em:new Date().toISOString()};
  if(antes&&antes!==k)delete t[antes];
  t[k]=v;
  return 'Desconsiderado '+v.ferramenta+' · pedido '+p+(v.cliente?' · '+v.cliente:'')+(v.kg?' · '+Math.round(v.kg).toLocaleString('pt-BR')+' kg':'')+' · motivo: '+motivo;
 }

 /* Várias marcações de uma vez (SALVAR da barra): aplicadas em ordem com a mesma validação; se uma falhar, nada é salvo.
    Devolve um texto por item (cada um vira uma linha do histórico). */
 function aplicarLote(next,body){
  const ops=Array.isArray(body.ops)?body.ops:[];
  if(!ops.length)throw Error('Nenhum item marcado para salvar.');
  if(ops.length>MAX)throw Error('Itens demais numa gravação (máximo '+MAX+').');
  return ops.map((op,i)=>{try{return aplicar(next,{ferramenta:op?.ferramenta,pedido:op?.pedido,motivo:op?.motivo})}catch(e){throw Error('Item '+(i+1)+' ('+nome(op?.ferramenta)+' · '+ped(op?.pedido)+'): '+e.message)}});
 }

 /* Quadro + botões dentro da cópia exibida (a publicação gravada não muda). */
 const CSS=`<style>
.dsc-box{font-family:"Segoe UI",Calibri,Arial,sans-serif;color:#1B2430;border:1px solid #D5DBE3;border-left:5px solid #6B7280;border-radius:6px;background:#F7F8FA;padding:10px 14px;margin:8px 0 12px;display:flex;flex-direction:column;gap:8px;font-size:14px}
.dsc-box[hidden]{display:none}
.dsc-tit{display:flex;flex-wrap:wrap;gap:4px 18px;align-items:baseline}.dsc-tit b{font-size:15px;font-weight:800}.dsc-tit span{color:#4A5565}
.dsc-tot{display:flex;flex-wrap:wrap;gap:8px}
.dsc-tot span{font-weight:700;font-size:13px;padding:3px 10px;border-radius:12px;border:1px solid #C8D0DB;background:#fff}
.dsc-tot .p7{background:#0B3D91;border-color:#0B3D91;color:#fff}.dsc-tot .p4{background:#8EC5F2;border-color:#8EC5F2;color:#0B2E55}.dsc-tot .pint{background:#fff;border-color:#9AA3AF;color:#1B2430}
.dsc-tb{width:100%;border-collapse:collapse;font-size:13px}.dsc-tb th,.dsc-tb td{padding:5px 8px;border-bottom:1px solid #E3E7ED;text-align:left;white-space:nowrap}
.dsc-tb th{font-size:11px;text-transform:uppercase;letter-spacing:.3px;color:#374151!important;background:#E9ECF1!important;position:static!important}.dsc-tb td.k{text-align:right;font-variant-numeric:tabular-nums}
.dsc-wrap{overflow:auto;max-height:340px}
.dsc-st{font-size:12px;font-weight:700;padding:2px 8px;border-radius:10px;white-space:nowrap}
.dsc-st.ok{background:#E7F4EA;color:#1E7B34}.dsc-st.pend{background:#FFF4E0;color:#9A5B00}.dsc-st.fora{background:#F3F4F6;color:#4A5565}
.dsc-msg{font-weight:700}.dsc-msg.err{color:#B42318}.dsc-msg.ok{color:#1E7B34}
.dsc-bt{display:none;font:inherit;font-size:12px;font-weight:700;padding:4px 9px;border-radius:4px;border:1px solid #6B7280;background:#fff;color:#374151;cursor:pointer;margin-left:6px}
.dsc-bt:hover{background:#EEF0F3}.dsc-bt.volta{border-color:#1E7B34;color:#1E7B34}.dsc-bt.ir{border-color:#0F766E;color:#0F766E}
html.pf-dono .dsc-bt{display:inline-block}
.dsc-sel{display:none;font:inherit;font-size:12px;padding:3px 4px;border:1px solid #9AA3AF;border-radius:4px;background:#fff;color:#374151;margin-left:4px;max-width:190px}
html.pf-dono .dsc-sel{display:inline-block}
.dsc-prev{display:block;width:100%;font-size:14px;font-weight:700;color:#9A5B00;background:#FFF4CC;border-radius:4px;padding:3px 8px;margin-top:4px}.dsc-prev b{font-size:16px;color:#7A4A00}.dsc-prev i{font-weight:400;font-style:normal;color:#4A5565}
tr.dsc-mark td{background:#FFF4CC!important}
.dsc-tag.mk{background:#FFE08A;color:#7A4A00}
#dsc-bar{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;padding:10px 18px;background:#1B2430;color:#fff;font-family:"Segoe UI",Calibri,Arial,sans-serif;font-size:15px;box-shadow:0 -4px 16px #0004}
#dsc-bar[hidden]{display:none}#dsc-bar b{font-size:17px;color:#FFD400}#dsc-bar span{color:#D5DBE3}
#dsc-bar .dsc-bar-msg{flex:1;font-weight:700;color:#9FE3B0}#dsc-bar .dsc-bar-msg.err{color:#FFB4A8}
#dsc-bar button{font:inherit;font-size:15px;font-weight:800;padding:8px 18px;border-radius:6px;cursor:pointer;border:1px solid #fff;background:transparent;color:#fff}
#dsc-bar .dsc-salvar{background:#1E7B34;border-color:#1E7B34}#dsc-bar button:disabled{opacity:.5;cursor:wait}
table.pf-tb .dsc-bt{font-size:11px!important;padding:3px 7px!important;min-height:0!important;min-width:0!important;line-height:1.2!important;margin-left:4px}
tr.dsc-pend td{background:#F3F4F6!important;color:#8A94A3!important;text-decoration:line-through;text-decoration-color:#B42318}
tr.dsc-pend td.pf-obs,tr.dsc-pend td.pf-ac{text-decoration:none}
.dsc-tag{display:inline-block;margin:1px 4px 1px 0;font-size:12px;font-weight:700;padding:2px 8px;border-radius:10px;background:#FDECEA;color:#B42318;text-decoration:none}
.dsc-f{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:14px}
.dsc-f select{font:inherit;font-size:14px;padding:5px 8px;border:1px solid #9AA3AF;border-radius:4px;min-width:260px}
.dsc-f button{font:inherit;font-size:13px;font-weight:700;padding:5px 12px;border-radius:4px;cursor:pointer;border:1px solid #6B7280;background:#fff}
.dsc-f button.conf{background:#B42318;border-color:#B42318;color:#fff}.dsc-f button.conf:disabled{opacity:.45;cursor:not-allowed}
</style>`;

 function dados(snap){
  const cap=snap?.resumo_diario?.capacidade||{},A=Array.isArray(cap.desconsiderados)?cap.desconsiderados:null,D=mapa(snap),linhas=[];
  const aplic=new Map((A||[]).map(x=>[String(x.chave||chave(x.ferramenta,x.pedido)).toUpperCase(),x]));
  const vistos=new Set();
  for(const [k0,v] of Object.entries(D)){const k=k0.toUpperCase();vistos.add(k);const a=aplic.get(k);
   linhas.push({k,ferramenta:v.ferramenta||k.split('|')[0],pedido:v.pedido||k.split('|')[1],cliente:(a&&a.cliente)||v.cliente||'',prensa:a?(a.prensa||''):(v.prensa||''),
    kg:a?Number(a.kg||0):Number(v.kg||0),pintura:a?Number(a.pintura_kg||0):null,motivo:v.motivo,em:v.em,
    destino:a?.destino||(/^SALDO (CANCELADO|RESIDUAL)$/.test(String(v.motivo||''))?'sai':'janeiro'),
    s:a?(a.na_carteira===false?'fora':(a.motivo&&a.motivo!==v.motivo?'pend':'ok')):'pend'})}
  for(const [k,a] of aplic)if(!vistos.has(k))linhas.push({k,ferramenta:a.ferramenta,pedido:a.pedido,cliente:a.cliente||'',prensa:a.prensa||'',kg:Number(a.kg||0),pintura:Number(a.pintura_kg||0),motivo:a.motivo,em:a.em,s:'volta'});
  linhas.sort((a,b)=>(b.kg-a.kg)||(a.k<b.k?-1:1));
  const DK=new Set(Object.keys(D).map(k=>k.toUpperCase())),tot={P7:0,P4:0,pint:0,jan:0};for(const x of A||[]){if(!DK.has(String(x.chave||'').toUpperCase()))continue;if(x.destino==='janeiro'){tot.jan+=Number(x.kg||0);continue}if(x.prensa==='P7'||x.prensa==='P4')tot[x.prensa]+=Number(x.kg||0);tot.pint+=Number(x.pintura_kg||0)}
  return {linhas,tot,pcAplica:!!A,D};
 }

 function injetar(html,snap,owner,opts){try{
  const d=dados(snap);
  if(!/<div[^>]*id="ferr-dash"/.test(html)&&!/<div[^>]*id="plan-dash"/.test(html))return html;
  const payload=JSON.stringify({linhas:d.linhas,tot:d.tot,pcAplica:d.pcAplica,chaves:Object.keys(d.D).map(k=>k.toUpperCase()),motivos:MOTIVOS,aviso:opts?.aviso||'',rascunho:opts?.rascunho||{}}).replaceAll('</','<\\/');
  html=html.replace(/<div([^>]*)id="ferr-dash"/,m=>'<div class="dsc-box" id="dsc-ferr" hidden></div>'+m)
           .replace(/<div([^>]*)id="plan-dash"/,m=>'<div class="dsc-box" id="dsc-plan" hidden></div>'+m);
  return html.replace(/<\/html>\s*$/i,'')+CSS+'<script>window.__DSC='+payload+';('+iframeJs.toString()+')();<\/script></html>';
 }catch(e){console.warn('desconsiderar item não ligado',e);return html}}

 /* Roda dentro do iframe. */
 function iframeJs(){
  const S=window.__DSC,P=new Set(S.chaves),R=(S.rascunho&&typeof S.rascunho==='object')?S.rascunho:{};
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const t=n=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1}).format((n||0)/1000)+' t';
  const kg=n=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0}).format(Math.round(n||0));
  const dt=s=>s?String(s).slice(8,10)+'/'+String(s).slice(5,7)+' '+String(s).slice(11,16):'—';
  const K=(fe,p)=>String(fe||'').trim().toUpperCase()+'|'+String(p||'').split('.')[0].trim();
  const ST={ok:['ok','FORA DA CARGA'],okjan:['ok','EM JANEIRO'],pend:['pend','sai da carga no recálculo'],pendjan:['pend','vai para janeiro no recálculo'],volta:['pend','reconsiderado · volta no recálculo'],fora:['fora','não está mais na carteira']};
  let salvando=false;
  const avisaParent=()=>{try{parent.postMessage({type:'item-desconsiderar-rascunho',rascunho:R},'*')}catch(_){}};
  function marcar(fe,p,motivo){const k=K(fe,p);R[k]={ferramenta:fe,pedido:String(p),motivo};avisaParent();tudo()}
  function desfazer(k){delete R[k];avisaParent();tudo()}
  function quadro(el,curto){
   if(!el)return;const L=S.linhas;if(!L.length&&!S.aviso){el.hidden=true;return}el.hidden=false;
   const kgPend=L.filter(x=>x.s==='pend').reduce((s,x)=>s+(x.kg||0),0),pills=[];
   if(S.tot.P7>.5)pills.push(`<span class="p7">P7 −${t(S.tot.P7)}</span>`);if(S.tot.P4>.5)pills.push(`<span class="p4">P4 −${t(S.tot.P4)}</span>`);if(S.tot.pint>.5)pills.push(`<span class="pint">PINTURA −${t(S.tot.pint)}</span>`);
   if(S.tot.jan>.5)pills.push(`<span>PASSARAM PARA JANEIRO ${t(S.tot.jan)}</span>`);
   if(!pills.length)pills.push('<span>nada fora da carga ainda</span>');if(kgPend>.5)pills.push(`<span style="background:#FFF4E0;border-color:#F0D58A;color:#9A5B00">aguardando recálculo −${t(kgPend)}</span>`);
   const tot=`<div class="dsc-tot">${pills.join('')}</div>`;
   const pend=L.filter(x=>x.s==='pend'||x.s==='volta').length;
   const aviso=S.aviso?`<div class="dsc-msg ok">${esc(S.aviso)}</div>`:'';
   const nPend=pend?`<div class="dsc-msg err">${pend} item(ns) aguardando o recálculo da carga. <button type="button" class="dsc-bt ir" data-recalc="1">RECALCULAR CARGA AGORA</button></div>`:'';
   const n=L.filter(x=>x.s!=='volta').length;
   if(curto){el.innerHTML=`<div class="dsc-tit"><b>ITENS DESCONSIDERADOS (${n})</b><span>fora de dezembro: saldo cancelado/residual sai da carga, os outros motivos passam para janeiro</span></div>${tot}${aviso}${nPend}<div><button type="button" class="dsc-bt ir" data-ir="1" style="display:inline-block">Ver e reconsiderar na aba Ferramentas por prensa →</button></div>`;return}
   const acao=x=>{if(x.s==='volta')return '';const k=String(x.k).toUpperCase();if(R[k])return `<span class="dsc-tag mk">vai reconsiderar</span><button type="button" class="dsc-bt" data-desfaz="${esc(k)}">Desfazer</button>`;
    return `<button type="button" class="dsc-bt volta" data-fe="${esc(x.ferramenta)}" data-ped="${esc(x.pedido)}">Reconsiderar</button>`};
   el.innerHTML=`<div class="dsc-tit"><b>ITENS DESCONSIDERADOS (${n})</b><span>saem de dezembro até você reconsiderar: SALDO CANCELADO e SALDO RESIDUAL saem da carga; os outros motivos passam para a reserva de janeiro e continuam no total</span></div>${tot}${aviso}${nPend}<div class="dsc-msg" id="dsc-msg" aria-live="polite"></div>${L.length?`<div class="dsc-wrap"><table class="dsc-tb"><thead><tr><th>Ferramenta</th><th>Pedido</th><th>Cliente</th><th>Prensa</th><th>Kg</th><th>Pintura kg</th><th>Motivo</th><th>Em</th><th>Situação</th><th></th></tr></thead><tbody>${L.map(x=>`<tr${R[String(x.k).toUpperCase()]?' class="dsc-mark"':''}><td><b>${esc(x.ferramenta)}</b></td><td>${esc(x.pedido)}</td><td>${esc(x.cliente)}</td><td>${esc(x.prensa||'—')}</td><td class="k">${kg(x.kg)}</td><td class="k">${x.pintura==null?'—':kg(x.pintura)}</td><td>${esc(x.motivo||'')}</td><td>${dt(x.em)}</td><td>${(st=>`<span class="dsc-st ${st[0]}">${st[1]}</span>`)(ST[(x.s==='ok'||x.s==='pend')&&x.destino==='janeiro'?x.s+'jan':x.s])}</td><td>${acao(x)}</td></tr>`).join('')}</tbody></table></div>`:''}`;
  }
  const msg=(m,ok)=>{const e=document.getElementById('dsc-msg');if(e){e.textContent=m;e.className='dsc-msg '+(ok?'ok':'err')}};
  function barra(){
   let b=document.getElementById('dsc-bar');if(!b){b=document.createElement('div');b.id='dsc-bar';document.body.append(b)}
   const v=Object.values(R),nd=v.filter(x=>x.motivo).length,nr=v.length-nd;
   document.body.style.paddingBottom=v.length?'70px':'';if(!v.length){b.hidden=true;return}b.hidden=false;
   b.innerHTML=`<b>${v.length} ${v.length>1?'itens marcados':'item marcado'}</b><span>${nd?nd+' a desconsiderar':''}${nd&&nr?' · ':''}${nr?nr+' a reconsiderar':''} · nada foi gravado ainda</span><span class="dsc-bar-msg" id="dsc-bar-msg"></span><button type="button" class="dsc-descartar">DESCARTAR</button><button type="button" class="dsc-salvar">SALVAR (${v.length})</button>`;
   const bs=b.querySelector('.dsc-salvar'),bd=b.querySelector('.dsc-descartar');bs.disabled=bd.disabled=salvando;
   bd.onclick=()=>{for(const k of Object.keys(R))delete R[k];avisaParent();tudo()};
   bs.onclick=()=>{if(salvando)return;salvando=true;bs.disabled=bd.disabled=true;const m=document.getElementById('dsc-bar-msg');if(m)m.textContent='Salvando e publicando…';
    parent.postMessage({type:'item-desconsiderar-lote',ops:Object.values(R)},'*')};
  }
  function limpar(){document.querySelectorAll('[data-dsc-add]').forEach(e=>e.remove());document.querySelectorAll('tr[data-dsc]').forEach(tr=>{tr.classList.remove('dsc-pend','dsc-mark');delete tr.dataset.dsc})}
  function decorar(){
   document.querySelectorAll('#ferr-dash table.pf-tb tbody tr').forEach(tr=>{
    if(tr.dataset.dsc)return;
    const fe=tr.querySelector('td.pf-fe')?.textContent.trim(),p=tr.querySelector('td.pf-pn')?.textContent.trim(),ac=tr.querySelector('td.pf-ac'),o=tr.querySelector('td.pf-obs');
    if(!fe||!ac||!p||!/^\d+$/.test(p)||fe==='(sem ferramenta)')return;
    tr.dataset.dsc='1';const k=K(fe,p),r=R[k],tag=h=>{if(o)o.insertAdjacentHTML('afterbegin',`<span class="dsc-tag${h[1]?' mk':''}" data-dsc-add="1">${h[0]}</span>`)};
    let el;
    if(r){tr.classList.add('dsc-mark');tag([r.motivo?'VAI DESCONSIDERAR · '+esc(r.motivo):'VAI RECONSIDERAR',1]);
     el=document.createElement('button');el.type='button';el.className='dsc-bt';el.textContent='Desfazer';el.onclick=e=>{e.stopPropagation();desfazer(k)};}
    else if(P.has(k)){tr.classList.add('dsc-pend');tag(['DESCONSIDERADO · sai no recálculo']);
     el=document.createElement('button');el.type='button';el.className='dsc-bt volta';el.textContent='Reconsiderar';el.onclick=e=>{e.stopPropagation();marcar(fe,p,'')};}
    else{el=document.createElement('select');el.className='dsc-sel';el.title='Desconsiderar este item: escolha o motivo';
     el.innerHTML='<option value="">Desconsiderar…</option>'+S.motivos.map(m=>`<option>${esc(m)}</option>`).join('');
     el.onclick=e=>e.stopPropagation();el.onchange=()=>{if(el.value)marcar(fe,p,el.value)};}
    el.dataset.dscAdd='1';el.style.marginLeft='0';el.style.marginRight='6px';(o||ac).prepend(el);
   })}
  // 15/12 (Edvaldo: "atualizo um monte de ferramenta e o total não mexe"): prévia no cabeçalho de cada prensa, descontando
  // o que está marcado e o que já foi salvo mas ainda não passou pelo recálculo do computador PCP.
  function previa(){
   let base=null;try{base=(typeof PCP_BASE!=='undefined'&&PCP_BASE.resumo_diario&&PCP_BASE.resumo_diario.capacidade)||null}catch(_){}
   if(!base)return;
   const fora=k=>{const r=R[k];if(r)return !!r.motivo;return P.has(k)};
   const t1=n=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1}).format((n||0)/1000)+' t';
   document.querySelectorAll('#ferr-dash .pf-bloco').forEach(bl=>{
    const id=bl.dataset.b,F=id==='dez'||id==='jan'?(base.ferramentas_mes||{})[id]:base.ferramentas;if(!F)return;
    bl.querySelectorAll('details.pf-grp').forEach(d=>{
     const g=d.dataset.g,v=F[g];const sm=d.querySelector('summary .pf-sm');if(!v||!sm)return;
     let kgT=0,kgF=0;const ferr=new Map(),peds=new Set(),clis=new Set();
     for(const x of v.itens||[])for(const p of x.lista||[]){const kp=Number(p.kg||0);kgT+=kp;
      if(fora(K(x.ferramenta,p.pedido))){kgF+=kp;continue}
      ferr.set(x.ferramenta,(ferr.get(x.ferramenta)||0)+kp);peds.add(String(p.pedido));clis.add(String(p.cliente||''))}
     const old=sm.querySelector('.dsc-prev');
     if(kgF<.5){if(old)old.remove();return}
     const h=`<span class="dsc-prev" data-dsc-add="1">→ sem os desconsiderados: <b>${t1(kgT-kgF)}</b> · ${[...ferr.values()].filter(k=>k>.5).length} ferramentas · ${peds.size} pedidos · ${clis.size} clientes <i>(prévia −${t1(kgF)}; a Carga vs Capacidade muda no recálculo)</i></span>`;
     if(old&&old.outerHTML===h)return;if(old)old.remove();sm.insertAdjacentHTML('beforeend',h);
    })});
  }
  function tudo(){quadro(document.getElementById('dsc-ferr'),false);quadro(document.getElementById('dsc-plan'),true);limpar();decorar();previa();barra()}
  function ligar(){
   tudo();
   document.addEventListener('click',e=>{const b=e.target.closest('.dsc-box .dsc-bt');if(!b||b.disabled)return;
    if(b.dataset.ir){const t=document.getElementById('tab-ferramentas');if(t)t.click();try{window.scrollTo(0,0)}catch(_){}return}
    if(b.dataset.recalc){b.disabled=true;msg('Pedindo o recálculo ao computador PCP…',true);parent.postMessage({type:'item-desconsiderar-recalcular'},'*');return}
    if(b.dataset.desfaz){desfazer(b.dataset.desfaz);return}
    marcar(b.dataset.fe,b.dataset.ped,'')});
   const alvo=document.getElementById('ferr-dash');if(alvo){let fila=0;new MutationObserver(()=>{if(!fila)fila=setTimeout(()=>{fila=0;decorar();previa()},30)}).observe(alvo,{childList:true,subtree:true});decorar()}
   window.addEventListener('message',e=>{if(e.source!==parent)return;
    if(e.data?.type==='prensa-dono')document.documentElement.classList.toggle('pf-dono',!!e.data.dono);
    if(e.data?.type==='item-desconsiderar-aviso'){for(const id of ['dsc-ferr','dsc-plan']){const bx=document.getElementById(id);if(!bx)continue;bx.hidden=false;let m=bx.querySelector('.dsc-rec');if(!m){m=document.createElement('div');m.className='dsc-msg ok dsc-rec';bx.prepend(m)}m.textContent=e.data.msg||''}}
    if(e.data?.type==='item-desconsiderar-erro'){salvando=false;msg(e.data.msg||'Não foi possível salvar.',false);barra();const m=document.getElementById('dsc-bar-msg');if(m){m.textContent=e.data.msg||'Não foi possível salvar.';m.className='dsc-bar-msg err'}document.querySelectorAll('.dsc-box .dsc-bt').forEach(b=>b.disabled=false)}});
   try{parent.postMessage({type:'prensa-dono?'},'*')}catch(_){}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ligar);else ligar();
 }

 window.itemDesconsiderar={aplicar,aplicarLote,injetar,MOTIVOS,chave,rascunho:{},aviso:''};

 /* Página principal: guarda o rascunho, grava tudo de uma vez e dispara um recálculo (sem senha, pedido do Edvaldo). */
 const frame=()=>document.getElementById('panel');
 const dono=()=>!!window.centralCloud?.context?.owner;
 let ocupado=false;
 function limparRascunho(r){const o={};if(!r||typeof r!=='object')return o;for(const [k,v] of Object.entries(r).slice(0,MAX)){
  if(!v||typeof v!=='object')continue;const fe=nome(v.ferramenta).slice(0,40),p=ped(v.pedido).slice(0,12),m=String(v.motivo||'');
  if(fe&&/^\d+$/.test(p)&&(!m||MOTIVOS.includes(m)))o[chave(fe,p)]={ferramenta:fe,pedido:p,motivo:m}}return o}
 async function recalcular(){
  if(!window.centralRobos?.recalcular)return 'Recálculo automático indisponível nesta página. Use 2 · ATUALIZAR ACESYS.';
  return window.centralRobos.recalcular();
 }
 window.addEventListener('message',async e=>{const fr=frame();if(!fr||e.source!==fr.contentWindow)return;
  const t=e.data?.type,X=window.itemDesconsiderar;
  if(t==='item-desconsiderar-rascunho'){if(dono())X.rascunho=limparRascunho(e.data.rascunho);return}
  if(t!=='item-desconsiderar-lote'&&t!=='item-desconsiderar-recalcular')return;
  const erro=msg=>{try{fr.contentWindow.postMessage({type:'item-desconsiderar-erro',msg},'*')}catch(_){}};
  if(!dono())return erro('Somente Edvaldo pode desconsiderar itens.');
  if(ocupado)return erro('Aguarde: a gravação anterior ainda está em andamento.');
  ocupado=true;let guardado=null;
  try{
   if(t==='item-desconsiderar-lote'){
    const ops=Object.values(limparRascunho(Object.fromEntries((Array.isArray(e.data.ops)?e.data.ops:[]).map((x,i)=>[i,x]))));
    if(!ops.length)throw Error('Nenhum item marcado para salvar.');
    const nd=ops.filter(x=>x.motivo).length,nr=ops.length-nd;
    guardado=X.rascunho;X.rascunho={};
    X.aviso='SALVO E PUBLICADO: '+(nd?nd+' desconsiderado(s)':'')+(nd&&nr?' e ':'')+(nr?nr+' reconsiderado(s)':'')+'.'+(window.centralCloud?.context?.data?.resumo_diario?.capacidade?.entrada?' Carga vs Capacidade, P7, P4, pintura e janeiro já refeitos no site.':'');
    await window.centralCloud.save({action:'desconsiderar_lote',ops,obs:'Ferramentas por prensa'});
    guardado=null;
   }
   // 15/12 (Edvaldo): com a entrada do cálculo na publicação, a carga é refeita no próprio site ao recarregar; o PC não é chamado
   const noSite=!!window.centralCloud?.context?.data?.resumo_diario?.capacidade?.entrada;
   const r=noSite?(t==='item-desconsiderar-lote'?'':'A Carga vs Capacidade já é refeita no site; não precisa do computador PCP.'):await recalcular();
   if(r){window.centralRobos?.aviso?.(r);setTimeout(()=>{try{frame()?.contentWindow?.postMessage({type:'item-desconsiderar-aviso',msg:r},'*')}catch(_){}},800)}
  }catch(err){if(guardado)X.rascunho=guardado;X.aviso='';erro(err.message)}
  finally{ocupado=false}
 });
})();
