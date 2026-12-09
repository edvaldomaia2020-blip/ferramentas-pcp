/* EXECUTADO × PROGRAMADO na própria linha da MONTAR PROGRAMAÇÃO (Edvaldo, 04/12/2026: "queria que aparecesse na mesma linha
   do programado, tipo executado 100%, executado 50%").
   - Fonte do produzido: relatório "Produção Analítica" do AceManager (P7 e P4) que a coleta da manhã já baixa; o robô publica em
     programacao_origem.producao = {em, desde, linhas:[{dia,turno,prensa,pedido,item,kg,pecas,cliente,perfil,cor}]}.
   - As abas de dias da Montar ganham os últimos dias que já passaram; em cada linha programada aparece o executado (% e kg),
     o saldo e o botão para levar o saldo a outro dia ou dar baixa. Produção sem programação vira linha extra no turno em que saiu.
   - Casamento por pedido + prensa: primeiro o produzido no mesmo turno da linha, depois o produzido do pedido no outro turno do dia.
   - Conferência do Edvaldo em _gestao.previa.producaoConf['AAAA-MM-DD'] = {conferido, em, ajustes:{'PEDIDO|P7':kg},
     levado:{'PEDIDO|P7':{dia,kg}}, baixa:{'PEDIDO|P7':true}, dispensado:{'PEDIDO|P7|Dia':true}}; grava com SALVAR ALTERAÇÕES (mesmo rascunho da Montar).
   - 09/12/2026 (Edvaldo: "limpe isso que consta como produzido sem estar programado"): linha "fora da programação" pode ser limpa
     (dispensado, por pedido + prensa + turno do dia). Só some da tela e dos totais de "fora"; o produzido continua valendo para as
     linhas programadas do pedido.
   Nada aqui altera Acesys, SAP ou a carteira. */
