/* DESCONSIDERAR ITEM na aba FERRAMENTAS POR PRENSA (pedido do Edvaldo, 15/12/2026).
   - Cada linha da lista (ferramenta × pedido) ganha, só para o dono, o botão "Desconsiderar". Ele escolhe o motivo numa lista
     fixa (MOTIVOS) e confirma; o item desconsiderado pode ser reconsiderado (volta para a carga).
   - O clique sobe do iframe (sandbox, sem <form>) por postMessage {type:'item-desconsiderar', ferramenta, pedido, motivo}
     ('' = reconsiderar). Esta página valida e publica como ação da Central (desconsiderar_item).
   - Gravado em _gestao.itensDesconsiderados: {'FERRAMENTA|PEDIDO': {ferramenta, pedido, cliente, prensa, kg, motivo, em}}.
     kg/prensa/cliente são só referência do momento; quem tira da carga é o PC.
   - O PC traz pela sincronização e conciliacao/ppcp_web.py zera o saldo a produzir das linhas desse item (todos os itens do
     pedido com essa ferramenta) antes de montar a Carga vs Capacidade, as somas P7/P4/pintura e as listas por prensa.
     O resultado volta na publicação em resumo_diario.capacidade.desconsiderados (kg que saiu de cada prensa e da pintura).
   - Depois de gravar, a Central pede a senha e dispara o recálculo pelo botão 2 (leitura do Acesys pelo banco, ~1 min).
     Sem o atualizador (fora do computador PCP), vale na próxima atualização.
   - O quadro "Itens desconsiderados" (aba Ferramentas e topo da Carga vs Capacidade) mostra a situação de cada um. */
