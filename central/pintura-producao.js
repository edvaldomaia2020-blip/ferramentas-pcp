/* PRODUÇÃO DA PINTURA na REUNIÃO DIÁRIA (pedido do Edvaldo, 04/12/2026).
   Card do último dia útil e do mês para todos; lançamento manual por dia (recolhível, só o OWNER), gravado na publicação da Central em _gestao.pinturaProducao.dias:
     {'AAAA-MM-DD': {kg, fonte:'manual'|'robo', em:'ISO'}}
   O PC preserva todo o _gestao ao importar a coleta e traz ajustes online pela sincronização,
   igual aos ajustes da Prévia. Quando existir fonte confiável, o robô grava no mesmo lugar com
   fonte:'robo' (e não sobrescreve dia com fonte:'manual'). O quadro é injetado na cópia exibida
   da Reunião (iframe); o lançamento sobe por postMessage para a página principal, que valida e publica. */
(()=>{
 'use strict';
 const INICIO='2026-12-01',MAX_KG=60000;
 const hoje=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
 const okDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const kgf=x=>Math.round(Number(x)||0).toLocaleString('pt-BR');
 const MESES=['JANEIRO','FEVEREIRO','MARÇO','ABRIL','MAIO','JUNHO','JULHO','AGOSTO','SETEMBRO','OUTUBRO','NOVEMBRO','DEZEMBRO'];
 const SEM=['dom','seg','ter','qua','qui','sex','sáb'];
 const br=d=>d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4);
 function dias(snap){const o=snap?._gestao?.pinturaProducao?.dias;return o&&typeof o==='object'?o:{}}
 function capDia(snap){const r=snap?.resumo_diario?.reuniao||{},c=Number(r.pintura_kgh||450)*Number(r.turnos_dia||2)*Number(r.horas_turno||10);return Number.isFinite(c)&&c>0?c:9000}

 /* Validação e gravação (chamada por centralViews.action). */
 function aplicar(next,body){
  const d=String(body.data||''),kg=Number(body.kg);
  if(!okDate(d))throw Error('Data inválida.');
  if(d<INICIO)throw Error('Lançamentos da pintura começam em 01/12/2026.');
  if(d>hoje())throw Error('Não é possível lançar produção de dia futuro.');
  if(body.kg===null||body.kg===undefined||String(body.kg).trim()===''||!Number.isFinite(kg)||kg<0||kg>MAX_KG)throw Error('Informe os kg produzidos (0 a '+kgf(MAX_KG)+').');
  next._gestao.pinturaProducao??={};next._gestao.pinturaProducao.dias??={};
  const map=next._gestao.pinturaProducao.dias,antes=map[d]?Number(map[d].kg):null,novo=Math.round(kg*10)/10;
  map[d]={kg:novo,fonte:'manual',em:new Date().toISOString()};
  return 'Produção da pintura · '+br(d)+' · '+(antes===null?'lançado '+kgf(novo)+' kg':kgf(antes)+' → '+kgf(novo)+' kg');
 }

 /* Dia de referência do card: último dia útil antes de hoje (seg–sex, sem feriado da reunião);
    se houver lançamento mais recente (sábado ou o próprio dia), mostra esse. */
 function diaRef(snap,todos,h){
  const fer=new Set((snap?.resumo_diario?.reuniao?.feriados||[]).map(x=>String(x).slice(0,10)));
  const d=new Date(h+'T12:00:00Z');do{d.setUTCDate(d.getUTCDate()-1)}while([0,6].includes(d.getUTCDay())||fer.has(d.toISOString().slice(0,10)));
  const util=d.toISOString().slice(0,10),lanc=todos.filter(x=>x<=h).pop();
  return lanc&&lanc>=util?lanc:util;
 }

 /* Quadro mostrado dentro da Reunião Diária: cards para todos; lançamento recolhível só para o Edvaldo. */
 function bloco(snap,owner){
  const map=dias(snap),todos=Object.keys(map).filter(okDate).sort(),cap=capDia(snap),h=hoje();
  const mes=h.slice(0,7),nomeMes=m=>MESES[Number(m.slice(5,7))-1]+'/'+m.slice(0,4);
  const doMes=todos.filter(d=>d.startsWith(mes)),tot=doMes.reduce((s,d)=>s+Number(map[d].kg||0),0),dl=doMes.filter(d=>Number(map[d].kg)>0).length,med=dl?tot/dl:0;
  const ref=diaRef(snap,todos,h),er=map[ref],w=d=>SEM[new Date(d+'T12:00:00Z').getUTCDay()];
  let out='<section class="ppint" id="ppint"><div class="ppint-head"><h3>PRODUÇÃO DA PINTURA</h3><span class="ppint-mesnome">'+nomeMes(mes)+'</span></div>'
   +'<div class="ppint-cards">'
   +'<div class="ppint-card"><span>ÚLTIMO DIA ÚTIL · '+br(ref).slice(0,5)+' ('+w(ref)+')</span>'+(er?'<b>'+kgf(er.kg)+' kg</b><small>'+(cap?Math.round(100*Number(er.kg||0)/cap)+'% da capacidade de '+kgf(cap)+' kg/dia':'')+'</small>':'<b class="ppint-sem">não lançado</b><small>aguardando o lançamento do PCP</small>')+'</div>'
   +'<div class="ppint-card ppint-total"><span>TOTAL DO MÊS</span><b>'+kgf(tot)+' kg</b><small>'+(dl?dl+' dia'+(dl>1?'s':'')+' · média '+kgf(med)+' kg/dia':'nenhum dia lançado')+'</small></div>'
   +'</div>';
  if(owner){
   let acc=0;const rows=doMes.map(d=>{const e=map[d];acc+=Number(e.kg||0);
    return '<tr><td>'+br(d)+' <span class="ppint-w">'+w(d)+'</span></td><td class="n">'+kgf(e.kg)+'</td><td class="n">'+kgf(acc)+'</td><td>'+(e.fonte==='robo'?'Automático':'Manual')+'</td><td><button type="button" class="ppint-lnk" data-d="'+d+'" data-kg="'+esc(e.kg)+'">corrigir</button></td></tr>'}).reverse().join('');
   const ult=todos.length?todos[todos.length-1]:null;
   out+='<details class="ppint-lanc"><summary>LANÇAR PRODUÇÃO DA PINTURA <span>só você vê este quadro</span></summary>'
    +'<form class="ppint-form" id="ppint-form"><label>Dia<input type="date" name="data" value="'+h+'" min="'+INICIO+'" max="'+h+'" required></label>'
    +'<label>Kg pintados no dia<input type="number" name="kg" min="0" max="'+MAX_KG+'" step="0.1" inputmode="decimal" required placeholder="ex.: 8500"></label>'
    +'<button type="submit">LANÇAR</button><span id="ppint-aviso" role="status">'+(ult?'Último lançamento: '+br(ult)+'.':'Primeiro lançamento.')+' Lançar de novo o mesmo dia substitui o valor.</span></form>'
    +(doMes.length?'<div class="ppint-tab"><table><thead><tr><th>Dia</th><th class="n">Produzido kg</th><th class="n">Acumulado no mês</th><th>Origem</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>':'')
    +'</details>';
  }
  return out+'</section>';
 }

 const CSS='<style>.ppint{background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:14px 16px;margin:12px 0;color:#1f2937;font-family:inherit}'
  +'.ppint-head{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;margin-bottom:10px}.ppint-head h3{margin:0;font-size:16px;letter-spacing:.5px}'
  +'.ppint-head select{padding:5px 8px;border:1px solid #94a3b8;border-radius:5px;font:inherit}.ppint-mesnome{font-weight:600;color:#475569}.ppint-fonte{font-size:12px;color:#64748b;margin-left:auto}'
  +'.ppint-cards{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:10px}.ppint-card{flex:1 1 220px;border:1px solid #e2e8f0;border-radius:6px;padding:10px 12px;background:#f8fafc}'
  +'.ppint-card span{display:block;font-size:11px;font-weight:700;color:#64748b;letter-spacing:.4px}.ppint-card b{display:block;font-size:28px;margin-top:2px}.ppint-card b.ppint-sem{font-size:20px;color:#92400e}.ppint-card small{color:#64748b;font-size:12px}'
  +'.ppint-total{background:#1f2937;border-color:#1f2937;color:#fff}.ppint-total span,.ppint-total small{color:#cbd5e1}'
  +'.ppint-tab{overflow:auto;max-height:320px;border:1px solid #e2e8f0;border-radius:6px}.ppint table{width:100%;border-collapse:collapse;font-size:13px}.ppint th,.ppint td{padding:7px 10px;border-bottom:1px solid #eef2f7;text-align:left;white-space:nowrap}'
  +'.ppint th{background:#f1f5f9;position:sticky;top:0}.ppint .n{text-align:right}.ppint-w{color:#94a3b8;font-size:12px}.ppint-vazio{color:#64748b;margin:6px 0}'
  +'.ppint-lanc{margin-top:12px;border:1px dashed #cbd5e1;border-radius:6px;padding:8px 12px}.ppint-lanc summary{cursor:pointer;font-weight:700;font-size:13px;color:#334155}.ppint-lanc summary span{font-weight:400;color:#64748b;margin-left:8px;font-size:12px}'
  +'.ppint-form{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:end;margin:10px 0}.ppint-lanc .ppint-tab{margin-bottom:6px}.ppint-form label{font-size:12px;font-weight:700;color:#475569;display:flex;flex-direction:column;gap:4px}'
  +'.ppint-form input{padding:8px 10px;border:1px solid #94a3b8;border-radius:5px;font:inherit;min-width:150px}.ppint-form button{padding:9px 18px;border:0;border-radius:5px;background:#0F766E;color:#fff;font-weight:700;cursor:pointer}'
  +'.ppint-form button:disabled{opacity:.6;cursor:wait}#ppint-aviso{font-size:12px;color:#475569;flex:1 1 220px}#ppint-aviso.erro{color:#b91c1c;font-weight:700}'
  +'#ppint .ppint-lnk{border:0;background:none;box-shadow:none;color:#0F766E;text-decoration:underline;cursor:pointer;padding:0;font:inherit;min-height:0}'
  +'#ppint th{color:#334155;font-weight:700;text-transform:none}#ppint td{color:#1f2937;background:transparent}#ppint tr{background:transparent}</style>';
 const JS='<script>(()=>{const s=document.getElementById("ppint");if(!s)return;const sel=document.getElementById("ppint-mes");'
  +'if(sel)sel.onchange=()=>s.querySelectorAll(".ppint-mes").forEach(x=>x.hidden=x.dataset.mes!==sel.value);'
  +'const f=document.getElementById("ppint-form"),av=document.getElementById("ppint-aviso");if(!f)return;'
  +'s.querySelectorAll(".ppint-lnk").forEach(b=>b.onclick=()=>{f.elements.data.value=b.dataset.d;f.elements.kg.value=b.dataset.kg;f.elements.kg.focus()});'
  +'f.onsubmit=e=>{e.preventDefault();const kg=String(f.elements.kg.value).replace(",",".");av.className="";av.textContent="Salvando e publicando…";f.querySelector("button").disabled=true;'
  +'parent.postMessage({type:"pintura-producao",data:f.elements.data.value,kg:kg},"*")};'
  +'window.addEventListener("message",e=>{if(e.source!==parent||e.data?.type!=="pintura-producao-erro")return;av.className="erro";av.textContent=e.data.msg;f.querySelector("button").disabled=false});})();<\/script>';

 /* Coloca o quadro no topo da Reunião Diária da cópia exibida (a publicação gravada não muda). */
 function injetar(html,snap,owner){try{
  const q=CSS+bloco(snap,owner)+JS;
  if(/<div[^>]*id="resumo-dash"/.test(html))return html.replace(/<div[^>]*id="resumo-dash"/,m=>q+m);
  if(/<section[^>]*id="pg-resumo"[^>]*>/.test(html))return html.replace(/(<section[^>]*id="pg-resumo"[^>]*>)/,m=>m+q);
  return html;
 }catch(e){console.warn('quadro da pintura não ligado',e);return html}}

 window.pinturaProducao={aplicar,bloco,injetar};
})();