(()=>{
 'use strict';
 const PR=['P7','P4'],TUR=['Dia','Noite'];
 const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
 const TOL_KG=50,TOL_PCT=0.95; // executado completo: ≥ 95% do programado ou faltam menos de 50 kg

 function producao(d){const p=d?.programacao_origem?.producao;return p&&Array.isArray(p.linhas)?p:null}
 function emTxt(d){const e=String(producao(d)?.em||'');return e?e.slice(8,10)+'/'+e.slice(5,7)+' '+e.slice(11,16):''}

 /* dias que já passaram com programação ou produção (mais recentes), em ordem crescente */
 function diasPassados(d,D,hoje,n=6){
  const s=new Set();(D.programacao||[]).forEach(l=>{if(l.dia<hoje)s.add(l.dia)});(producao(d)?.linhas||[]).forEach(l=>{if(l.dia<hoje)s.add(l.dia)});
  return [...s].sort().slice(-n);
 }

 /* linhas = [{ordem,pedido,tf('Dia'|'Noite'),p7,p4}] do dia; devolve execução por linha/prensa e as linhas extras */
 function executar(dia,linhas,d,D){
  const conf=D.producaoConf?.[dia]||{},aj=conf.ajustes||{};
  const pool=new Map(),itens=new Map(),cliente=new Map();
  for(const l of producao(d)?.linhas||[]){if(l.dia!==dia||!PR.includes(l.prensa))continue;const k=String(l.pedido)+'|'+l.prensa;
   if(!pool.has(k))pool.set(k,{Dia:0,Noite:0});const t=TUR.includes(l.turno)?l.turno:'Dia';pool.get(k)[t]+=num(l.kg);
   if(!itens.has(k))itens.set(k,[]);itens.get(k).push(l);if(l.cliente)cliente.set(String(l.pedido),l.cliente)}
  const aceTot=new Map([...pool].map(([k,v])=>[k,v.Dia+v.Noite]));
  // ajuste manual do produzido do dia (pedido + prensa): redistribui proporcional ao apontado, ou no turno da 1ª linha
  for(const [k,kg]of Object.entries(aj)){const v=pool.get(k),tot=v?v.Dia+v.Noite:0,n=Math.max(0,num(kg));
   if(tot>0.5){pool.set(k,{Dia:n*v.Dia/tot,Noite:n*v.Noite/tot})}else{const l=linhas.find(x=>String(x.pedido)+'|P7'===k&&x.p7>0||String(x.pedido)+'|P4'===k&&x.p4>0);const o={Dia:0,Noite:0};o[l?.tf||'Dia']=n;pool.set(k,o)}}
  const exec=new Map(); // 'ordem|P7' -> kg
  const precisa=(l,pr)=>num(l[pr.toLowerCase()]);
  for(const pass of [0,1])for(const l of linhas)for(const pr of PR){const need=precisa(l,pr);if(need<=0)continue;const k=String(l.pedido)+'|'+pr,p=pool.get(k);if(!p)continue;
   const id=l.ordem+'|'+pr,ja=exec.get(id)||0;let falta=need-ja;if(falta<=0)continue;
   const ts=pass===0?[l.tf]:TUR.filter(t=>t!==l.tf);for(const t of ts){const u=Math.min(falta,p[t]);if(u>0){p[t]-=u;falta-=u;exec.set(id,(exec.get(id)||0)+u)}}}
  const extras=[],dispensados=[],disp=conf.dispensado||{};
  for(const [k,p]of pool)for(const t of TUR)if(p[t]>=1){const [pedido,prensa]=k.split('|'),x={pedido,prensa,turno:t,kg:p[t],cliente:cliente.get(pedido)||''};(disp[k+'|'+t]===true?dispensados:extras).push(x)}
  return {exec,extras,dispensados,itens,aceTot,ajustes:aj,conf};
 }

 /* cliente de um pedido que já saiu da carteira: produção publicada ou lista de prioridades de dezembro */
 function clienteDe(d,D,ped){ped=String(ped);const l=(producao(d)?.linhas||[]).find(x=>String(x.pedido)===ped&&x.cliente);if(l)return l.cliente;
  const p=(D.planoDez?.lista||[]).find(x=>String(x[0])===ped);return p?.[4]||''}

 function status(prog,kg){if(prog<=0)return null;const pct=kg/prog;if(kg<=0.5)return {cls:'no',txt:'✕ não produzido',pct:0};
  if(pct>=TOL_PCT||prog-kg<TOL_KG)return {cls:'ok',txt:'✔ executado '+Math.round(100*pct)+'%',pct};return {cls:'pa',txt:'◐ executado '+Math.floor(100*pct)+'%',pct}}

 const CSS=`.pvx .exe{display:inline-block;font-weight:800;font-size:10px;padding:2px 6px;border-radius:3px;white-space:nowrap}
.pvx .exe.ok{background:#E7F4EA;color:#1E7B34}.pvx .exe.pa{background:#FFF4E0;color:#9A5B00}.pvx .exe.no{background:#FDECEA;color:#B42318}.pvx .exe.fo{background:#EEF1F5;color:#4A5565}
.pvx .exk{display:block;font-size:10px;color:#4A5565;margin-top:1px}.pvx .exk b{color:#1B2430}
.pvx .tab.passado{background:#F6F7F9;border-top-color:#5B6573!important;min-width:118px}.pvx .tab.passado.conf{border-top-color:#1E7B34!important}.pvx .tab.passado.sel{box-shadow:0 0 0 2px #2A3340}
.pvx .tab.passado .ex7,.pvx .tab.passado .ex4{font-style:normal;font-weight:800;border-radius:3px;padding:0 4px;margin-right:3px}
.pvx .tab.passado .ex7{background:var(--maq-p7,#0B3D91);color:#fff}.pvx .tab.passado .ex4{background:var(--maq-p4,#8EC5F2);color:#0B2E55}
.pvx .tabsep{flex:0 0 auto;align-self:stretch;width:2px;background:#9AA5B1;margin:0 3px;border-radius:2px}
.pvx .exhd{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;background:#EEF1F5;border:1px solid #D5DBE3;border-radius:6px;padding:8px 12px;margin-top:10px}
.pvx .exhd h3{margin:0;font-size:15px;color:#1B2430}.pvx .exhd .nt{font-size:11px;color:#4A5565}
.pvx .exhd select{font:inherit;font-size:12px;padding:3px 6px;border:1px solid #9AA5B1;border-radius:3px}
.pvx .exhd button.cf{background:#1E7B34;border-color:#1E7B34}.pvx .exhd button.des{background:#fff;color:#4A5565;border-color:#9AA5B1}.pvx .exhd .okc{color:#1E7B34;font-weight:800}
.pvx .exaviso{font-size:11px;font-weight:600;color:#9A5B00;background:#FFF4E0;border-left:4px solid #C98A00;padding:5px 9px;border-radius:3px;margin-top:6px}
.pvx table.exe-t td{white-space:nowrap}.pvx table.exe-t tr.lin{cursor:pointer}.pvx table.exe-t tr.extra td{background:#F6F7F9!important;color:#4A5565}
.pvx table.exe-t td.neg{color:#B42318;font-weight:700}.pvx table.exe-t td.aj{background:#FFF8E6!important}
.pvx table.exe-t input.paj{width:74px;font:inherit;font-size:11px;padding:2px 4px;text-align:right}
.pvx button.plev{background:#0F766E;border-color:#0F766E;font-size:10px;padding:3px 7px}.pvx button.pbx{background:#fff;color:#4A5565;border-color:#9AA5B1;font-size:10px;padding:3px 6px}
.pvx button.plimp{background:#fff;color:#4A5565;border-color:#9AA5B1;font-size:10px;padding:2px 6px;margin-left:4px}.pvx tr.disp td{background:#FAFBFD!important;color:#6B7480;font-size:11px}
.pvx .levok{color:#1E7B34;font-size:10px;font-weight:700}.pvx .bxok{color:#4A5565;font-size:10px;font-weight:700}
.pvx table.exe-t tr.det td{background:#FAFBFD!important;white-space:normal;padding:6px 10px 8px 26px;font-size:11px;color:#4A5565}.pvx tr.det table{width:auto;min-width:420px;margin:2px 0 6px}`;
 function css(){if(!document.getElementById('exe-css')){const s=document.createElement('style');s.id='exe-css';s.textContent=CSS;document.head.append(s)}}

 const api={clienteDe,producao,emTxt,diasPassados,executar,status,css,TOL_KG,TOL_PCT};
 if(typeof module==='object'&&module.exports)module.exports=api;else window.producaoMontar=api;
})();
