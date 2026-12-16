/* NECESSIDADE DE TINTA (pedido do Edvaldo, 04/12/2026).
   Kg de perfil a pintar, separado por cor, em dois grupos:
   1) JÁ EXTRUDADO: FILA DE PINTURA (já passou pelo apontamento de embalagem; detalhe por cor em quadros[].cores)
      + perfil pintado ainda na FILA DE EMBALAGEM (quadros[].cores_pintura).
   2) CARTEIRA A PRODUZIR: só o que falta extrudar (mesma fonte da Prévia/Montar: programacao_origem.itens,
      senão programacao.itens, senão resumo_diario.carteira_atual). Item natural (sem pintura) não entra.
      Extrudado aguardando pintura NÃO está na carteira (regra 25/11).
   Conversão em tinta (Edvaldo, 04/12/2026): 1 kg de tinta pinta 15 kg de perfil, em todas as cores (RENDIMENTO).
   ESTOQUE DE TINTA por cor: lançado só pelo Edvaldo nesta aba (quadro recolhível), todos veem.
   Gravado na publicação da Central em _gestao.tintaEstoque.cores = {'COR': {kg, em:'ISO'}}; o PC preserva o _gestao ao importar.
   Saldo = estoque − tinta necessária (primeiro o já extrudado, depois o total com a carteira). */
