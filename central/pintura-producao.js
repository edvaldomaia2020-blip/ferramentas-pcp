/* PRODUÇÃO DA PINTURA na REUNIÃO DIÁRIA (pedidos do Edvaldo, 04/12/2026).
   - Todos veem dois cards: último dia útil e total do mês.
   - Só o OWNER vê, num quadro recolhível, a "planilhinha" do mês: uma linha por dia programado
     (dias com capacidade de pintura na CARGA VS CAPACIDADE publicada) com turno Dia e turno Noite;
     ele preenche e clica SALVAR uma vez.
   Gravado na publicação da Central em _gestao.pinturaProducao.dias:
     {'AAAA-MM-DD': {kg (= dia + noite), dia, noite, fonte:'manual'|'robo', em:'ISO'}}
   (registro antigo só com kg continua valendo como total do dia).
   O PC preserva todo o _gestao ao importar a coleta e traz ajustes online pela sincronização,
   igual aos ajustes da Prévia. Quando existir fonte confiável, o robô grava no mesmo lugar com
   fonte:'robo' (sem sobrescrever dia com fonte:'manual').
   O quadro é injetado na cópia exibida da Reunião (iframe sandbox SEM allow-forms: nada de <form>,
   só botões); o SALVAR sobe por postMessage para a página principal, que valida e publica. */