(()=>{
 'use strict';
 const MOTIVOS=['FERRAMENTA EM TESTE','SALDO CANCELADO','SALDO RESIDUAL','FERRAMENTA EM FABRICAÇÃO','BLOQUEIO COMERCIAL'];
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
table.pf-tb .dsc-bt{font-size:11px!important;padding:3px 7px!important;min-height:0!important;min-width:0!important;line-height:1.2!important;margin-left:4px}
tr.dsc-pend td{background:#F3F4F6!important;color:#8A94A3!important;text-decoration:line-through;text-decoration-color:#B42318}
tr.dsc-pend td.pf-obs,tr.dsc-pend td.pf-ac{text-decoration:none}
.dsc-tag{display:inline-block;margin:1px 4px 1px 0;font-size:12px;font-weight:700;padding:2px 8px;border-radius:10px;background:#FDECEA;color:#B42318;text-decoration:none}
tr.dsc-form td{background:#FFFBEF!important;border-left:4px solid #C98A00}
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
    s:a?(a.na_carteira===false?'fora':(a.motivo&&a.motivo!==v.motivo?'pend':'ok')):'pend'})}
  for(const [k,a] of aplic)if(!vistos.has(k))linhas.push({k,ferramenta:a.ferramenta,pedido:a.pedido,cliente:a.cliente||'',prensa:a.prensa||'',kg:Number(a.kg||0),pintura:Number(a.pintura_kg||0),motivo:a.motivo,em:a.em,s:'volta'});
  linhas.sort((a,b)=>(b.kg-a.kg)||(a.k<b.k?-1:1));
  const DK=new Set(Object.keys(D).map(k=>k.toUpperCase())),tot={P7:0,P4:0,pint:0};for(const x of A||[]){if(!DK.has(String(x.chave||'').toUpperCase()))continue;if(x.prensa==='P7'||x.prensa==='P4')tot[x.prensa]+=Number(x.kg||0);tot.pint+=Number(x.pintura_kg||0)}
  return {linhas,tot,pcAplica:!!A,D};
 }

 function injetar(html,snap,owner,opts){try{
  const d=dados(snap);
  if(!/<div[^>]*id="ferr-dash"/.test(html)&&!/<div[^>]*id="plan-dash"/.test(html))return html;
  const payload=JSON.stringify({linhas:d.linhas,tot:d.tot,pcAplica:d.pcAplica,chaves:Object.keys(d.D).map(k=>k.toUpperCase()),motivos:MOTIVOS,aviso:opts?.aviso||''}).replaceAll('</','<\\/');
  html=html.replace(/<div([^>]*)id="ferr-dash"/,m=>'<div class="dsc-box" id="dsc-ferr" hidden></div>'+m)
           .replace(/<div([^>]*)id="plan-dash"/,m=>'<div class="dsc-box" id="dsc-plan" hidden></div>'+m);
  return html.replace(/<\/html>\s*$/i,'')+CSS+'<script>window.__DSC='+payload+';('+iframeJs.toString()+')();<\/script></html>';
 }catch(e){console.warn('desconsiderar item não ligado',e);return html}}

 /* Roda dentro do iframe. */
 function iframeJs(){
  const S=window.__DSC,P=new Set(S.chaves),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const t=n=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1}).format((n||0)/1000)+' t';
  const kg=n=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0}).format(Math.round(n||0));
  const dt=s=>s?String(s).slice(8,10)+'/'+String(s).slice(5,7)+' '+String(s).slice(11,16):'—';
  const K=(fe,p)=>String(fe||'').trim().toUpperCase()+'|'+String(p||'').split('.')[0].trim();
  const ST={ok:['ok','FORA DA CARGA'],pend:['pend','sai da carga no recálculo'],volta:['pend','reconsiderado · volta no recálculo'],fora:['fora','não está mais na carteira']};
  const pend=S.linhas.filter(x=>x.s==='pend'||x.s==='volta').length;
  function quadro(el,curto){
   if(!el)return;const L=S.linhas;if(!L.length&&!S.aviso){el.hidden=true;return}el.hidden=false;
   const kgPend=L.filter(x=>x.s==='pend').reduce((s,x)=>s+(x.kg||0),0),pills=[];
   if(S.tot.P7>.5)pills.push(`<span class="p7">P7 −${t(S.tot.P7)}</span>`);if(S.tot.P4>.5)pills.push(`<span class="p4">P4 −${t(S.tot.P4)}</span>`);if(S.tot.pint>.5)pills.push(`<span class="pint">PINTURA −${t(S.tot.pint)}</span>`);
   if(!pills.length)pills.push('<span>nada fora da carga ainda</span>');if(kgPend>.5)pills.push(`<span style="background:#FFF4E0;border-color:#F0D58A;color:#9A5B00">aguardando recálculo −${t(kgPend)}</span>`);
   const tot=`<div class="dsc-tot">${pills.join('')}</div>`;
   const aviso=S.aviso?`<div class="dsc-msg ok">${esc(S.aviso)}</div>`:'';
   const nPend=pend?`<div class="dsc-msg err">${pend} item(ns) aguardando o recálculo da carga.${S.pcAplica?'':' O computador PCP ainda não aplicou nenhum desconsiderado nesta publicação.'} <button type="button" class="dsc-bt ir" data-recalc="1">RECALCULAR CARGA AGORA</button></div>`:'';
   if(curto){el.innerHTML=`<div class="dsc-tit"><b>ITENS DESCONSIDERADOS (${L.filter(x=>x.s!=='volta').length})</b><span>já fora desta carga (quantidade real disponível para produção)</span></div>${tot}${aviso}${nPend}<div><button type="button" class="dsc-bt ir" data-ir="1" style="display:inline-block">Ver e reconsiderar na aba Ferramentas por prensa →</button></div>`;}
   else el.innerHTML=`<div class="dsc-tit"><b>ITENS DESCONSIDERADOS (${L.filter(x=>x.s!=='volta').length})</b><span>saem da Carga vs Capacidade e das somas P7, P4 e pintura até você reconsiderar</span></div>${tot}${aviso}${nPend}<div class="dsc-msg" id="dsc-msg" aria-live="polite"></div>${L.length?`<div class="dsc-wrap"><table class="dsc-tb"><thead><tr><th>Ferramenta</th><th>Pedido</th><th>Cliente</th><th>Prensa</th><th>Kg</th><th>Pintura kg</th><th>Motivo</th><th>Em</th><th>Situação</th><th></th></tr></thead><tbody>${L.map(x=>`<tr><td><b>${esc(x.ferramenta)}</b></td><td>${esc(x.pedido)}</td><td>${esc(x.cliente)}</td><td>${esc(x.prensa||'—')}</td><td class="k">${kg(x.kg)}</td><td class="k">${x.pintura==null?'—':kg(x.pintura)}</td><td>${esc(x.motivo||'')}</td><td>${dt(x.em)}</td><td><span class="dsc-st ${ST[x.s][0]}">${ST[x.s][1]}</span></td><td>${x.s==='volta'?'':`<button type="button" class="dsc-bt volta" data-fe="${esc(x.ferramenta)}" data-ped="${esc(x.pedido)}" data-mot="">Reconsiderar</button>`}</td></tr>`).join('')}</tbody></table></div>`:''}`;
  }
  const msg=(m,ok)=>{const e=document.getElementById('dsc-msg');if(e){e.textContent=m;e.className='dsc-msg '+(ok?'ok':'err')}};
  function enviar(fe,p,motivo){document.querySelectorAll('.dsc-bt,.dsc-f button').forEach(b=>b.disabled=true);
   msg((motivo?'Desconsiderando ':'Reconsiderando ')+fe+' · pedido '+p+'… salvando e publicando.',true);
   const m=document.getElementById('pf-msg');if(m){m.textContent=(motivo?'Desconsiderando ':'Reconsiderando ')+fe+' · pedido '+p+'…';m.className='pf-msg ok'}
   parent.postMessage({type:'item-desconsiderar',ferramenta:fe,pedido:p,motivo},'*')}
  function formulario(tr,fe,p){
   const ant=tr.parentNode.querySelector('tr.dsc-form');if(ant){const era=ant.dataset.k;ant.remove();if(era===K(fe,p))return}
   const f=document.createElement('tr');f.className='dsc-form';f.dataset.k=K(fe,p);
   f.innerHTML=`<td colspan="10"><div class="dsc-f"><b>Desconsiderar ${esc(fe)} · pedido ${esc(p)}</b><label>Motivo: <select><option value="">Escolha o motivo…</option>${S.motivos.map(m=>`<option>${esc(m)}</option>`).join('')}</select></label><button type="button" class="conf" disabled>Desconsiderar</button><button type="button" class="canc">Cancelar</button><span style="color:#4A5565">Sai da Carga vs Capacidade e das somas P7/P4/pintura. Pode reconsiderar depois.</span></div></td>`;
   tr.after(f);const sel=f.querySelector('select'),ok=f.querySelector('.conf');
   sel.onchange=()=>{ok.disabled=!sel.value};f.querySelector('.canc').onclick=()=>f.remove();
   ok.onclick=()=>{if(!sel.value)return;enviar(fe,p,sel.value)};sel.focus();
  }
  function decorar(){
   document.querySelectorAll('#ferr-dash table.pf-tb tbody tr').forEach(tr=>{
    if(tr.classList.contains('dsc-form')||tr.dataset.dsc)return;
    const fe=tr.querySelector('td.pf-fe')?.textContent.trim(),p=tr.querySelector('td.pf-pn')?.textContent.trim(),ac=tr.querySelector('td.pf-ac');
    if(!fe||!ac||!p||!/^\d+$/.test(p)||fe==='(sem ferramenta)')return;
    tr.dataset.dsc='1';const k=K(fe,p),fora=P.has(k);
    if(fora){tr.classList.add('dsc-pend');const o=tr.querySelector('td.pf-obs');if(o)o.insertAdjacentHTML('afterbegin','<span class="dsc-tag">DESCONSIDERADO · sai no recálculo</span>')}
    const b=document.createElement('button');b.type='button';b.className='dsc-bt'+(fora?' volta':'');b.textContent=fora?'Reconsiderar':'Desconsiderar';
    b.onclick=e=>{e.stopPropagation();if(fora)enviar(fe,p,'');else formulario(tr,fe,p)};ac.append(b);
   })}
  function ligar(){
   quadro(document.getElementById('dsc-ferr'),false);quadro(document.getElementById('dsc-plan'),true);
   document.addEventListener('click',e=>{const b=e.target.closest('.dsc-box .dsc-bt');if(!b||b.disabled)return;
    if(b.dataset.ir){const t=document.getElementById('tab-ferramentas');if(t)t.click();try{window.scrollTo(0,0)}catch(_){}return}
    if(b.dataset.recalc){b.disabled=true;parent.postMessage({type:'item-desconsiderar-recalcular'},'*');return}
    enviar(b.dataset.fe,b.dataset.ped,b.dataset.mot||'')});
   const alvo=document.getElementById('ferr-dash');if(alvo){let fila=0;new MutationObserver(()=>{if(!fila)fila=setTimeout(()=>{fila=0;decorar()},30)}).observe(alvo,{childList:true,subtree:true});decorar()}
   window.addEventListener('message',e=>{if(e.source!==parent)return;
    if(e.data?.type==='prensa-dono')document.documentElement.classList.toggle('pf-dono',!!e.data.dono);
    if(e.data?.type==='item-desconsiderar-aviso'){for(const id of ['dsc-ferr','dsc-plan']){const bx=document.getElementById(id);if(!bx)continue;bx.hidden=false;let m=bx.querySelector('.dsc-rec');if(!m){m=document.createElement('div');m.className='dsc-msg ok dsc-rec';bx.prepend(m)}m.textContent=e.data.msg||''}}
    if(e.data?.type==='item-desconsiderar-erro'){msg(e.data.msg||'Não foi possível salvar.',false);const m=document.getElementById('pf-msg');if(m){m.textContent=e.data.msg||'Não foi possível salvar.';m.className='pf-msg err'}document.querySelectorAll('.dsc-bt,.dsc-f button').forEach(b=>b.disabled=false)}});
   try{parent.postMessage({type:'prensa-dono?'},'*')}catch(_){}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ligar);else ligar();
 }

 window.itemDesconsiderar={aplicar,injetar,MOTIVOS,chave};

 /* Página principal: recebe o pedido do iframe, grava e publica, depois dispara o recálculo. */
 const frame=()=>document.getElementById('panel');
 const dono=()=>!!window.centralCloud?.context?.owner;
 let ocupado=false;
 async function recalcular(){
  if(!window.centralRobos?.recalcular)return 'Recálculo automático indisponível nesta página. Use 2 · ATUALIZAR ACESYS.';
  return window.centralRobos.recalcular();
 }
 window.addEventListener('message',async e=>{const fr=frame();if(!fr||e.source!==fr.contentWindow)return;
  const t=e.data?.type;if(t!=='item-desconsiderar'&&t!=='item-desconsiderar-recalcular')return;
  const erro=msg=>{try{fr.contentWindow.postMessage({type:'item-desconsiderar-erro',msg},'*')}catch(_){}};
  if(!dono())return erro('Somente Edvaldo pode desconsiderar itens.');
  if(ocupado)return erro('Aguarde: a gravação anterior ainda está em andamento.');
  ocupado=true;
  try{
   if(t==='item-desconsiderar'){
    const motivo=String(e.data.motivo||'');
    window.itemDesconsiderar.aviso=(motivo?'DESCONSIDERADO':'RECONSIDERADO')+': '+nome(e.data.ferramenta)+' · pedido '+ped(e.data.pedido)+'. Gravado e publicado.';
    await window.centralCloud.save({action:'desconsiderar_item',ferramenta:nome(e.data.ferramenta).slice(0,40),pedido:ped(e.data.pedido).slice(0,12),motivo,obs:'Ferramentas por prensa'});
   }
   const r=await recalcular();
   if(r){window.centralRobos?.aviso?.(r);setTimeout(()=>{try{frame()?.contentWindow?.postMessage({type:'item-desconsiderar-aviso',msg:r},'*')}catch(_){}},800)}
  }catch(err){window.itemDesconsiderar.aviso='';erro(err.message)}
  finally{ocupado=false}
 });
})();