(function(root){
 'use strict';
 const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
 const up=s=>String(s??'').toLocaleUpperCase('pt-BR').trim();
 const SEM_COR='SEM COR';
 const COR_A_DEFINIR='NT (cor a definir)';
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=x=>Math.round(num(x)).toLocaleString('pt-BR');
 const br=d=>{d=String(d||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(d)?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(2,4):''};
 /* Cores da PLANILHA GERAL DE TINTAS (Extrucolor, inventário de 04/12/2026): a linha N da planilha é a cor xxN do sistema
    (BCO = branco RAL 9003, PPF = preto fosco RAL 9005, PSB = preto semi-brilho; códigos PSB06, PPF07, PPF08 e BCO10 aprovados pelo Edvaldo 04/12; BCO04 = tinta de teste da Luminaço). Sempre aparecem no quadro, mesmo sem necessidade. */
 const CATALOGO=[
  ['BCO01','RAL 9003.01','Padrão',1525],['BCO02','RAL 9003.02','Quality / Fenix',1575],['BCO03','RAL 9003.03','MGM',625],['BCO04','teste','Tinta de teste da Luminaço',0],
  ['PPF05','RAL 9005.05','Padrão',2100],['PSB06','RAL 9005.06','Freedom',550],['PPF07','RAL 9005.07','Alumil',350],['PPF08','RAL 9005.08','Alumínio Salvador',875],
  ['BCO09','RAL 9003.09','Alumínio Salvador / Top Luz / Líder',575],['BCO10','RAL 9003.10','Prado',375],['BCO11','RAL 9003.11','Pronto',2125]];
 const INVENTARIO_EM='04/12/2026';
 /* Ordem da sequência numérica do código (BCO01, BCO02, BCO03, BCO04, PPF05, PSB06...); cor fora do padrão vai ao fim, por nome (Edvaldo, 16/12/2026). */
 const numCor=c=>{const m=/(\d+)\s*$/.exec(c);return m?Number(m[1]):Infinity},ordemCor=(a,b)=>numCor(a.cor)-numCor(b.cor)||a.cor.localeCompare(b.cor);
 const CAT=new Map(CATALOGO.map(([c,ral,cli,kg])=>[c,{ral,cli,kg}]));
 const RENDIMENTO=15; // kg de perfil pintados por 1 kg de tinta (Edvaldo, 04/12/2026)
 const MAX_KG=100000,COR_OK=/^[A-Z0-9][A-Z0-9 .\-\/]{0,24}$/;
 const tinta=kg=>num(kg)/RENDIMENTO;

 function estoque(d){const t=d?._gestao?.tintaEstoque,c=t&&typeof t.cores==='object'&&t.cores?t.cores:{};
  const cores={};let em=null;for(const [k,v] of Object.entries(c)){if(!v||!Number.isFinite(Number(v.kg)))continue;cores[k]=v;if(v.em&&(!em||v.em>em))em=v.em}return {cores,em}}

 /* SOLICITAÇÕES DE TINTA (compras em andamento, Edvaldo 04/12/2026): _gestao.tintaSolicitacoes = {linhas:[{rc,pedido,forn,codigo,cor,valor,qtde,entrega,entregue,status,obs}], em}.
    Linha não entregue soma no "a chegar" da cor; o estoque lançado não muda. */
 function corDoCodigo(t){const m=String(t||'').match(/9003[.,]\s*(\d{2})|9005[.,]\s*(\d{2})/);if(!m)return '';const n=m[1]||m[2];const c=CATALOGO.find(([,ral])=>ral.endsWith('.'+n)&&ral.includes(m[1]?'9003':'9005'));return c?c[0]:''}
 function solicitacoes(d){const t=d?._gestao?.tintaSolicitacoes;const l=t&&Array.isArray(t.linhas)?t.linhas.filter(x=>x&&typeof x==='object'):[];return {linhas:l,em:t?.em||null}}
 const numBR=v=>{if(typeof v==='number')return v;let t=String(v??'').replace(/[R$\s]/g,'').trim();if(!t)return NaN;if(t.includes(','))t=t.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(t))t=t.replace(/\./g,'');return Number(t)};
 const brl=v=>num(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});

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
   if(c==='NT')continue; // item pintado sem cor no pedido: fora do quadro (Edvaldo, 04/12/2026)
   const o=cor(c),pr=up(x.prensa);
   if(pr==='P7')o.P7+=kg;else if(pr==='P4')o.P4+=kg;else o.outra+=kg;
   const bloq=/BLOQUEIO/.test(up(x.status));if(bloq)o.bloq+=kg;
   o.itens.push({pedido:x.pedido,item:x.item,cliente:x.cliente,perfil:x.perfil,corte:x.corte,entrega:x.entrega,prensa:pr||'—',kg,bloq});
  }
  const est=estoque(d),sol=solicitacoes(d),chegar={};
  for(const l of sol.linhas){if(l.entregue||!l.cor)continue;chegar[l.cor]=(chegar[l.cor]||0)+num(l.qtde)}
  for(const c of Object.keys(chegar))cor(c);
  for(const c of Object.keys(est.cores))cor(c); // cor só com estoque também aparece
  for(const [c] of CATALOGO)cor(c); // cores da planilha de tintas sempre aparecem
  const linhas=[...cores.values()].map(o=>({...o,extrudado:o.fila+o.emb,carteira:o.P7+o.P4+o.outra}))
   .map(o=>{const total=o.extrudado+o.carteira,e=est.cores[o.cor],ek=e?num(e.kg):null,te=tinta(o.extrudado),tc=tinta(o.carteira),tt=te+tc;
    return {...o,total,tintaExt:te,tintaCart:tc,tintaTotal:tt,estoque:ek,estoqueEm:e?.em||null,saldoExt:(ek||0)-te,saldo:(ek||0)-tt,chegar:chegar[o.cor]||0,saldoChegar:(ek||0)+(chegar[o.cor]||0)-tt}})
   .filter(o=>o.cor!=='NT'&&(o.total>=0.5||o.estoque!==null||o.chegar>0||CAT.has(o.cor))) // NT (natural) não leva tinta: fora do quadro (Edvaldo, 16/12/2026)
   .sort(ordemCor); // sequência numérica da cor: BCO01, BCO02... (Edvaldo, 16/12/2026)
  const soma=k=>linhas.reduce((s,o)=>s+num(o[k]),0);
  const tot={fila:soma('fila'),emb:soma('emb'),P7:soma('P7'),P4:soma('P4'),outra:soma('outra'),bloq:soma('bloq'),extrudado:soma('extrudado'),carteira:soma('carteira'),total:soma('total'),
   tintaExt:soma('tintaExt'),tintaCart:soma('tintaCart'),tintaTotal:soma('tintaTotal'),estoque:soma('estoque'),
   faltaExt:linhas.reduce((s,o)=>s+Math.max(0,-o.saldoExt),0),falta:linhas.reduce((s,o)=>s+Math.max(0,-o.saldo),0),chegar:soma('chegar'),faltaChegar:linhas.reduce((s,o)=>s+Math.max(0,-o.saldoChegar),0)};
  return {linhas,tot,carteiraFonte:cart.fonte,carteiraEm:cart.em,semCor:aviso,estoqueEm:est.em,sol};
 }

 const CSS=`.nt-wrap{font-family:inherit;color:#1B2430}
.nt-wrap .nt-title{background:#1B2430;color:#fff;padding:14px 18px;border-radius:8px;font-size:22px;font-weight:800;letter-spacing:.5px}
.nt-wrap .nt-title small{display:block;font-size:12px;font-weight:400;color:#C9D1DA;margin-top:4px;letter-spacing:0}
.nt-wrap .nt-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:14px 0}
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



 /* Validação e gravação (chamada por centralViews.action). body.linhas: [{cor, kg}] — kg número ≥ 0; null/'' retira a cor do estoque. */
 function aplicar(next,body){
  const linhas=Array.isArray(body.linhas)?body.linhas:[];
  if(!linhas.length)throw Error('Nenhum estoque alterado para salvar.');
  if(linhas.length>80)throw Error('Linhas demais numa gravação.');
  next._gestao??={};next._gestao.tintaEstoque??={};next._gestao.tintaEstoque.cores??={};
  const map=next._gestao.tintaEstoque.cores,em=new Date().toISOString(),vistos=new Set(),res=[];
  for(const l of linhas){
   const c=up(l?.cor);
   if(!COR_OK.test(c)||c===up(SEM_COR)||c==='NT')throw Error('Cor inválida: "'+(l?.cor??'')+'". Use o código da cor (ex.: BCO01).');
   if(vistos.has(c))throw Error('Cor '+c+' repetida.');vistos.add(c);
   if(l.kg===null||l.kg===undefined||l.kg===''){if(map[c]){delete map[c];res.push(c+' retirada')}continue}
   const n=Number(l.kg);if(!Number.isFinite(n)||n<0||n>MAX_KG)throw Error('Estoque de '+c+' inválido (0 a '+fmt(MAX_KG)+' kg).');
   const kg=Math.round(n*10)/10,antes=map[c]?num(map[c].kg):null;
   map[c]={kg,em};res.push(c+' '+(antes===null?'':fmt(antes)+' → ')+fmt(kg)+' kg');
  }
  if(!res.length)throw Error('Nenhum estoque alterado para salvar.');
  next._gestao.tintaEstoque.atualizadoEm=em;
  return 'Estoque de tinta · '+res.join(' · ');
 }

 const CSS2=`.nt-wrap table.nt-main tr.tot td{font-size:12px;padding:6px 5px}.nt-wrap .nt-card b{font-size:23px}