(()=>{
 'use strict';
 const INICIO='2026-12-01',MAX_KG=60000,MAX_LINHAS=62;
 const PARADA=[['2026-12-17','2027-01-03']]; // recesso da pintura (mesmo de pintura-fila.js)
 const hoje=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
 const okDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const kgf=x=>Math.round(Number(x)||0).toLocaleString('pt-BR');
 const MESES=['JANEIRO','FEVEREIRO','MARÇO','ABRIL','MAIO','JUNHO','JULHO','AGOSTO','SETEMBRO','OUTUBRO','NOVEMBRO','DEZEMBRO'];
 const SEM=['dom','seg','ter','qua','qui','sex','sáb'];
 const br=d=>d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4);
 const wd=d=>new Date(d+'T12:00:00Z').getUTCDay();
 function dias(snap){const o=snap?._gestao?.pinturaProducao?.dias;return o&&typeof o==='object'?o:{}}
 function capPadrao(snap){const r=snap?.resumo_diario?.reuniao||{},c=Number(r.pintura_kgh||450)*Number(r.turnos_dia||2)*Number(r.horas_turno||10);return Number.isFinite(c)&&c>0?c:9000}
 function capDe(snap,d){const t=snap?.resumo_diario?.capacidade?.cap_data?.Pintura;if(t&&typeof t==='object'&&d in t)return Math.max(0,Number(t[d])||0);
  const fer=new Set((snap?.resumo_diario?.reuniao?.feriados||[]).map(x=>String(x).slice(0,10)));
  return wd(d)===0||fer.has(d)||PARADA.some(([a,b])=>d>=a&&d<=b)?0:capPadrao(snap)}

 /* Validação e gravação (chamada por centralViews.action).
    body.linhas: [{data, dia, noite}] — dia/noite número ≥ 0 ou null; os dois null retira o dia. */
 function aplicar(next,body){
  const linhas=Array.isArray(body.linhas)?body.linhas:[];
  if(!linhas.length)throw Error('Nenhuma linha alterada para salvar.');
  if(linhas.length>MAX_LINHAS)throw Error('Linhas demais numa gravação.');
  next._gestao.pinturaProducao??={};next._gestao.pinturaProducao.dias??={};
  const map=next._gestao.pinturaProducao.dias,h=hoje(),vistos=new Set(),em=new Date().toISOString(),res=[];
  const val=(x,nome,d)=>{if(x===null||x===undefined||x==='')return null;const n=Number(x);if(!Number.isFinite(n)||n<0||n>MAX_KG)throw Error('Kg do turno '+nome+' de '+br(d)+' inválido (0 a '+kgf(MAX_KG)+').');return Math.round(n*10)/10};
  for(const l of linhas){
   const d=String(l?.data||'');
   if(!okDate(d))throw Error('Data inválida.');
   if(vistos.has(d))throw Error('Dia '+br(d)+' repetido.');vistos.add(d);
   if(d<INICIO)throw Error('Lançamentos da pintura começam em 01/12/2026.');
   if(d>h)throw Error('Não é possível lançar produção de dia futuro ('+br(d)+').');
   const dia=val(l.dia,'Dia',d),noite=val(l.noite,'Noite',d);
   if(dia===null&&noite===null){if(map[d]){res.push(br(d).slice(0,5)+' retirado');delete map[d]}continue}
   const kg=Math.round(((dia||0)+(noite||0))*10)/10;
   map[d]={kg,dia:dia||0,noite:noite||0,fonte:'manual',em};
   res.push(br(d).slice(0,5)+' D '+kgf(dia||0)+' + N '+kgf(noite||0)+' = '+kgf(kg));
  }
  if(!res.length)throw Error('Nenhuma linha alterada para salvar.');
  return 'Produção da pintura · '+res.join(' · ');
 }

 /* Dia de referência do card: último dia útil antes de hoje (seg–sex, sem feriado da reunião);
    se houver lançamento mais recente antes de hoje (ex.: sábado), mostra esse; hoje nunca (turno em andamento). */
 function diaRef(snap,todos,h){
  const fer=new Set((snap?.resumo_diario?.reuniao?.feriados||[]).map(x=>String(x).slice(0,10)));
  const d=new Date(h+'T12:00:00Z');do{d.setUTCDate(d.getUTCDate()-1)}while([0,6].includes(d.getUTCDay())||fer.has(d.toISOString().slice(0,10)));
  const util=d.toISOString().slice(0,10),lanc=todos.filter(x=>x<h).pop();
  return lanc&&lanc>=util?lanc:util;
 }

 /* Linhas da planilhinha de um mês: dias programados (capacidade > 0) + dias já lançados. */
 function diasDoMes(snap,mes,map){
  const out=[],d=new Date(mes+'-01T12:00:00Z');
  while(d.toISOString().slice(0,7)===mes){const s=d.toISOString().slice(0,10);if(s>=INICIO&&(capDe(snap,s)>0||map[s]))out.push(s);d.setUTCDate(d.getUTCDate()+1)}
  return out;
 }
 const vIn=x=>x===undefined||x===null?'':String(x).replace('.',',');

 function bloco(snap,owner,opts={}){
  const map=dias(snap),todos=Object.keys(map).filter(okDate).sort(),h=hoje();
  const mes=h.slice(0,7),nomeMes=m=>MESES[Number(m.slice(5,7))-1]+'/'+m.slice(0,4);
  const doMes=todos.filter(d=>d.startsWith(mes)&&d<h);
  const ref=diaRef(snap,todos,h),er=map[ref];
  // mesmo formato dos resultados das prensas (01 último dia / 02 acumulado do mês), nas cores da PINTURA (branco, borda cinza)
  const turnoDe=(e,t)=>e?(e.dia===undefined?(t==='dia'?Number(e.kg)||0:null):Number(e[t])||0):null;
  const card=(nome,prod,cap,tot)=>'<article class="productioncard ppint-pc'+(tot?' ppint-tt':'')+'"><div class="prname">'+nome+'</div><div class="pweights">'
   +'<div><div class="plabel">Produzido</div><div class="pvalue">'+(prod===null?'—':kgf(prod)+' <small>kg</small>')+'</div></div>'
   +'<div><div class="plabel">Capacidade</div><div class="pvalue">'+(cap?kgf(cap)+' <small>kg</small>':'—')+'</div></div></div>'
   +'<div class="yield"><span class="yieldlabel">% da capacidade</span><strong>'+(prod!==null&&cap?Math.round(100*prod/cap)+'%':'—')+'</strong></div></article>';
  const capR=capDe(snap,ref)||capPadrao(snap);
  const dD=turnoDe(er,'dia'),dN=turnoDe(er,'noite');
  let mD=0,mN=0,mT=0,mC=0,semTurno=false;for(const d of doMes){const e=map[d],c=capDe(snap,d)||capPadrao(snap);mT+=Number(e.kg)||0;mC+=c;if(e.dia===undefined)semTurno=true;else{mD+=Number(e.dia)||0;mN+=Number(e.noite)||0}}
  const ini=doMes[0]||mes+'-01',fim=doMes[doMes.length-1]||ref;
  let out='<div class="exec ppint-exec" id="ppint">'
   +'<div class="productionoverview ppint-ov">'
   +'<div><div class="sectionlabel">PINTURA · Resultado do último dia útil · '+br(ref)+(er?'':' · não lançado')+'</div><div class="prodgrid">'
   +card('TURNO DIA',dD,capR/2)+card('TURNO NOITE',er&&er.dia===undefined?null:dN,capR/2)+card('PINTURA · DIA + NOITE',er?Number(er.kg)||0:null,capR,true)+'</div></div>'
   +'<div><div class="sectionlabel">PINTURA · Acumulado do mês · '+(doMes.length?br(ini)+' a '+br(fim)+' · '+doMes.length+' dia'+(doMes.length>1?'s':'')+' lançado'+(doMes.length>1?'s':''):'nenhum dia lançado')+'</div><div class="prodgrid">'
   +card('TURNO DIA',doMes.length&&!semTurno?mD:null,mC/2)+card('TURNO NOITE',doMes.length&&!semTurno?mN:null,mC/2)+card('PINTURA · DIA + NOITE',doMes.length?mT:null,mC,true)+'</div></div>'
   +'</div>';
  if(owner){
   // mês atual e, até o dia 10 (ou se já tiver lançamento), o anterior para completar o fechamento
   const meses=[mes];const ant=new Date(mes+'-01T12:00:00Z');ant.setUTCMonth(ant.getUTCMonth()-1);const ma=ant.toISOString().slice(0,7);
   if(ma+'-31'>=INICIO&&(Number(h.slice(8,10))<=10||todos.some(d=>d.startsWith(ma))))meses.push(ma);
   out+='<details class="ppint-lanc"'+(opts.aberto?' open':'')+'><summary>LANÇAR PRODUÇÃO DA PINTURA <span>só você vê este quadro · preencha os turnos e clique SALVAR</span></summary>';
   for(const m of meses){
    const lst=diasDoMes(snap,m,map);let acc=0,capT=0;
    const rows=lst.map(d=>{const e=map[d],cap=capDe(snap,d),fut=d>h;capT+=cap;acc+=Number(e?.kg||0);
     const dv=e?(e.dia!==undefined?e.dia:e.kg):undefined,nv=e?(e.noite!==undefined?e.noite:0):undefined;
     return '<tr data-d="'+d+'" class="'+(d===h?'ppint-hoje':'')+(fut?' ppint-fut':'')+'"><td>'+br(d).slice(0,5)+' <span class="ppint-w">'+SEM[wd(d)]+'</span></td>'
      +'<td class="n ppint-cap">'+(cap?kgf(cap):'—')+'</td>'
      +'<td class="n"><input class="ppint-in" data-t="dia" inputmode="decimal" value="'+esc(vIn(dv))+'" data-orig="'+esc(vIn(dv))+'"'+(fut?' disabled':'')+' aria-label="Turno Dia '+br(d)+'"></td>'
      +'<td class="n"><input class="ppint-in" data-t="noite" inputmode="decimal" value="'+esc(vIn(nv))+'" data-orig="'+esc(vIn(nv))+'"'+(fut?' disabled':'')+' aria-label="Turno Noite '+br(d)+'"></td>'
      +'<td class="n ppint-tot">'+(e?kgf(e.kg):'')+'</td><td class="n ppint-pc">'+(e&&cap?Math.round(100*e.kg/cap)+'%':'')+'</td><td class="n">'+(e?kgf(acc):'')+'</td>'
      +'<td class="ppint-or">'+(e?(e.fonte==='robo'?'Automático':'Manual'):'')+'</td></tr>'}).join('');
    out+='<div class="ppint-gmes"><b>'+nomeMes(m)+'</b></div><div class="ppint-tab"><table><thead><tr><th>Dia</th><th class="n">Capacidade kg</th><th class="n">Turno Dia kg</th><th class="n">Turno Noite kg</th><th class="n">Total kg</th><th class="n">% cap.</th><th class="n">Acumulado</th><th>Origem</th></tr></thead><tbody>'+rows+'</tbody>'
     +'<tfoot><tr><td>Mês</td><td class="n">'+kgf(capT)+'</td><td></td><td></td><td class="n">'+kgf(lst.reduce((s,d)=>s+Number(map[d]?.kg||0),0))+'</td><td></td><td></td><td></td></tr></tfoot></table></div>';
   }
   out+='<div class="ppint-bar"><button type="button" id="ppint-salvar">SALVAR</button><span id="ppint-aviso" role="status"'+(opts.aviso?' class="ok"':'')+'>'+esc(opts.aviso||'Dias futuros ficam bloqueados. Apagar os dois turnos de um dia retira o lançamento.')+'</span></div></details>';
  }
  return out+'</div>';
 }

 const CSS='<style>'
  +'#daily .productioncard.ppint-pc{background:#fff;border:1px solid #9AA5B1;color:#1B2430}#daily .productioncard.ppint-pc .prname{background:#fff;color:#1B2430;border-bottom:1px solid #9AA5B1}'
  +'#daily .productioncard.ppint-pc.ppint-tt{border-width:2px;border-color:#6B7684}#daily .productioncard.ppint-pc.ppint-tt .prname{background:#E5E8EC;color:#1B2430}'
  +'#daily .productioncard.ppint-pc .pvalue{color:#1B2430}#daily .productioncard.ppint-pc .plabel,#daily .productioncard.ppint-pc .yieldlabel{color:#595959}'
  +'.ppint-exec{margin:8px 0}.ppint-exec .ppint-lanc{background:#fff}'
  +'.ppint{background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:14px 16px;margin:12px 0;color:#1f2937;font-family:inherit}'
  +'.ppint-head{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;margin-bottom:10px}.ppint-head h3{margin:0;font-size:16px;letter-spacing:.5px}.ppint-mesnome{font-weight:600;color:#475569}'
  +'.ppint-cards{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:10px}.ppint-card{flex:1 1 220px;border:1px solid #e2e8f0;border-radius:6px;padding:10px 12px;background:#f8fafc}'
  +'.ppint-card span{display:block;font-size:11px;font-weight:700;color:#64748b;letter-spacing:.4px}.ppint-card b{display:block;font-size:28px;margin-top:2px}.ppint-card b.ppint-sem{font-size:20px;color:#92400e}.ppint-card small{color:#64748b;font-size:12px}'
  +'.ppint-total{background:#1f2937;border-color:#1f2937;color:#fff}.ppint-total span,.ppint-total small{color:#cbd5e1}'
  +'.ppint-lanc{margin-top:12px;border:1px dashed #cbd5e1;border-radius:6px;padding:8px 12px}.ppint-lanc summary{cursor:pointer;font-weight:700;font-size:13px;color:#334155}.ppint-lanc summary span{font-weight:400;color:#64748b;margin-left:8px;font-size:12px}'
  +'.ppint-gmes{margin:12px 0 6px;font-size:13px;color:#334155}.ppint-tab{overflow:auto;border:1px solid #e2e8f0;border-radius:6px}'
  +'#ppint table{width:100%;border-collapse:collapse;font-size:13px}#ppint th,#ppint td{padding:4px 10px;border-bottom:1px solid #eef2f7;text-align:left;white-space:nowrap;color:#1f2937;background:transparent}'
  +'#ppint th{background:#f1f5f9;position:sticky;top:0;color:#334155;font-weight:700;text-transform:none;padding:7px 10px;z-index:1}#ppint tfoot td{font-weight:700;background:#f8fafc;border-top:2px solid #e2e8f0}'
  +'#ppint .n{text-align:right}.ppint-w{color:#94a3b8;font-size:12px}#ppint .ppint-cap,#ppint .ppint-or{color:#64748b}.ppint-tot{font-weight:700}.ppint-or{font-size:12px}'
  +'#ppint tr.ppint-hoje td{background:#f0fdfa}#ppint tr.ppint-fut td{color:#94a3b8}'
  +'#ppint .ppint-in{width:96px;padding:5px 7px;border:1px solid #cbd5e1;border-radius:4px;font:inherit;text-align:right;background:#fff;color:#1f2937;margin:0;display:inline-block}'
  +'#ppint .ppint-in:focus{outline:2px solid #0F766E;border-color:#0F766E}#ppint .ppint-in:disabled{background:#f1f5f9;border-color:#e2e8f0}#ppint .ppint-in.mud{background:#fef9c3;border-color:#ca8a04}#ppint .ppint-in.err{background:#fee2e2;border-color:#b91c1c}'
  +'.ppint-bar{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center;margin:10px 0 4px}#ppint #ppint-salvar{padding:9px 22px;border:0;border-radius:5px;background:#0F766E;color:#fff;font-weight:700;cursor:pointer}'
  +'#ppint #ppint-salvar:disabled{opacity:.6;cursor:wait}#ppint-aviso{font-size:12px;color:#475569;flex:1 1 220px}#ppint-aviso.erro{color:#b91c1c;font-weight:700}#ppint-aviso.ok{color:#047857;font-weight:700}</style>';
 // número digitado: aceita 4300 · 4.300 · 4300,5 · 4.300,5
 // leva o quadro para logo abaixo dos resultados das prensas quando a Reunião termina de desenhar
 const MOVE='<script>(()=>{const ini=()=>{const q=document.getElementById("ppint"),dash=document.getElementById("resumo-dash");if(!q||!dash)return;'
  +'const go=()=>{const ov=[...dash.querySelectorAll(".productionoverview")].find(x=>!x.closest("#ppint"));if(ov&&ov.nextElementSibling!==q)ov.after(q)};'
  +'go();new MutationObserver(go).observe(dash,{childList:true,subtree:true})};if(document.readyState==="loading")addEventListener("DOMContentLoaded",ini);else ini()})();<\/script>'; // segue vigiando: se a Reunião redesenhar, o quadro volta para o lugar
 const JS='<script>(()=>{const s=document.getElementById("ppint"),bt=document.getElementById("ppint-salvar"),av=document.getElementById("ppint-aviso");if(!s||!bt)return;'
  +'const num=v=>{v=String(v).trim().replace(/\\s/g,"");if(v==="")return null;if(v.includes(","))v=v.replace(/\\./g,"").replace(",",".");else if(/^\\d{1,3}(\\.\\d{3})+$/.test(v))v=v.replace(/\\./g,"");const n=Number(v);return Number.isFinite(n)&&n>=0?n:NaN};'
  +'const fmt=n=>Math.round(n).toLocaleString("pt-BR");'
  +'const mudou=()=>[...s.querySelectorAll("tr[data-d]")].filter(tr=>[...tr.querySelectorAll(".ppint-in")].some(i=>i.value.trim()!==i.dataset.orig));'
  +'const marca=i=>{const v=num(i.value);i.classList.toggle("err",Number.isNaN(v));i.classList.toggle("mud",!Number.isNaN(v)&&i.value.trim()!==i.dataset.orig);'
  +'const tr=i.closest("tr"),a=num(tr.querySelector("[data-t=dia]").value),b=num(tr.querySelector("[data-t=noite]").value);if(!Number.isNaN(a)&&!Number.isNaN(b))tr.querySelector(".ppint-tot").textContent=a===null&&b===null?"":fmt((a||0)+(b||0));'
  +'const n=mudou().length;av.className="";av.textContent=n?n+" dia(s) alterado(s), ainda não salvo(s). Clique SALVAR.":"Nada alterado."};'
  +'s.querySelectorAll(".ppint-in").forEach(i=>{i.oninput=()=>marca(i);i.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();const all=[...s.querySelectorAll(".ppint-in:not(:disabled)")],k=all.indexOf(i);(all[k+2]||all[k+1]||bt).focus()}}});'
  +'bt.onclick=()=>{const linhas=[];let ruim=null;for(const tr of mudou()){const a=num(tr.querySelector("[data-t=dia]").value),b=num(tr.querySelector("[data-t=noite]").value);if(Number.isNaN(a)||Number.isNaN(b)){ruim=tr.dataset.d;break}linhas.push({data:tr.dataset.d,dia:a,noite:b})}'
  +'if(ruim){av.className="erro";av.textContent="Valor inválido no dia "+ruim.split("-").reverse().join("/")+".";return}'
  +'if(!linhas.length){av.className="erro";av.textContent="Nada alterado para salvar.";return}'
  +'av.className="";av.textContent="Salvando e publicando "+linhas.length+" dia(s)…";bt.disabled=true;parent.postMessage({type:"pintura-producao",linhas:linhas},"*")};'
  +'window.addEventListener("message",e=>{if(e.source!==parent||e.data?.type!=="pintura-producao-erro")return;av.className="erro";av.textContent=e.data.msg;bt.disabled=false});'
  +'})();<\/script>';

 /* Coloca o quadro no topo da Reunião Diária da cópia exibida (a publicação gravada não muda).
    opts.aberto/opts.aviso: depois de um SALVAR, a página principal recarrega com o quadro aberto e o aviso. */
 function injetar(html,snap,owner,opts){try{
  const q=CSS+bloco(snap,owner,opts||{})+JS+MOVE;
  if(/<div[^>]*id="resumo-dash"/.test(html))return html.replace(/<div[^>]*id="resumo-dash"/,m=>q+m);
  if(/<section[^>]*id="pg-resumo"[^>]*>/.test(html))return html.replace(/(<section[^>]*id="pg-resumo"[^>]*>)/,m=>m+q);
  return html;
 }catch(e){console.warn('quadro da pintura não ligado',e);return html}}

 window.pinturaProducao={aplicar,bloco,injetar};
})();
