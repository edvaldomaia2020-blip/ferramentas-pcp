/* NECESSIDADE DE TINTA (pedido do Edvaldo, 04/12/2026).
   Kg de perfil a pintar, separado por cor, em dois grupos:
   1) JÁ EXTRUDADO: FILA DE PINTURA (já passou pelo apontamento de embalagem; detalhe por cor em quadros[].cores)
      + perfil pintado ainda na FILA DE EMBALAGEM (quadros[].cores_pintura).
   2) CARTEIRA A PRODUZIR: só o que falta extrudar (mesma fonte da Prévia/Montar: programacao_origem.itens,
      senão programacao.itens, senão resumo_diario.carteira_atual). Item natural (sem pintura) não entra.
      Extrudado aguardando pintura NÃO está na carteira (regra 25/11).
   Conversão em tinta: consumo em kg de tinta por tonelada de perfil, digitado na tela (fica neste navegador
   até o Edvaldo informar o rendimento oficial de cada cor). Sem consumo, mostra só kg de perfil.
   Só leitura: não grava nada na publicação. */
(function(root){
 'use strict';
 const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
 const up=s=>String(s??'').toLocaleUpperCase('pt-BR').trim();
 const SEM_COR='SEM COR';
 const COR_A_DEFINIR='NT (cor a definir)';
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=x=>Math.round(num(x)).toLocaleString('pt-BR');
 const br=d=>{d=String(d||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(d)?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(2,4):''};
 const CHAVE_CONSUMO='extrutech-tinta-consumo';

 function itensCarteira(d){
  const o=d.programacao_origem||{},p=d.programacao||{},lst=x=>Array.isArray(x)&&x.length?x:null;
  if(lst(o.itens))return {itens:o.itens,fonte:'programacao_origem',em:o.carteira_em||p.carteira_em};
  if(lst(p.itens))return {itens:p.itens,fonte:'programacao',em:p.carteira_em};
  const c=d.resumo_diario?.carteira_atual||{};return {itens:c.itens||[],fonte:'carteira_atual',em:c.atualizado_em};
 }

 /* Conta pura: devolve linhas por cor e o detalhe de cada uma. */
 function calcular(d){
  const cores=new Map();
  const cor=c=>{if(!cores.has(c))cores.set(c,{cor:c,fila:0,emb:0,P7:0,P4:0,outra:0,bloq:0,clientesFila:[],itens:[]});return cores.get(c)};
  const aviso=[];
  for(const q of d.quadros||[]){
   const kg=num(q.kg);if(kg<=0)continue;
   if(q.quadro==='FILA DE PINTURA'){
    const det=q.cores&&typeof q.cores==='object'?Object.entries(q.cores).filter(([,v])=>num(v)>0):[];
    const td=det.reduce((s,[,v])=>s+num(v),0);
    if(td>0)for(const [c,v] of det){const x=kg*num(v)/td,o=cor(up(c)||SEM_COR);o.fila+=x;o.clientesFila.push({cliente:q.cliente,kg:x,origem:'Fila de pintura'})}
    else{const o=cor(SEM_COR);o.fila+=kg;o.clientesFila.push({cliente:q.cliente,kg,origem:'Fila de pintura'});aviso.push(q.cliente)}
   }else if(q.quadro==='FILA DE EMBALAGEM'&&q.cores_pintura&&typeof q.cores_pintura==='object'){
    let resto=kg;for(const [c,v] of Object.entries(q.cores_pintura)){const x=Math.min(resto,Math.max(0,num(v)));if(x<0.5)continue;resto-=x;const o=cor(up(c)||SEM_COR);o.emb+=x;o.clientesFila.push({cliente:q.cliente,kg:x,origem:'Fila de embalagem (pintado)'})}
   }
  }
  const cart=itensCarteira(d);
  for(const x of cart.itens){
   const kg=num(x.kg);if(kg<=0)continue;
   const c=up(x.cor||x.beneficiamento||'NT')||'NT',pinta=x.pintura!==undefined?!!x.pintura:c!=='NT';
   if(!pinta)continue;
   const o=cor(c==='NT'?COR_A_DEFINIR:c),pr=up(x.prensa);
   if(pr==='P7')o.P7+=kg;else if(pr==='P4')o.P4+=kg;else o.outra+=kg;
   const bloq=/BLOQUEIO/.test(up(x.status));if(bloq)o.bloq+=kg;
   o.itens.push({pedido:x.pedido,item:x.item,cliente:x.cliente,perfil:x.perfil,corte:x.corte,entrega:x.entrega,prensa:pr||'—',kg,bloq});
  }
  const linhas=[...cores.values()].map(o=>({...o,extrudado:o.fila+o.emb,carteira:o.P7+o.P4+o.outra}))
   .map(o=>({...o,total:o.extrudado+o.carteira})).filter(o=>o.total>=0.5)
   .sort((a,b)=>b.total-a.total||a.cor.localeCompare(b.cor));
  const soma=k=>linhas.reduce((s,o)=>s+o[k],0);
  const tot={fila:soma('fila'),emb:soma('emb'),P7:soma('P7'),P4:soma('P4'),outra:soma('outra'),bloq:soma('bloq'),extrudado:soma('extrudado'),carteira:soma('carteira'),total:soma('total')};
  return {linhas,tot,carteiraFonte:cart.fonte,carteiraEm:cart.em,semCor:aviso};
 }

 function consumoSalvo(){try{const o=JSON.parse(localStorage.getItem(CHAVE_CONSUMO)||'{}');return o&&typeof o==='object'?o:{}}catch(e){return {}}}
 function guardaConsumo(o){try{localStorage.setItem(CHAVE_CONSUMO,JSON.stringify(o))}catch(e){}}

 const CSS=`.nt-wrap{font-family:inherit;color:#1B2430}
.nt-wrap .nt-title{background:#1B2430;color:#fff;padding:14px 18px;border-radius:8px;font-size:22px;font-weight:800;letter-spacing:.5px}
.nt-wrap .nt-title small{display:block;font-size:12px;font-weight:400;color:#C9D1DA;margin-top:4px;letter-spacing:0}
.nt-wrap .nt-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:14px 0}
.nt-wrap .nt-card{background:#fff;border:1px solid #D5DCE3;border-radius:8px;padding:12px 14px}
.nt-wrap .nt-card b{display:block;font-size:26px;margin-top:4px}
.nt-wrap .nt-card span{font-size:12px;color:#5B6875;font-weight:700}
.nt-wrap .nt-card.tot{border:2px solid #1B2430}
.nt-wrap .nt-tools{display:flex;flex-wrap:wrap;gap:12px;align-items:end;background:#F4F6F8;border:1px solid #D5DCE3;border-radius:8px;padding:10px 12px;margin-bottom:12px;font-size:13px}
.nt-wrap .nt-tools label{display:flex;flex-direction:column;gap:3px;font-weight:700}
.nt-wrap .nt-tools input{width:120px;padding:5px;border:1px solid #9AA5B1;border-radius:4px;background:#FFFBE6}
.nt-wrap table{width:100%;border-collapse:collapse;background:#fff;font-size:13px}
.nt-wrap th,.nt-wrap td{border:1px solid #D5DCE3;padding:6px 8px;text-align:left}
.nt-wrap th{background:#EEF1F4;font-size:12px}
.nt-wrap th.g{text-align:center;font-size:13px}
.nt-wrap th.ext{background:#F7F2EA}.nt-wrap th.cart{background:#EEF1F4}
.nt-wrap td.n,.nt-wrap th.n{text-align:right;white-space:nowrap}
.nt-wrap td.sub{background:#FAFAFA;font-weight:700}
.nt-wrap td.tt{font-weight:800}
.nt-wrap tr.tot td{background:#1B2430;color:#fff;font-weight:800}
.nt-wrap .cor{display:inline-block;background:#fff;border:1px solid #9AA5B1;border-radius:4px;padding:1px 7px;font-weight:800}
.nt-wrap .bar{height:7px;background:#E3E7EB;border-radius:4px;overflow:hidden;min-width:60px}.nt-wrap .bar i{display:block;height:100%;background:#5B6875}
.nt-wrap .al{color:#B42318;font-weight:700}
.nt-wrap .nt-note{font-size:12px;color:#5B6875;margin:8px 0;line-height:1.5}
.nt-wrap .nt-warn{background:#FFF4D6;border-left:4px solid #C08A1E;padding:8px 10px;font-size:12px;margin:8px 0}
.nt-wrap details{background:#fff;border:1px solid #D5DCE3;border-radius:6px;margin:6px 0}
.nt-wrap summary{cursor:pointer;padding:8px 10px;font-weight:700}
.nt-wrap details .in{padding:0 10px 10px}
.nt-wrap details h4{margin:10px 0 4px;font-size:13px}
@media(max-width:800px){.nt-wrap .nt-title{font-size:18px}.nt-wrap table{font-size:12px}.nt-wrap .tbl{overflow-x:auto}}`;

 function render(host,ctx){
  const d=ctx.data||{};
  const r=calcular(d);
  let consumo=consumoSalvo();
  const desenhar=()=>{
   const temCons=r.linhas.some(o=>num(consumo[o.cor]??consumo['*'])>0);
   const cons=o=>num(consumo[o.cor]??consumo['*']);
   const tinta=(o,kg)=>cons(o)*kg/1000;
   const totTinta=k=>r.linhas.reduce((s,o)=>s+tinta(o,o[k]),0);
   const maxT=Math.max(1,...r.linhas.map(o=>o.total));
   const atual=d.resumo?.[0]?.data||'',carteiraEm=br(r.carteiraEm);
   let h='<style>'+CSS+'</style><div class="nt-wrap">';
   h+='<div class="nt-title">NECESSIDADE DE TINTA — POR COR<small>Kg de perfil a pintar. Já extrudado = fila de pintura + perfil pintado na fila de embalagem (posição '+esc(br(atual)||'publicada')+'). Carteira = só o que falta extrudar'+(carteiraEm?' (carteira de '+esc(carteiraEm)+')':'')+'.</small></div>';
   const card=(t,v,extra,cls)=>'<div class="nt-card'+(cls?' '+cls:'')+'"><span>'+t+'</span><b>'+fmt(v)+' kg</b>'+(extra?'<span>'+extra+'</span>':'')+'</div>';
   h+='<div class="nt-cards">'+card('JÁ EXTRUDADO (AGUARDANDO PINTURA)',r.tot.extrudado,'fila '+fmt(r.tot.fila)+' · embalagem '+fmt(r.tot.emb)+(temCons?' · tinta '+fmt(totTinta('extrudado'))+' kg':''))
    +card('CARTEIRA A EXTRUDAR (PINTADO)',r.tot.carteira,'P7 '+fmt(r.tot.P7)+' · P4 '+fmt(r.tot.P4)+(r.tot.outra>=0.5?' · sem prensa '+fmt(r.tot.outra):'')+(temCons?' · tinta '+fmt(totTinta('carteira'))+' kg':''))
    +card('TOTAL A PINTAR',r.tot.total,r.linhas.length+' cor(es)'+(temCons?' · tinta '+fmt(totTinta('total'))+' kg':''),'tot')+'</div>';
   h+='<div class="nt-tools"><label>Consumo de tinta (kg por tonelada de perfil) — todas as cores<input type="number" min="0" step="0.1" data-nt-cons="*" value="'+esc(consumo['*']??'')+'" placeholder="ex.: 12"></label><span class="nt-note" style="margin:0">Deixe em branco para ver só kg de perfil. Se uma cor tiver consumo diferente, digite na linha dela. O valor fica salvo neste navegador.</span></div>';
   if(r.semCor.length)h+='<div class="nt-warn">A publicação não traz a cor da fila de pintura de: <b>'+r.semCor.map(esc).join(', ')+'</b>. Esse peso aparece em '+SEM_COR+'.</div>';
   h+='<div class="tbl"><table><thead><tr><th rowspan="2">Cor</th><th class="g ext" colspan="3">JÁ EXTRUDADO</th><th class="g cart" colspan="3">CARTEIRA A EXTRUDAR</th><th rowspan="2" class="n">TOTAL kg perfil</th><th rowspan="2">%</th><th rowspan="2" class="n">Consumo<br>kg/t</th>'+(temCons?'<th rowspan="2" class="n">TINTA kg<br>extrudado</th><th rowspan="2" class="n">TINTA kg<br>carteira</th><th rowspan="2" class="n">TINTA kg<br>total</th>':'')+'</tr>'
    +'<tr><th class="n ext">Fila de pintura</th><th class="n ext">Fila de embalagem</th><th class="n ext">Subtotal</th><th class="n cart"><span class="maq p7">P7</span></th><th class="n cart"><span class="maq p4">P4</span></th><th class="n cart">Subtotal</th></tr></thead><tbody>';
   for(const o of r.linhas){
    const p=r.tot.total?o.total/r.tot.total:0;
    h+='<tr><td><span class="cor">'+esc(o.cor)+'</span></td><td class="n">'+(o.fila>=0.5?fmt(o.fila):'')+'</td><td class="n">'+(o.emb>=0.5?fmt(o.emb):'')+'</td><td class="n sub">'+fmt(o.extrudado)+'</td>'
     +'<td class="n">'+(o.P7>=0.5?fmt(o.P7):'')+'</td><td class="n">'+(o.P4>=0.5?fmt(o.P4):'')+(o.outra>=0.5?' <small title="Sem prensa definida">+'+fmt(o.outra)+'</small>':'')+'</td><td class="n sub">'+fmt(o.carteira)+(o.bloq>=0.5?'<br><small class="al" title="Itens com BLOQUEIO PCP (não fatura)">bloq. '+fmt(o.bloq)+'</small>':'')+'</td>'
     +'<td class="n tt">'+fmt(o.total)+'</td><td><div class="bar" title="'+(100*p).toFixed(1)+'%"><i style="width:'+(100*o.total/maxT).toFixed(1)+'%"></i></div>'+(100*p).toFixed(0)+'%</td>'
     +'<td class="n"><input type="number" min="0" step="0.1" style="width:70px" data-nt-cons="'+esc(o.cor)+'" value="'+esc(consumo[o.cor]??'')+'" placeholder="'+esc(consumo['*']??'')+'"></td>'
     +(temCons?'<td class="n">'+(cons(o)?fmt(tinta(o,o.extrudado)):'—')+'</td><td class="n">'+(cons(o)?fmt(tinta(o,o.carteira)):'—')+'</td><td class="n tt">'+(cons(o)?fmt(tinta(o,o.total)):'—')+'</td>':'')+'</tr>';
   }
   h+='<tr class="tot"><td>TOTAL</td><td class="n">'+fmt(r.tot.fila)+'</td><td class="n">'+fmt(r.tot.emb)+'</td><td class="n">'+fmt(r.tot.extrudado)+'</td><td class="n">'+fmt(r.tot.P7)+'</td><td class="n">'+fmt(r.tot.P4+r.tot.outra)+'</td><td class="n">'+fmt(r.tot.carteira)+'</td><td class="n">'+fmt(r.tot.total)+'</td><td>100%</td><td></td>'+(temCons?'<td class="n">'+fmt(totTinta('extrudado'))+'</td><td class="n">'+fmt(totTinta('carteira'))+'</td><td class="n">'+fmt(totTinta('total'))+'</td>':'')+'</tr></tbody></table></div>';
   h+='<p class="nt-note">Fila de pintura = perfil já enviado para pintar (passou pelo apontamento de embalagem). Fila de embalagem = perfil pintado ainda antes da embalagem. Carteira = saldo dos itens pintados que ainda falta extrudar, pela prensa programada; extrudado aguardando pintura não entra na carteira. "'+COR_A_DEFINIR+'" = item marcado para pintura sem cor informada no pedido.</p>';
   h+='<h3 style="margin:16px 0 6px">DETALHE POR COR</h3>';
   for(const o of r.linhas){
    const its=o.itens.slice().sort((a,b)=>String(a.entrega||'9').localeCompare(String(b.entrega||'9'))||b.kg-a.kg);
    h+='<details><summary><span class="cor">'+esc(o.cor)+'</span> &nbsp;'+fmt(o.total)+' kg · já extrudado '+fmt(o.extrudado)+' · carteira '+fmt(o.carteira)+'</summary><div class="in">';
    if(o.clientesFila.length)h+='<h4>Já extrudado</h4><table><thead><tr><th>Cliente</th><th>Onde está</th><th class="n">kg</th></tr></thead><tbody>'+o.clientesFila.slice().sort((a,b)=>b.kg-a.kg).map(x=>'<tr><td>'+esc(x.cliente)+'</td><td>'+esc(x.origem)+'</td><td class="n">'+fmt(x.kg)+'</td></tr>').join('')+'</tbody></table>';
    if(its.length)h+='<h4>Carteira a extrudar</h4><table><thead><tr><th>Pedido/item</th><th>Cliente</th><th>Perfil</th><th class="n">Corte</th><th>Entrega</th><th>Prensa</th><th class="n">kg</th></tr></thead><tbody>'+its.map(x=>'<tr><td>'+esc(x.pedido+'/'+x.item)+(x.bloq?' <small class="al">bloq.</small>':'')+'</td><td>'+esc(x.cliente)+'</td><td>'+esc(x.perfil||'')+'</td><td class="n">'+esc(x.corte||'')+'</td><td>'+esc(br(x.entrega))+'</td><td>'+(x.prensa==='P7'||x.prensa==='P4'?'<span class="maq '+x.prensa.toLowerCase()+'">'+x.prensa+'</span>':esc(x.prensa))+'</td><td class="n">'+fmt(x.kg)+'</td></tr>').join('')+'</tbody></table>';
    h+='</div></details>';
   }
   h+='</div>';
   host.innerHTML=h;
   host.querySelectorAll('[data-nt-cons]').forEach(inp=>inp.onchange=()=>{const k=inp.dataset.ntCons,v=inp.value.trim();if(v===''||!(num(v)>0))delete consumo[k];else consumo[k]=num(v);guardaConsumo(consumo);desenhar()});
  };
  desenhar();
 }

 const api={calcular,render};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.necessidadeTinta=api;
})(typeof self!=='undefined'?self:this);