.nt-wrap table.nt-sol{font-size:12.5px}.nt-wrap table.nt-sol th{background:#1B2430;color:#fff;text-align:center}
.nt-wrap table.nt-sol td.st{font-weight:800;text-align:center}.nt-wrap table.nt-sol tr.ent td{color:#8A96A3;background:#FAFAFA}
.nt-wrap details.sol input,.nt-wrap details.sol select{padding:4px;border:1px solid #9AA5B1;border-radius:4px;background:#FFFBE6;font-size:12px}
.nt-wrap table.nt-sol-ed{font-size:12px}.nt-wrap table.nt-sol-ed td{padding:3px 4px}
.nt-wrap small.ral{font-size:10px;color:#5B6875;font-weight:700}
.nt-wrap .btn.sec{background:#fff;color:#0F766E;border:2px solid #0F766E}
.nt-wrap table.nt-main{table-layout:fixed;width:100%;min-width:1300px}
.nt-wrap table.nt-main col.c-cor{width:125px}.nt-wrap table.nt-main col.c-cli{width:180px}
.nt-wrap th.chg{background:#E9EEF3}.nt-wrap td.chg{background:#F5F7FA;font-weight:700}
.nt-wrap table.nt-main td.cli{font-size:11px;line-height:1.3;white-space:normal;overflow-wrap:normal;color:#1B2430}
.nt-wrap table.nt-main th,.nt-wrap table.nt-main td{padding:6px 8px;overflow-wrap:anywhere}
.nt-wrap table.nt-main thead th{font-size:11.5px;line-height:1.25;text-align:center;vertical-align:middle;white-space:normal;overflow-wrap:normal;hyphens:auto}
.nt-wrap table.nt-main td.n{font-variant-numeric:tabular-nums}
.nt-wrap table.nt-main td:first-child{white-space:nowrap}
.nt-wrap .tbl{overflow-x:auto}
.nt-wrap td.ok{color:#127A3A;font-weight:800}.nt-wrap td.neg{color:#B42318;font-weight:800;background:#FDECEA}
.nt-wrap td.tnt{background:#FBF8F2}.nt-wrap th.tnt{background:#F7F2EA}.nt-wrap th.est{background:#E8F3EC}
.nt-wrap .nt-card.falta b{color:#B42318}.nt-wrap .nt-card.okc b{color:#127A3A}
.nt-wrap details.lan{border:2px solid #1B2430;margin:12px 0}.nt-wrap details.lan>summary{background:#1B2430;color:#fff;border-radius:4px}
.nt-wrap details.lan input{width:110px;padding:5px;border:1px solid #9AA5B1;border-radius:4px;background:#FFFBE6}
.nt-wrap details.lan input.c{width:120px;text-transform:uppercase;background:#fff}
.nt-wrap .btn{background:#0F766E;color:#fff;border:0;border-radius:5px;padding:9px 18px;font-weight:800;cursor:pointer;margin-top:10px}
.nt-wrap .btn:disabled{opacity:.5}
.nt-wrap #nt-status{font-weight:700;margin:6px 0}.nt-wrap #nt-status.err{color:#B42318}.nt-wrap #nt-status.okm{color:#127A3A}`;

 let aviso=null;
 const dtHora=s=>{if(!s)return '';const d=new Date(s);return isNaN(d)?'':d.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})};
 function render(host,ctx){
  const d=ctx.data||{},owner=!!ctx.owner;
  const r=calcular(d);
  const atual=d.resumo?.[0]?.data||'',carteiraEm=br(r.carteiraEm);
  const semCod=o=>o.cor===COR_A_DEFINIR||o.cor===SEM_COR;
  const semEst=r.linhas.filter(o=>o.estoque===null&&o.total>=0.5&&!semCod(o));
  let h='<style>'+CSS+CSS2+'</style><div class="nt-wrap">';
  h+='<div class="nt-title">NECESSIDADE DE TINTA — POR COR<small>1 kg de tinta pinta '+RENDIMENTO+' kg de perfil. Já extrudado = fila de pintura + perfil pintado na fila de embalagem (posição '+esc(br(atual)||'publicada')+'). Carteira = só o que falta extrudar'+(carteiraEm?' (carteira de '+esc(carteiraEm)+')':'')+'.'+(r.estoqueEm?' Estoque de tinta lançado em '+esc(dtHora(r.estoqueEm))+'.':' Estoque de tinta ainda não lançado.')+'</small></div>';
  h+='<p id="nt-status" role="status"'+(aviso?' class="okm"':'')+'>'+(aviso?esc(aviso):'')+'</p>';aviso=null;
  const card=(t,v,extra,cls)=>'<div class="nt-card'+(cls?' '+cls:'')+'"><span>'+t+'</span><b>'+fmt(v)+' kg</b>'+(extra?'<span>'+extra+'</span>':'')+'</div>';
  h+='<div class="nt-cards">'
   +card('TINTA P/ O JÁ EXTRUDADO',r.tot.tintaExt,fmt(r.tot.extrudado)+' kg de perfil (fila '+fmt(r.tot.fila)+' · embalagem '+fmt(r.tot.emb)+')')
   +card('TINTA P/ A CARTEIRA A EXTRUDAR',r.tot.tintaCart,fmt(r.tot.carteira)+' kg de perfil (P7 '+fmt(r.tot.P7)+' · P4 '+fmt(r.tot.P4+r.tot.outra)+')')
   +card('TINTA TOTAL NECESSÁRIA',r.tot.tintaTotal,fmt(r.tot.total)+' kg de perfil em '+r.linhas.filter(o=>o.total>=0.5).length+' cor(es)','tot')
   +card('ESTOQUE DE TINTA',r.tot.estoque,r.estoqueEm?'lançado em '+esc(dtHora(r.estoqueEm)):'não lançado')
   +card('A CHEGAR (SOLICITADO)',r.tot.chegar,r.sol.linhas.filter(x=>!x.entregue).length+' solicitação(ões) em andamento')
   +card('FALTA COMPRAR',r.tot.faltaChegar,'já descontando o que vai chegar · sem o a chegar: '+fmt(r.tot.falta)+' kg · só p/ o já extrudado: '+fmt(r.tot.faltaExt)+' kg'+(semEst.length?' · '+semEst.length+' cor(es) sem estoque lançado contam como zero':''),r.tot.faltaChegar>=0.5?'falta':'okc')
   +'</div>';
  if(owner)h+=lancamento(r);
  if(r.semCor.length)h+='<div class="nt-warn">A publicação não traz a cor da fila de pintura de: <b>'+r.semCor.map(esc).join(', ')+'</b>. Esse peso aparece em '+SEM_COR+'.</div>';
  const sal=(v,temEst)=>'<td class="n '+(v<-0.5?'neg':'ok')+'"'+(temEst?'':' title="Estoque não lançado: conta como zero"')+'>'+(v<-0.5?'falta '+fmt(-v):fmt(v))+(temEst?'':'<br><small>sem estoque</small>')+'</td>';
  h+='<div class="tbl"><table class="nt-main"><colgroup><col class="c-cor">'+'<col class="c-cli">'+'<col>'.repeat(16)+'</colgroup><thead><tr><th rowspan="2">Cor</th><th rowspan="2">Clientes<br><small>(maior → menor kg)</small></th><th class="g ext" colspan="3">PERFIL JÁ EXTRUDADO (kg)</th><th class="g cart" colspan="3">PERFIL NA CARTEIRA A EXTRUDAR (kg)</th><th rowspan="2" class="n">TOTAL<br>perfil kg</th><th class="g tnt" colspan="3">TINTA NECESSÁRIA (kg)</th><th rowspan="2" class="n est">ESTOQUE<br>tinta kg</th><th rowspan="2" class="n est" title="Estoque de tinta × '+RENDIMENTO+'">PERFIL QUE O<br>ESTOQUE PINTA kg</th><th rowspan="2" class="n chg" title="Solicitações de tinta ainda não entregues (quadro abaixo)">A CHEGAR<br>tinta kg</th><th class="g est" colspan="3">SALDO DE TINTA (kg)</th></tr>'
   +'<tr><th class="n ext">Fila de pintura</th><th class="n ext">Fila de embalagem</th><th class="n ext">Subtotal</th><th class="n cart"><span class="maq p7">P7</span></th><th class="n cart"><span class="maq p4">P4</span></th><th class="n cart">Subtotal</th><th class="n tnt">Já extrudado</th><th class="n tnt">Carteira</th><th class="n tnt">Total</th><th class="n est">Após o já extrudado</th><th class="n est">Após tudo</th><th class="n chg">Após tudo + a chegar</th></tr></thead><tbody>';
  const v=x=>x>=0.5?fmt(x):'';
  // resumo dos clientes da cor (já extrudado + carteira), do maior para o menor kg: 4 nomes + "+N"
  const curto=n=>String(n||'').replace(/\s+(LOCACAO|SELANTES|ESQUADRIAS E)\b.*$/i,'').replace(/\s+(LTDA|EIRELI|ME|EPP|S\/?A|INDUSTRIA|COMERCIO|IND|COM)\b.*$/i,'').trim()||String(n||'');
  const cliCell=o=>{const m=new Map();for(const x of o.clientesFila)m.set(x.cliente,(m.get(x.cliente)||0)+x.kg);for(const x of o.itens)m.set(x.cliente,(m.get(x.cliente)||0)+x.kg);
   const l=[...m].filter(([,kg])=>kg>=0.5).sort((a,b)=>b[1]-a[1]);if(!l.length)return '<td class="cli"></td>';
   const top=l.slice(0,4).map(([c])=>esc(curto(c))).join(' · '),resto=l.length-4;
   return '<td class="cli" title="'+esc(l.map(([c,kg])=>c+': '+fmt(kg)+' kg').join('\n'))+'">'+top+(resto>0?' <b>+'+resto+'</b>':'')+'</td>'};
  for(const o of r.linhas){
   const temEst=o.estoque!==null;
   const ct=CAT.get(o.cor);
   h+='<tr><td><span class="cor">'+esc(o.cor)+'</span>'+(ct?'<br><small class="ral" title="'+esc(ct.cli)+'">'+esc(ct.ral)+'</small>':'')+'</td>'+cliCell(o)+'<td class="n">'+v(o.fila)+'</td><td class="n">'+v(o.emb)+'</td><td class="n sub">'+fmt(o.extrudado)+'</td>'
    +'<td class="n">'+v(o.P7)+'</td><td class="n">'+v(o.P4)+(o.outra>=0.5?' <small title="Sem prensa definida">+'+fmt(o.outra)+'</small>':'')+'</td><td class="n sub">'+fmt(o.carteira)+(o.bloq>=0.5?'<br><small class="al" title="Itens com BLOQUEIO PCP (não fatura)">bloq. '+fmt(o.bloq)+'</small>':'')+'</td>'
    +'<td class="n tt">'+fmt(o.total)+'</td><td class="n tnt">'+v(o.tintaExt)+'</td><td class="n tnt">'+v(o.tintaCart)+'</td><td class="n tnt tt">'+fmt(o.tintaTotal)+'</td>'
    +'<td class="n">'+(temEst?'<b>'+fmt(o.estoque)+'</b>':semCod(o)?'':'—')+'</td><td class="n">'+(temEst?fmt(o.estoque*RENDIMENTO):'')+'</td><td class="n chg">'+v(o.chegar)+'</td>'
    +(semCod(o)?'<td colspan="3"><small>defina a cor no pedido</small></td>':!temEst&&o.chegar<0.5&&o.tintaTotal<0.5?'<td></td><td></td><td></td>':sal(o.saldoExt,temEst)+sal(o.saldo,temEst)+sal(o.saldoChegar,temEst||o.chegar>0))+'</tr>';
  }
  h+='<tr class="tot"><td>TOTAL</td><td></td><td class="n">'+fmt(r.tot.fila)+'</td><td class="n">'+fmt(r.tot.emb)+'</td><td class="n">'+fmt(r.tot.extrudado)+'</td><td class="n">'+fmt(r.tot.P7)+'</td><td class="n">'+fmt(r.tot.P4+r.tot.outra)+'</td><td class="n">'+fmt(r.tot.carteira)+'</td><td class="n">'+fmt(r.tot.total)+'</td><td class="n">'+fmt(r.tot.tintaExt)+'</td><td class="n">'+fmt(r.tot.tintaCart)+'</td><td class="n">'+fmt(r.tot.tintaTotal)+'</td><td class="n">'+fmt(r.tot.estoque)+'</td><td class="n">'+fmt(r.tot.estoque*RENDIMENTO)+'</td><td class="n">'+fmt(r.tot.chegar)+'</td><td class="n">'+(r.tot.faltaExt>=0.5?'falta '+fmt(r.tot.faltaExt):'')+'</td><td class="n">'+(r.tot.falta>=0.5?'falta '+fmt(r.tot.falta):'')+'</td><td class="n">'+(r.tot.faltaChegar>=0.5?'falta '+fmt(r.tot.faltaChegar):'')+'</td></tr></tbody></table></div>';
  h+='<p class="nt-note">Tinta = kg de perfil ÷ '+RENDIMENTO+'. Perfil que o estoque pinta = estoque de tinta × '+RENDIMENTO+'. Saldo após o já extrudado = estoque − tinta do perfil que já está nas filas. Saldo após tudo = estoque − tinta do já extrudado e da carteira. A chegar = solicitações de tinta ainda não entregues (quadro abaixo); \'após tudo + a chegar\' soma esse volume ao estoque. Falta comprar = soma das cores com saldo negativo (a sobra de uma cor não cobre outra). Cor sem estoque lançado conta como zero. Fila de pintura = perfil já enviado para pintar (passou pelo apontamento de embalagem); fila de embalagem = perfil pintado ainda antes da embalagem; carteira = saldo dos itens pintados que ainda falta extrudar (extrudado aguardando pintura não entra).  Cores da planilha geral de tintas (Extrucolor) aparecem sempre; item pintado sem cor no pedido não entra.</p>';
  h+=quadroSol(r.sol,owner);
  if(owner)h+=editorSol(r.sol);
  h+='<h3 style="margin:16px 0 6px">DETALHE POR COR</h3>';
  for(const o of r.linhas){if(o.total<0.5)continue;
   const its=o.itens.slice().sort((a,b)=>String(a.entrega||'9').localeCompare(String(b.entrega||'9'))||b.kg-a.kg);
   h+='<details><summary><span class="cor">'+esc(o.cor)+'</span> &nbsp;'+fmt(o.total)+' kg de perfil · tinta '+fmt(o.tintaTotal)+' kg · já extrudado '+fmt(o.extrudado)+' · carteira '+fmt(o.carteira)+'</summary><div class="in">';
   if(o.clientesFila.length)h+='<h4>Já extrudado</h4><table><thead><tr><th>Cliente</th><th>Onde está</th><th class="n">kg perfil</th><th class="n">kg tinta</th></tr></thead><tbody>'+o.clientesFila.slice().sort((a,b)=>b.kg-a.kg).map(x=>'<tr><td>'+esc(x.cliente)+'</td><td>'+esc(x.origem)+'</td><td class="n">'+fmt(x.kg)+'</td><td class="n">'+fmt(tinta(x.kg))+'</td></tr>').join('')+'</tbody></table>';
   if(its.length)h+='<h4>Carteira a extrudar</h4><table><thead><tr><th>Pedido/item</th><th>Cliente</th><th>Perfil</th><th class="n">Corte</th><th>Entrega</th><th>Prensa</th><th class="n">kg perfil</th><th class="n">kg tinta</th></tr></thead><tbody>'+its.map(x=>'<tr><td>'+esc(x.pedido+'/'+x.item)+(x.bloq?' <small class="al">bloq.</small>':'')+'</td><td>'+esc(x.cliente)+'</td><td>'+esc(x.perfil||'')+'</td><td class="n">'+esc(x.corte||'')+'</td><td>'+esc(br(x.entrega))+'</td><td>'+(x.prensa==='P7'||x.prensa==='P4'?'<span class="maq '+x.prensa.toLowerCase()+'">'+x.prensa+'</span>':esc(x.prensa))+'</td><td class="n">'+fmt(x.kg)+'</td><td class="n">'+fmt(tinta(x.kg))+'</td></tr>').join('')+'</tbody></table>';
   h+='</div></details>';
  }
  h+='</div>';
  host.innerHTML=h;
  if(owner){ligar(host,d);ligarSol(host,r.sol)}
 }

 /* Quadro de lançamento (só o owner): uma linha por cor conhecida + linhas para cor nova. */
 function lancamento(r){
  const cores=r.linhas.filter(o=>o.cor!==COR_A_DEFINIR&&o.cor!==SEM_COR&&o.cor!=='NT').sort(ordemCor); // NT = sem pintura, não tem estoque (corrige erro "Cor inválida" ao salvar, 16/12/2026)
  let h='<details class="lan"'+(r.estoqueEm?'':' open')+'><summary>LANÇAR ESTOQUE DE TINTA (kg por cor) — só Edvaldo</summary><div class="in"><p class="nt-note">Digite o estoque atual de cada cor em kg de tinta e clique SALVAR uma vez. Campo em branco mantém o valor que já está gravado. Para tirar uma cor, marque "retirar". Cor que não aparece na lista: use as linhas de cor nova.</p>'
   +'<table><thead><tr><th>Cor</th><th class="n">Estoque gravado</th><th>Lançado em</th><th>Novo estoque (kg)</th><th>Retirar</th></tr></thead><tbody>';
  for(const o of cores)h+='<tr data-nt-row="'+esc(o.cor)+'"><td><span class="cor">'+esc(o.cor)+'</span></td><td class="n">'+(o.estoque!==null?fmt(o.estoque):'—')+'</td><td>'+esc(dtHora(o.estoqueEm))+'</td><td><input type="number" min="0" max="'+MAX_KG+'" step="0.1" data-nt-kg></td><td>'+(o.estoque!==null?'<input type="checkbox" data-nt-del style="width:auto">':'')+'</td></tr>';
  for(let i=0;i<3;i++)h+='<tr data-nt-row=""><td><input class="c" maxlength="25" placeholder="cor nova" data-nt-cor></td><td></td><td></td><td><input type="number" min="0" max="'+MAX_KG+'" step="0.1" data-nt-kg></td><td></td></tr>';
  return h+'</tbody></table><button type="button" class="btn sec" data-nt-inv title="Só preenche os campos; nada é gravado até clicar SALVAR">PREENCHER COM O INVENTÁRIO DE '+INVENTARIO_EM+'</button> <button type="button" class="btn" data-nt-salvar>SALVAR ESTOQUE DE TINTA</button></div></details>';
 }
 function ligar(host,d){
  const b=host.querySelector('[data-nt-salvar]');if(!b)return;
  const st=host.querySelector('#nt-status'),msg=(t,ok)=>{st.textContent=t;st.className=ok?'okm':'err'};
  const inv=host.querySelector('[data-nt-inv]');if(inv)inv.onclick=()=>{let n=0;
   for(const tr of host.querySelectorAll('[data-nt-row]')){const c=tr.dataset.ntRow,ct=CAT.get(c);if(!ct)continue;tr.querySelector('[data-nt-kg]').value=ct.kg;n++}
   msg(n+' cor(es) preenchidas com o inventário de '+INVENTARIO_EM+'. Confira e clique SALVAR ESTOQUE DE TINTA.',true)};
  b.onclick=async()=>{
   const linhas=[];
   try{
    for(const tr of host.querySelectorAll('[data-nt-row]')){
     const cor=tr.dataset.ntRow||up(tr.querySelector('[data-nt-cor]')?.value),kg=tr.querySelector('[data-nt-kg]').value.trim(),del=tr.querySelector('[data-nt-del]')?.checked;
     if(del){linhas.push({cor,kg:null});continue}
     if(kg==='')continue;
     if(!cor)throw Error('Informe a cor da linha nova com '+kg+' kg.');
     linhas.push({cor,kg:Number(kg)});
    }
    if(!linhas.length)throw Error('Nenhum estoque digitado.');
    aplicar({_gestao:{tintaEstoque:structuredClone(d._gestao?.tintaEstoque||{})}},{linhas}); // confere antes de publicar (mesma validação da gravação)
   }catch(e){msg(e.message,false);return}
   host.querySelectorAll('button,input').forEach(x=>x.disabled=true);msg('Salvando e publicando…',true);
   try{aviso='SALVO E PUBLICADO: estoque de tinta de '+linhas.length+' cor(es).';await window.centralCloud.save({action:'tinta_estoque',linhas,obs:'Lançamento na aba Necessidade de tinta'});}
   catch(e){aviso=null;msg(e.message,false);host.querySelectorAll('button,input').forEach(x=>x.disabled=false)}
  };
 }


 const STATUS_SUG=['PAGAMENTO SOLICITADO','PAGO HOJE - AGUARDANDO','PAGO - AGUARDANDO ENTREGA','EM TRÂNSITO','ENTREGUE'];
 function quadroSol(sol,owner){
  const ls=sol.linhas.map((x,i)=>({...x,_i:i})).sort((a,b)=>(!!a.entregue-!!b.entregue)||String(a.entrega||'9').localeCompare(String(b.entrega||'9')));
  let h='<h3 style="margin:18px 0 6px">SOLICITAÇÕES DE TINTA EM ANDAMENTO'+(sol.em?' <small style="font-weight:400;color:#5B6875">· atualizado em '+esc(dtHora(sol.em))+'</small>':'')+'</h3>';
  if(!ls.length)return h+'<p class="nt-note">Nenhuma solicitação lançada.</p>';
  const tq=ls.filter(x=>!x.entregue).reduce((s,x)=>s+num(x.qtde),0),tv=ls.filter(x=>!x.entregue).reduce((s,x)=>s+num(x.valor),0);
  h+='<div class="tbl"><table class="nt-sol"><thead><tr><th>RC</th><th>PEDIDO</th><th>FORN</th><th>CÓDIGO INTERNO</th><th>COR</th><th class="n">VALOR</th><th class="n">QTDE kg</th><th>DATA ENTREGA</th><th>ENTREGUE</th><th>STATUS</th><th>OBSERVAÇÃO</th>'+(owner?'<th>EXCLUIR</th>':'')+'</tr></thead><tbody>';
  for(const x of ls)h+='<tr'+(x.entregue?' class="ent"':'')+'><td>'+esc(x.rc)+'</td><td>'+esc(x.pedido)+'</td><td>'+esc(x.forn)+'</td><td>'+esc(x.codigo)+'</td><td>'+(x.cor?'<span class="cor">'+esc(x.cor)+'</span>':'<small class="al">sem cor</small>')+'</td><td class="n">'+(num(x.valor)?brl(x.valor):'')+'</td><td class="n"><b>'+fmt(x.qtde)+'</b></td><td>'+esc(br(x.entrega))+'</td><td>'+(x.entregue?'✔ entregue':'')+'</td><td class="st">'+esc(x.status)+'</td><td>'+esc(x.obs)+'</td>'+(owner?'<td style="text-align:center"><button type="button" class="btn sec" data-sol-excluir="'+x._i+'" title="Excluir esta solicitação" style="padding:3px 10px;color:#B42318;border-color:#B42318">✖ EXCLUIR</button></td>':'')+'</tr>';
  h+='<tr class="tot"><td colspan="5">A CHEGAR (não entregue)</td><td class="n">'+brl(tv)+'</td><td class="n">'+fmt(tq)+'</td><td colspan="'+(owner?5:4)+'"></td></tr></tbody></table></div>';
  if(owner)h+='<button type="button" class="btn sec" data-sol-zerar style="margin-top:6px;color:#B42318;border-color:#B42318">EXCLUIR TODAS AS SOLICITAÇÕES</button>';
  return h;
 }
 function editorSol(sol){
  const cores=CATALOGO.map(([c])=>c);
  const linha=(x,i)=>{x=x||{};const ops='<option value=""></option>'+[...new Set([...cores,x.cor].filter(Boolean))].map(c=>'<option'+(c===x.cor?' selected':'')+'>'+esc(c)+'</option>').join('');
   return '<tr data-sol-row><td><input data-f="rc" value="'+esc(x.rc)+'" style="width:80px"></td><td><input data-f="pedido" value="'+esc(x.pedido)+'" style="width:105px"></td><td><input data-f="forn" value="'+esc(x.forn)+'" style="width:60px"></td><td><input data-f="codigo" value="'+esc(x.codigo)+'" style="width:220px" placeholder="TINTA AR BRANCO RAL 9003.01 (7312)"></td><td><select data-f="cor">'+ops+'</select></td><td><input data-f="valor" value="'+esc(x.valor!==undefined&&x.valor!==null&&x.valor!==''?num(x.valor).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):'')+'" style="width:95px" placeholder="53.855,20"></td><td><input data-f="qtde" value="'+esc(x.qtde!==undefined&&x.qtde!==null&&x.qtde!==''?String(x.qtde).replace('.',','):'')+'" style="width:65px"></td><td><input type="date" data-f="entrega" value="'+esc(x.entrega||'')+'" style="width:130px"></td><td style="text-align:center"><input type="checkbox" data-f="entregue"'+(x.entregue?' checked':'')+' style="width:auto"></td><td><input data-f="status" list="nt-status-sug" value="'+esc(x.status)+'" style="width:170px"></td><td><input data-f="obs" value="'+esc(x.obs)+'" style="width:150px"></td><td style="text-align:center"><input type="checkbox" data-f="del" style="width:auto" title="Tirar esta linha"></td></tr>'};
  let h='<details class="lan sol"><summary>LANÇAR / EDITAR SOLICITAÇÕES DE TINTA — só Edvaldo</summary><div class="in"><p class="nt-note">Edite direto nas linhas e clique SALVAR uma vez. A cor é escolhida sozinha pelo RAL do código interno (ex.: RAL 9003.03 → BCO03); confira. Marque ENTREGUE quando a tinta chegar (sai do "a chegar"; lance o novo estoque no quadro de estoque). Para apagar uma solicitação já salva, use o botão ✖ EXCLUIR na linha do quadro acima.</p>'
   +'<datalist id="nt-status-sug">'+STATUS_SUG.map(x=>'<option value="'+esc(x)+'">').join('')+'</datalist>'
   +'<div class="tbl"><table class="nt-sol-ed"><thead><tr><th>RC</th><th>PEDIDO</th><th>FORN</th><th>CÓDIGO INTERNO</th><th>COR</th><th>VALOR (R$)</th><th>QTDE kg</th><th>DATA ENTREGA</th><th>ENTREGUE</th><th>STATUS</th><th>OBSERVAÇÃO</th><th>TIRAR</th></tr></thead><tbody data-sol-body>'
   +sol.linhas.map(linha).join('')+linha({},0)+'</tbody></table></div>'
   +'<button type="button" class="btn sec" data-sol-nova>+ NOVA LINHA</button> <button type="button" class="btn" data-sol-salvar>SALVAR SOLICITAÇÕES</button></div></details>';
  editorSol.linha=linha;return h;
 }
 function validarSol(linhas){
  if(!Array.isArray(linhas))throw Error('Lista de solicitações inválida.');
  if(linhas.length>200)throw Error('Solicitações demais (máximo 200).');
  const txt=(v,n,max)=>{v=String(v??'').trim();if(v.length>max)throw Error(n+' muito longo (máximo '+max+' caracteres).');return v};
  return linhas.map((x,i)=>{const n='Linha '+(i+1)+': ';
   const codigo=txt(x.codigo,n+'código interno',120),qtde=numBR(x.qtde),valor=x.valor===''||x.valor===null||x.valor===undefined?0:numBR(x.valor);
   if(!codigo&&!txt(x.rc,'RC',30)&&!txt(x.pedido,'Pedido',40))throw Error(n+'informe ao menos RC, pedido ou código interno.');
   if(!Number.isFinite(qtde)||qtde<=0||qtde>MAX_KG)throw Error(n+'quantidade (kg) inválida.');
   if(!Number.isFinite(valor)||valor<0||valor>1e8)throw Error(n+'valor inválido.');
   const entrega=String(x.entrega||'').slice(0,10);if(entrega&&!/^\d{4}-\d{2}-\d{2}$/.test(entrega))throw Error(n+'data de entrega inválida.');
   let cor=up(x.cor);if(cor&&!COR_OK.test(cor))throw Error(n+'cor inválida.');if(!cor)cor=corDoCodigo(codigo);
   return {rc:txt(x.rc,'RC',30),pedido:txt(x.pedido,'Pedido',40),forn:txt(x.forn,'Fornecedor',40),codigo,cor,valor:Math.round(valor*100)/100,qtde:Math.round(qtde*10)/10,entrega,entregue:x.entregue===true,status:txt(x.status,'Status',60),obs:txt(x.obs,'Observação',200)}});
 }
 function aplicarSol(next,body){
  const linhas=validarSol(body.linhas);next._gestao??={};
  const antes=(next._gestao.tintaSolicitacoes?.linhas||[]).length;
  next._gestao.tintaSolicitacoes={linhas,em:new Date().toISOString()};
  const ab=linhas.filter(x=>!x.entregue);
  return 'Solicitações de tinta · '+antes+' → '+linhas.length+' linha(s) · a chegar '+fmt(ab.reduce((s,x)=>s+x.qtde,0))+' kg';
 }
 function ligarSol(host,sol){
  const b=host.querySelector('[data-sol-salvar]');if(!b)return;
  const st=host.querySelector('#nt-status'),msg=(t,ok)=>{st.textContent=t;st.className=ok?'okm':'err';st.scrollIntoView({block:'nearest'})};
  // EXCLUIR direto no quadro: um clique + confirmação, grava na hora (sem senha)
  const gravarSem=async(fica,txtOk)=>{
   host.querySelectorAll('button,input,select').forEach(x=>x.disabled=true);msg('Excluindo e publicando…',true);
   try{aviso=txtOk;await window.centralCloud.save({action:'tinta_solicitacoes',linhas:fica,obs:'Exclusão na aba Necessidade de tinta'});}
   catch(e){aviso=null;msg(e.message,false);host.querySelectorAll('button,input,select').forEach(x=>x.disabled=false)}};
  host.querySelectorAll('[data-sol-excluir]').forEach(bt=>bt.onclick=()=>{
   const i=Number(bt.dataset.solExcluir),x=sol.linhas[i];if(!x)return;
   const nome=[x.rc&&'RC '+x.rc,x.pedido&&'pedido '+x.pedido,x.cor,fmt(x.qtde)+' kg'].filter(Boolean).join(' · ');
   if(!confirm('Excluir esta solicitação de tinta?\n\n'+nome))return;
   gravarSem(sol.linhas.filter((_,k)=>k!==i),'EXCLUÍDA: '+nome+'.')});
  const z=host.querySelector('[data-sol-zerar]');
  if(z)z.onclick=()=>{if(!confirm('Excluir TODAS as '+sol.linhas.length+' solicitações de tinta? O quadro fica zerado.'))return;gravarSem([],'Quadro de solicitações de tinta zerado.')};
  const corAuto=tr=>{const c=tr.querySelector('[data-f="codigo"]'),s=tr.querySelector('[data-f="cor"]');c.oninput=()=>{const k=corDoCodigo(c.value);if(k)s.value=k}};
  host.querySelectorAll('[data-sol-row]').forEach(corAuto);
  host.querySelector('[data-sol-nova]').onclick=()=>{const tb=host.querySelector('[data-sol-body]');tb.insertAdjacentHTML('beforeend',editorSol.linha({}));corAuto(tb.lastElementChild)};
  b.onclick=async()=>{
   let linhas;
   try{
    linhas=[];
    for(const tr of host.querySelectorAll('[data-sol-row]')){const g=f=>tr.querySelector('[data-f="'+f+'"]');
     if(g('del').checked)continue;
     const x={rc:g('rc').value,pedido:g('pedido').value,forn:g('forn').value,codigo:g('codigo').value,cor:g('cor').value,valor:g('valor').value,qtde:g('qtde').value,entrega:g('entrega').value,entregue:g('entregue').checked,status:g('status').value,obs:g('obs').value};
     if(![x.rc,x.pedido,x.forn,x.codigo,x.valor,x.qtde,x.entrega,x.status,x.obs].some(v=>String(v).trim()))continue; // linha vazia
     linhas.push(x)}
    validarSol(linhas);
   }catch(e){msg(e.message,false);return}
   host.querySelectorAll('button,input,select').forEach(x=>x.disabled=true);msg('Salvando e publicando…',true);
   try{aviso='SALVO E PUBLICADO: '+linhas.length+' solicitação(ões) de tinta.';await window.centralCloud.save({action:'tinta_solicitacoes',linhas,obs:'Lançamento na aba Necessidade de tinta'});}
   catch(e){aviso=null;msg(e.message,false);host.querySelectorAll('button,input,select').forEach(x=>x.disabled=false)}
  };
 }

 const api={calcular,render,aplicar,aplicarSol,corDoCodigo,numBR,RENDIMENTO};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.necessidadeTinta=api;
})(typeof self!=='undefined'?self:this);
