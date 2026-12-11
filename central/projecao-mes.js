/* PROJEÇÃO DE FECHAMENTO DO MÊS (FATURAMENTO) — pedido do Edvaldo em 11/12/2026.
   Tudo calculado no navegador a partir da publicação da Central (nada de planilha nem arquivo do PC):
   - JÁ FATURADO: NFs do Aureon do mês (materiais.linhas), sem as NFs em materiais.excluir_nf.
     Linha negativa com número da nossa sequência = cancelamento/reemissão (desconta, a reemissão já entrou).
     Linha negativa com número de outra sequência = devolução do cliente: aparece à parte e só desconta se marcado.
   - PRONTO PARA FATURAR: filas da Visão Geral publicada (FATURAMENTO PREVISTO, EMBALADO, FILA DE EMBALAGEM, FILA DE PINTURA,
     já com as edições do site) e AGUARDANDO LIBERAÇÃO COMERCIAL. ESTOQUE SEM CLIENTE não entra.
   - AINDA A PRODUZIR: carteira de DEZEMBRO da Carga vs Capacidade (capacidade.ferramentas_mes.dez, já sem janeiro): linhas da MONTAR
     PROGRAMAÇÃO valem como estão e o resto entra nos dias com capacidade até 16/12; a prévia diz até quando fatura.
   As datas de faturamento são as da PRÉVIA DE FATURAMENTO (mesmo motor e mesma fila da pintura). A fábrica produz até 16/12;
   o que fica pronto até 16/12 e a prévia joga para depois do recesso fatura no 1º dia útil depois de 16/12 (até o último dia).
   Meta e último dia ficam em _gestao.projecaoMes (só o Edvaldo grava). */
(function(root){
 'use strict';
 const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
 const up=s=>String(s??'').toLocaleUpperCase('pt-BR').trim();
 const nm=x=>up(String(x||'').normalize('NFD').replace(/[̀-ͯ]/g,'')).replace(/[^A-Z0-9]+/g,' ').trim();
 const mesmoNome=(a,b)=>{a=nm(a);b=nm(b);return !!a&&!!b&&(a===b||a.startsWith(b+' ')||b.startsWith(a+' '))};
 const dayNow=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
 const isoAdd=(s,n)=>{const t=new Date(s+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
 const wday=s=>new Date(s+'T12:00:00Z').getUTCDay();
 const fimMes=s=>{const t=new Date(s.slice(0,7)+'-01T12:00:00Z');t.setUTCMonth(t.getUTCMonth()+1);t.setUTCDate(0);return t.toISOString().slice(0,10)};
 const PADRAO={meta_kg:300000,ultimo_dia:'2026-12-18',ultimo_producao:'2026-12-16'}; // Edvaldo 11/12/2026: meta 300 t; fatura até 18/12; extrusão/pintura até 16/12
 const FILAS_PRONTO={'FATURAMENTO HOJE':'FATURAMENTO PREVISTO','EMBALADO':'EMBALADO EM ESTOQUE','EMBALAGEM':'FILA DE EMBALAGEM','PINTURA':'FILA DE PINTURA'};
 const notaNum=n=>{const m=String(n||'').match(/^(\d+)/);return m?Number(m[1]):NaN};

 /* Agrupa nomes de cliente (NF traz a razão social inteira, a Visão Geral o nome curto). */
 function grupos(){
  const gs=[];
  return {get(nome){const n=nm(nome)||'(SEM CLIENTE)';let g=gs.find(g=>g.nomes.some(x=>mesmoNome(x,n)));if(!g){g={nomes:[],nome:String(nome||'(sem cliente)').trim(),fat:0,pronto:0,produzir:0,fora:0,dev:0};gs.push(g)}
   if(!g.nomes.includes(n))g.nomes.push(n);if(String(nome||'').trim().length&&String(nome).trim().length<g.nome.length)g.nome=String(nome).trim();return g},lista:gs};
 }

 /* Prévia de faturamento igual à tela PRÉVIA DE FATURAMENTO (consulta): publicação + _gestao.previa + fila da pintura. */
 function previa(d,hoje){
  const P=root.previaFaturamento;if(!P)throw Error('Motor da prévia não carregou. Recarregue a página.');
  const D=structuredClone(d._gestao?.previa||{});
  D.programacao??=[];D.retirados??=[];D.pinturaManual??={};D.pinturaRemovidas??=[];D.pinturaOrdem??=[];D.agrupados??=P.AGRUPADOS_PADRAO.slice();D.prioridadePintura??=[];D.foraCarteira??={};D.prioridadeFila??={};D.faturarEmFila??={};
  const ini=D.inicio&&D.inicio>hoje?D.inicio:hoje;
  const progSite=D.programacao.filter(x=>x.dia>=ini);
  // 11/12/2026 (Edvaldo: "por que não entrou o ainda a produzir de dezembro?"): a carteira de DEZEMBRO da Carga vs Capacidade
  // (a mesma da aba Ferramentas por prensa, já sem o que vai para janeiro) entra inteira; o que a Montar programação ainda não tem
  // vira linha de produção automática nos dias com capacidade até 16/12, na ordem de entrega do PCP.
  const auto=programacaoCvC(d,ini,progSite);
  const manual={...D,inicio:ini,programacao:[...progSite,...auto.linhas],programacaoAnterior:D.programacao.filter(x=>x.dia<ini)};
  const input=P.daPublicacao(d,manual);let r=P.calcular(input),avisoPint=null;
  if(root.pinturaFila){try{const pf=root.pinturaFila.montar(d,input,r,manual);input.pintura={fim:pf.fim,porDia:pf.porDia};
   const tf=pf.tirar||{fila:{},embalagem:{}};input.filas=input.filas.map(f=>{const t=f.fila==='PINTURA'?tf.fila[f.cliente]:f.fila==='EMBALAGEM'&&f.pintado?tf.embalagem[f.cliente]:0;return t?{...f,kg:f.kg-t}:f}).filter(f=>f.kg>=1);
   r=P.calcular(input)}catch(e){avisoPint=e.message}}
  return {input,r,manual,avisoPint,linhasProg:progSite.length,nSite:progSite.length,auto};
 }

 /* Linhas automáticas a partir da carteira de dezembro publicada (capacidade.ferramentas_mes.dez = carga até 16/12 da Carga vs Capacidade).
    Por pedido e prensa: kg de dezembro − kg já lançado na Montar programação de hoje em diante. Distribui pela capacidade do dia
    (cap_data da CvC, menos o que a Montar programação já usa no dia), na ordem de entrega do PCP. */
 function programacaoCvC(d,ini,progSite){
  const cap=d.resumo_diario?.capacidade,dez=cap?.ferramentas_mes?.dez,cd=cap?.cap_data||{};
  if(!dez)return {linhas:[],kg:0,semCap:0,fonte:null};
  const site=new Map();for(const x of progSite){const k=String(x.pedido).trim(),o=site.get(k)||{P7:0,P4:0};o.P7+=num(x.p7);o.P4+=num(x.p4);site.set(k,o)}
  const usadoDia={P7:{},P4:{}};for(const x of progSite){const dt=String(x.dia);usadoDia.P7[dt]=(usadoDia.P7[dt]||0)+num(x.p7);usadoDia.P4[dt]=(usadoDia.P4[dt]||0)+num(x.p4)}
  const linhas=[];let kg=0,semCap=0;
  for(const pr of ['P7','P4']){
   const ped=new Map();
   for(const it of dez[pr]?.itens||[])for(const l of it.lista||[]){const k=String(l.pedido).trim();const o=ped.get(k)||{pedido:k,kg:0,ent:'9'};o.kg+=num(l.kg);const e=String(l.entrega_pcp||l.entrega||'9');if(e<o.ent)o.ent=e;ped.set(k,o)}
   const fila=[...ped.values()].map(o=>({...o,falta:o.kg-(site.get(o.pedido)?.[pr]||0)})).filter(o=>o.falta>=1).sort((a,b)=>a.ent<b.ent?-1:a.ent>b.ent?1:a.pedido.localeCompare(b.pedido));
   const dias=Object.keys(cd[pr]||{}).filter(dt=>dt>=ini&&num(cd[pr][dt])>0).sort();
   let i=0,livre=dias.length?num(cd[pr][dias[0]])-num(usadoDia[pr][dias[0]]):0;
   for(const o of fila){let f=o.falta;
    while(f>=1&&i<dias.length){if(livre<1){i++;if(i<dias.length)livre=num(cd[pr][dias[i]])-num(usadoDia[pr][dias[i]]);continue}
     const q=Math.min(f,livre);linhas.push({dia:dias[i],pedido:o.pedido,p7:pr==='P7'?q:0,p4:pr==='P4'?q:0,auto:true});f-=q;livre-=q;kg+=q}
    if(f>=1)semCap+=f}
  }
  return {linhas,kg,semCap,fonte:'Carga vs Capacidade · carteira de dezembro ('+String(dez.carteira_em||cap?.inicio||'').replace('T',' ').slice(0,16)+')'};
 }

 /* Cálculo puro da projeção. cfg: {meta_kg, ultimo_dia, ultimo_producao, descontar_devolucoes, incluir_liberacao} */
 function projetar(d,cfg,hoje){
  hoje=hoje||dayNow();cfg={...PADRAO,incluir_liberacao:true,descontar_devolucoes:false,respeitar_retirados:false,...(cfg||{})};
  const mes=hoje.slice(0,7),ultimo=String(cfg.ultimo_dia||PADRAO.ultimo_dia).slice(0,10)>=hoje?String(cfg.ultimo_dia).slice(0,10):fimMes(hoje);
  const ultProd=String(cfg.ultimo_producao||PADRAO.ultimo_producao).slice(0,10);
  const G=grupos(),avisos=[];
  // 1) JÁ FATURADO
  const m=d.materiais||{},ign=new Set((m.excluir_nf||[]).map(String));
  const nfs=(m.linhas||[]).filter(n=>String(n.data||'').slice(0,7)===mes&&!ign.has(String(n.nota))&&num(n.kg)!==0);
  const nossos=nfs.filter(n=>num(n.kg)>0).map(n=>notaNum(n.nota)).filter(Number.isFinite);
  const lo=nossos.length?Math.min(...nossos)-3000:NaN,hi=nossos.length?Math.max(...nossos)+3000:NaN;
  const fatDia={},notas=[],cancel=[],devol=[];
  for(const n of nfs){const kg=num(n.kg),dt=String(n.data).slice(0,10);
   if(kg>0){fatDia[dt]=(fatDia[dt]||0)+kg;G.get(n.cliente).fat+=kg;notas.push(n);continue}
   const nn=notaNum(n.nota);
   if(Number.isFinite(nn)&&nn>=lo&&nn<=hi){fatDia[dt]=(fatDia[dt]||0)+kg;G.get(n.cliente).fat+=kg;cancel.push(n)}
   else{devol.push(n);G.get(n.cliente).dev+=kg;if(cfg.descontar_devolucoes){fatDia[dt]=(fatDia[dt]||0)+kg;G.get(n.cliente).fat+=kg}}}
  const faturadoKg=Object.values(fatDia).reduce((s,v)=>s+v,0);
  const ultimaNF=nfs.reduce((x,n)=>String(n.data).slice(0,10)>x?String(n.data).slice(0,10):x,'');
  // NF de hoje (ou depois) já na base: abate do que a projeção põe hoje para o mesmo cliente (nunca conta duas vezes)
  const nfHoje=new Map();for(const n of nfs)if(String(n.data).slice(0,10)>=hoje&&num(n.kg)>0){const g=G.get(n.cliente);nfHoje.set(g,(nfHoje.get(g)||0)+num(n.kg))}
  // 2) e 3) PRONTO e A PRODUZIR pela prévia
  const pv=previa(d,hoje),r=pv.r,ret=(pv.manual.retirados||[]).filter(x=>up(x));
  const retirado=c=>ret.length>0&&ret.some(x=>up(c).includes(up(x)));
  const datas=r.dias.map(x=>x.data);
  const depoisProd=datas.find(x=>x>ultProd); // 1º dia da prévia depois do fim da produção (prévia pula o recesso)
  let diaPos=isoAdd(ultProd,1);while(wday(diaPos)===0||wday(diaPos)===6)diaPos=isoAdd(diaPos,1); // 1º dia útil de faturamento depois de 16/12
  const itens=[],fora=[];
  const entra=(o,tipo)=>{
   // 11/12/2026: clientes da lista "retirados" da Prévia só saem da projeção se o Edvaldo marcar (regra dele: entra tudo menos estoque sem cliente)
   const ret0=retirado(o.cliente);if(ret0&&cfg.respeitar_retirados){fora.push({...o,tipo,motivo:'RETIRADO DA PRÉVIA'});return}if(ret0)o={...o,retirado:true};
   let dt=o.faturaEm,motivo='';
   if(!dt||o.regra==='AGUARDA 100%'){fora.push({...o,tipo,motivo:o.regra==='AGUARDA 100%'?'AGUARDA FECHAR 100% DO PEDIDO':'SEM DATA NA PRÉVIA'});return}
   if(dt>ultimo){
    // pronto até o fim da produção, a prévia mandou para depois do recesso: fatura no 1º dia útil depois de 16/12
    if(!o.manual&&dt===depoisProd&&diaPos<=ultimo){dt=diaPos;motivo='PRONTO ATÉ '+ultProd.slice(8,10)+'/'+ultProd.slice(5,7)}
    else{fora.push({...o,tipo,motivo:o.manual?'DATA MANUAL '+dt.slice(8,10)+'/'+dt.slice(5,7):'FATURA EM '+dt.slice(8,10)+'/'+dt.slice(5,7)});return}}
   itens.push({...o,tipo,data:dt<hoje?hoje:dt,ajuste:motivo});
  };
  for(const f of r.filas)entra({cliente:f.cliente,pedido:f.pedido||'',kg:f.kg,origem:FILAS_PRONTO[f.fila]||f.fila,faturaEm:f.faturaEm,regra:f.regra,manual:!!f.faturarEm},'pronto');
  for(const l of r.linhas)if(l.total>0)entra({cliente:l.cliente,pedido:l.pedido,kg:l.total,origem:(l.ordem>=pv.nSite?'CARTEIRA DEZ. (CvC) ':'PROGRAMAÇÃO ')+l.data.slice(8,10)+'/'+l.data.slice(5,7),faturaEm:l.faturaEm,regra:l.regra,manual:!!l.faturarEm,pintado:l.pintadoKg},'produzir');
  // NF de hoje já lançada abate o pronto de hoje do mesmo cliente
  for(const [g,kg]of nfHoje){let resto=kg;for(const it of itens)if(resto>0&&it.data===hoje&&it.tipo==='pronto'&&G.get(it.cliente)===g){const t=Math.min(resto,it.kg);it.kg-=t;resto-=t;it.abatidoNF=(it.abatidoNF||0)+t}}
  // AGUARDANDO LIBERAÇÃO COMERCIAL: já produzido, depende do comercial (entra no último dia se marcado)
  const lib=(d.quadros||[]).filter(q=>q.quadro==='AGUARDANDO LIBERAÇÃO COMERCIAL'&&num(q.kg)>0).map(q=>({cliente:q.cliente,kg:num(q.kg)}));
  const libKg=lib.reduce((s,x)=>s+x.kg,0);
  if(cfg.incluir_liberacao)for(const x of lib)itens.push({cliente:x.cliente,pedido:'',kg:x.kg,origem:'AGUARDANDO LIBERAÇÃO COMERCIAL',tipo:'pronto',data:ultimo,ajuste:'DEPENDE DO COMERCIAL',liberacao:true});
  const semCli=(d.quadros||[]).filter(q=>q.quadro==='ESTOQUE SEM CLIENTE').reduce((s,q)=>s+num(q.kg),0);
  for(const it of itens){const g=G.get(it.cliente);g[it.tipo]+=it.kg}
  for(const x of fora){G.get(x.cliente).fora+=x.kg}
  const prontoKg=itens.filter(x=>x.tipo==='pronto').reduce((s,x)=>s+x.kg,0),produzirKg=itens.filter(x=>x.tipo==='produzir').reduce((s,x)=>s+x.kg,0);
  // dias do gráfico: do dia 1 ao último dia (seg-sex + qualquer dia com valor)
  const dias=[];let acc=0;
  for(let dt=mes+'-01';dt<=ultimo;dt=isoAdd(dt,1)){
   const real=dt<hoje||(fatDia[dt]&&dt>=hoje)?num(fatDia[dt]):0;
   const pr=itens.filter(x=>x.data===dt&&x.tipo==='pronto').reduce((s,x)=>s+x.kg,0),pd=itens.filter(x=>x.data===dt&&x.tipo==='produzir').reduce((s,x)=>s+x.kg,0);
   const w=wday(dt);if((w===0||w===6)&&!real&&!pr&&!pd)continue;
   acc+=real+pr+pd;dias.push({data:dt,real,pronto:pr,produzir:pd,acumulado:acc,passado:dt<hoje,hoje:dt===hoje});
  }
  const total=faturadoKg+prontoKg+produzirKg,meta=num(cfg.meta_kg);
  if(!pv.auto.fonte&&!pv.linhasProg)avisos.push('A publicação não traz a carteira de dezembro da Carga vs Capacidade e a MONTAR PROGRAMAÇÃO não tem linhas de hoje em diante: AINDA A PRODUZIR fica zerado.');
  if(pv.auto.semCap>=1)avisos.push(Math.round(pv.auto.semCap).toLocaleString('pt-BR')+' kg da carteira de dezembro não couberam nos dias com capacidade até '+ultProd.slice(8,10)+'/'+ultProd.slice(5,7)+' (Montar programação já ocupa a capacidade).');
  if(pv.avisoPint)avisos.push('Fila da pintura: '+pv.avisoPint);
  if(ultimaNF&&ultimaNF<isoAdd(hoje,-1))avisos.push('As NFs do Aureon na base vão só até '+ultimaNF.slice(8,10)+'/'+ultimaNF.slice(5,7)+' (exportação de '+String(m.exportado_em||'').replace('T',' ').slice(0,16)+'). Dias sem NF aparecem zerados até a próxima coleta.');
  // carteira com entrega até o último dia que não está programada (não entra na projeção)
  const naoProg=(r.pendentes||[]).filter(p=>p.entrega<=ultimo).reduce((s,p)=>s+p.falta,0);
  const cvc=d.resumo_diario?.capacidade?.linhas||null;
  return {mes,hoje,ultimo,ultProd,diaPos,meta,total,falta:meta-total,faturadoKg,prontoKg,produzirKg,libKg,semCli,incluirLib:!!cfg.incluir_liberacao,
   descontaDev:!!cfg.descontar_devolucoes,devolucoesKg:devol.reduce((s,n)=>s+num(n.kg),0),cancelamentosKg:cancel.reduce((s,n)=>s+num(n.kg),0),devolucoes:devol,cancelamentos:cancel,
   ultimaNF,exportado:m.exportado_em||'',dias,itens,fora,foraKg:fora.reduce((s,x)=>s+x.kg,0),naoProgramadoKg:naoProg,
   clientes:G.lista.filter(g=>Math.abs(g.fat)+g.pronto+g.produzir+g.fora>0.5).map(g=>({cliente:g.nome,fat:g.fat,pronto:g.pronto,produzir:g.produzir,total:g.fat+g.pronto+g.produzir,fora:g.fora,dev:g.dev})).sort((a,b)=>b.total-a.total),
   retirados:ret,retiradosKg:itens.filter(x=>x.retirado).reduce((s,x)=>s+x.kg,0),respeitaRet:!!cfg.respeitar_retirados,
   cvc,avisos,linhasProg:pv.linhasProg,autoKg:pv.auto.kg,autoFonte:pv.auto.fonte,notas:notas.length};
 }

 /* Validação e gravação (chamada por centralViews.action). */
 function aplicar(next,body){
  const meta=Number(body.meta_kg),ult=String(body.ultimo_dia||'');
  if(!Number.isFinite(meta)||meta<=0||meta>5e6)throw Error('Meta inválida: informe em toneladas, maior que zero.');
  const t=new Date(ult+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(ult)||Number.isNaN(+t)||t.toISOString().slice(0,10)!==ult)throw Error('Último dia de faturamento inválido.');
  const ant=next._gestao.projecaoMes||{};
  next._gestao.projecaoMes={meta_kg:Math.round(meta),ultimo_dia:ult,ultimo_producao:ant.ultimo_producao||PADRAO.ultimo_producao,descontar_devolucoes:body.descontar_devolucoes===true,respeitar_retirados:body.respeitar_retirados===true,incluir_liberacao:body.incluir_liberacao!==false,em:new Date().toISOString()};
  return 'Projeção do mês: meta '+Math.round(meta/1000)+' t · fatura até '+ult.slice(8,10)+'/'+ult.slice(5,7)+(body.descontar_devolucoes===true?' · desconta devoluções':'')+(body.incluir_liberacao===false?' · sem aguardando liberação':'')+(body.respeitar_retirados===true?' · sem os clientes retirados da Prévia':'');
 }

 /* ---------- tela ---------- */
 const CSS=`.pjm{--ink:#1B2430;--sub:#5A6472;--line:#D5DBE3;--bg:#F4F6F9;--fat:#2E7D4F;--pro:#7A5AA8;--prd:#B7791F;--bad:#B42318;--badbg:#FDECEA;--ok:#1E7B34;--okbg:#E7F4EA;color:var(--ink);font-family:"Segoe UI",Calibri,Arial,sans-serif;font-size:13px;display:flex;flex-direction:column;gap:12px}
.pjm *{box-sizing:border-box}.pjm .tt{background:#1B2430;color:#fff;border-radius:6px;padding:12px 16px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px 16px;align-items:flex-end}.pjm .tt h2{margin:0;font-size:20px;letter-spacing:.4px}.pjm .tt p{margin:2px 0 0;font-size:12px;color:#C9D1DC}
.pjm .kp{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}.pjm .k{background:#fff;border:1px solid var(--line);border-left:6px solid var(--c);border-radius:6px;padding:10px 12px}.pjm .k span{display:block;font-size:11px;font-weight:700;color:var(--sub);letter-spacing:.3px}.pjm .k b{display:block;font-size:28px;line-height:1.15;font-variant-numeric:tabular-nums}.pjm .k small{color:var(--sub);font-size:11px}
.pjm .k.tot{--c:#1B2430;background:#F1F3F6}.pjm .k.meta.ok{--c:var(--ok);background:var(--okbg)}.pjm .k.meta.bad{--c:var(--bad);background:var(--badbg)}
.pjm .bar{height:22px;display:flex;border-radius:4px;overflow:hidden;background:#E6EAF0;position:relative}.pjm .bar i{display:block;height:100%}.pjm .bar i+i{border-left:2px solid #fff}.pjm .bar .mt{position:absolute;top:-3px;bottom:-3px;border-left:2px dashed var(--bad)}
.pjm .box{background:#fff;border:1px solid var(--line);border-radius:6px;padding:10px 12px}.pjm .box h3{margin:0 0 8px;font-size:13px;letter-spacing:.3px}
.pjm .leg{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:12px;color:var(--sub)}.pjm .leg i{display:inline-block;width:12px;height:12px;border-radius:2px;margin-right:5px;vertical-align:-1px}
.pjm svg text{font-family:inherit}.pjm .tip{position:fixed;pointer-events:none;background:#1B2430;color:#fff;font-size:12px;padding:6px 9px;border-radius:4px;line-height:1.45;z-index:50;display:none;white-space:nowrap}
.pjm table{border-collapse:collapse;width:100%;font-size:12px}.pjm th{background:var(--bg);color:var(--sub);font-size:11px;text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}.pjm td{padding:5px 8px;border-bottom:1px solid #EEF1F5;font-variant-numeric:tabular-nums}.pjm td.n,.pjm th.n{text-align:right}.pjm tfoot td{font-weight:700;background:var(--bg)}.pjm .tw{overflow-x:auto}
.pjm .av{padding:7px 10px;background:#FFF4E0;border-left:4px solid #B7791F;border-radius:4px;font-size:12px}.pjm .note{font-size:12px;color:var(--sub);line-height:1.5}.pjm details>summary{cursor:pointer;font-weight:700;font-size:13px;padding:4px 0}
.pjm form.cfg{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:flex-end}.pjm form.cfg label{display:flex;flex-direction:column;font-size:11px;color:var(--sub);gap:3px}.pjm form.cfg label.ck{flex-direction:row;align-items:center;gap:6px;font-size:12px;color:var(--ink)}.pjm form.cfg input[type=number],.pjm form.cfg input[type=date]{font:inherit;padding:5px 7px;border:1px solid #B8C4D3;border-radius:4px;width:130px}.pjm form.cfg button{font:inherit;font-weight:700;padding:7px 14px;border-radius:4px;border:0;background:#0F766E;color:#fff;cursor:pointer}
.pjm .pill{display:inline-block;font-size:10px;font-weight:700;padding:1px 6px;border-radius:3px;background:#EEF1F5;color:var(--sub)}`;
 let estilo=false;
 function render(host,ctx,u){
  const {esc,save}=u,d=ctx.data,owner=ctx.owner;
  if(!estilo){const s=document.createElement('style');s.textContent=CSS;document.head.append(s);estilo=true}
  const cfg={...PADRAO,...(d._gestao?.projecaoMes||{})};
  let p;try{p=projetar(d,cfg)}catch(e){host.insertAdjacentHTML('beforeend','<p class="cv-error">Não foi possível calcular a projeção: '+esc(e.message)+'</p>');return}
  const t=kg=>(Math.round(num(kg)/100)/10).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' t';
  const k=x=>Math.round(num(x)).toLocaleString('pt-BR');
  const br=s=>s?s.slice(8,10)+'/'+s.slice(5,7):'';
  const wd=s=>['dom','seg','ter','qua','qui','sex','sáb'][wday(s)]+' '+br(s);
  const nomeMes=new Date(p.mes+'-15T12:00:00Z').toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).toUpperCase();
  const pct=x=>p.meta>0?Math.round(100*x/p.meta)+'%':'';
  let h='<div class="pjm"><div class="tt"><div><h2>PROJEÇÃO DE FECHAMENTO DO MÊS — '+esc(nomeMes)+'</h2><p>Faturamento em kg · já faturado + pronto para faturar + ainda a produzir, com faturamento até '+esc(wd(p.ultimo))+' (fábrica produz até '+esc(br(p.ultProd))+')</p></div><p>NFs até '+esc(br(p.ultimaNF)||'—')+' · Aureon '+esc(String(p.exportado).replace('T',' ').slice(0,16))+'</p></div>';
  for(const a of p.avisos)h+='<div class="av">'+esc(a)+'</div>';
  const atinge=p.total>=p.meta;
  h+='<div class="kp"><div class="k" style="--c:var(--fat)"><span>JÁ FATURADO NO MÊS</span><b>'+t(p.faturadoKg)+'</b><small>'+k(p.faturadoKg)+' kg · '+pct(p.faturadoKg)+' da meta</small></div>'
   +'<div class="k" style="--c:var(--pro)"><span>PRONTO PARA FATURAR</span><b>'+t(p.prontoKg)+'</b><small>'+k(p.prontoKg)+' kg · filas da Visão Geral'+(p.incluirLib&&p.libKg?' + liberação comercial':'')+'</small></div>'
   +'<div class="k" style="--c:var(--prd)"><span>AINDA A PRODUZIR E FATURAR</span><b>'+t(p.produzirKg)+'</b><small>'+k(p.produzirKg)+' kg · carteira de dezembro até '+esc(br(p.ultProd))+'</small></div>'
   +'<div class="k tot"><span>PROJEÇÃO DO MÊS</span><b>'+t(p.total)+'</b><small>'+k(p.total)+' kg · '+pct(p.total)+' da meta</small></div>'
   +'<div class="k meta '+(atinge?'ok':'bad')+'"><span>META '+t(p.meta)+' · '+(atinge?'EXCEDE':'FALTA')+'</span><b>'+(atinge?'+':'−')+t(Math.abs(p.falta))+'</b><small>'+(atinge?'✔ projeção acima da meta':'✕ projeção abaixo da meta')+'</small></div></div>';
  // barra empilhada × meta
  const esc100=Math.max(p.meta,p.total)*1.04||1,w=x=>(100*Math.max(0,x)/esc100).toFixed(2)+'%';
  h+='<div class="box"><div class="bar" role="img" aria-label="Projeção '+t(p.total)+' contra meta '+t(p.meta)+'"><i style="width:'+w(p.faturadoKg)+';background:var(--fat)" title="Já faturado '+k(p.faturadoKg)+' kg"></i><i style="width:'+w(p.prontoKg)+';background:var(--pro)" title="Pronto '+k(p.prontoKg)+' kg"></i><i style="width:'+w(p.produzirKg)+';background:var(--prd)" title="A produzir '+k(p.produzirKg)+' kg"></i><span class="mt" style="left:'+w(p.meta)+'" title="Meta '+k(p.meta)+' kg"></span></div>'
   +'<div class="leg" style="margin-top:6px"><span><i style="background:var(--fat)"></i>Já faturado</span><span><i style="background:var(--pro)"></i>Pronto para faturar</span><span><i style="background:var(--prd)"></i>Ainda a produzir</span><span><i style="background:none;border-left:2px dashed var(--bad);border-radius:0"></i>Meta '+t(p.meta)+'</span></div></div>';
  // gráfico por dia
  h+='<div class="box"><h3>FATURAMENTO POR DIA E ACUMULADO</h3>'+grafico(p,esc,k,t,wd)+'</div>';
  // tabela por dia
  h+='<details class="box"><summary>TABELA POR DIA</summary><div class="tw"><table><thead><tr><th>Dia</th><th class="n">Faturado kg</th><th class="n">Pronto kg</th><th class="n">A produzir kg</th><th class="n">Acumulado kg</th><th class="n">% da meta</th></tr></thead><tbody>'
   +p.dias.map(x=>'<tr><td>'+esc(wd(x.data))+(x.hoje?' <span class="pill">HOJE</span>':'')+'</td><td class="n">'+(x.real?k(x.real):'')+'</td><td class="n">'+(x.pronto?k(x.pronto):'')+'</td><td class="n">'+(x.produzir?k(x.produzir):'')+'</td><td class="n">'+k(x.acumulado)+'</td><td class="n">'+pct(x.acumulado)+'</td></tr>').join('')+'</tbody></table></div></details>';
  // por cliente
  const cs=p.clientes,sm=f=>cs.reduce((s,x)=>s+x[f],0);
  h+='<div class="box"><h3>DETALHE POR CLIENTE</h3><div class="tw"><table><thead><tr><th>Cliente</th><th class="n">Já faturado</th><th class="n">Pronto</th><th class="n">A produzir</th><th class="n">Projeção do mês</th><th class="n">Fica p/ depois</th></tr></thead><tbody>'
   +cs.map((x,i)=>'<tr'+(i>=25?' class="pj-mais" hidden':'')+'><td>'+esc(x.cliente)+'</td><td class="n">'+(Math.abs(x.fat)>0.5?k(x.fat):'')+'</td><td class="n">'+(x.pronto>0.5?k(x.pronto):'')+'</td><td class="n">'+(x.produzir>0.5?k(x.produzir):'')+'</td><td class="n"><b>'+k(x.total)+'</b></td><td class="n">'+(x.fora>0.5?k(x.fora):'')+'</td></tr>').join('')
   +(cs.length>25?'<tr><td colspan="6"><button type="button" id="pj-mais" style="font:inherit;font-size:12px;border:1px solid #B8C4D3;background:#fff;border-radius:4px;padding:3px 10px;cursor:pointer">MOSTRAR OS OUTROS '+(cs.length-25)+' CLIENTES</button></td></tr>':'')+'</tbody><tfoot><tr><td>TOTAL</td><td class="n">'+k(sm('fat'))+'</td><td class="n">'+k(sm('pronto'))+'</td><td class="n">'+k(sm('produzir'))+'</td><td class="n">'+k(sm('total'))+'</td><td class="n">'+k(sm('fora'))+'</td></tr></tfoot></table></div></div>';
  // o que fica para depois e itens da projeção
  const linhaIt=x=>'<tr><td>'+esc(x.cliente)+'</td><td>'+esc(x.pedido)+'</td><td>'+esc(x.origem)+'</td><td>'+esc(x.data?wd(x.data):x.motivo||'')+(x.ajuste?' <span class="pill">'+esc(x.ajuste)+'</span>':'')+(x.retirado?' <span class="pill">RETIRADO DA PRÉVIA</span>':'')+(x.abatidoNF?' <span class="pill">NF de hoje −'+k(x.abatidoNF)+' kg</span>':'')+'</td><td class="n">'+k(x.kg)+'</td></tr>';
  const ord=(a,b)=>(a.data||'').localeCompare(b.data||'')||b.kg-a.kg;
  h+='<details class="box"><summary>O QUE ENTRA NA PROJEÇÃO ('+p.itens.filter(x=>x.kg>=0.5).length+' linhas)</summary><div class="tw"><table><thead><tr><th>Cliente</th><th>Pedido</th><th>Origem</th><th>Fatura</th><th class="n">kg</th></tr></thead><tbody>'+p.itens.filter(x=>x.kg>=0.5).sort(ord).map(linhaIt).join('')+'</tbody></table></div></details>';
  h+='<details class="box"><summary>FICA PARA DEPOIS DE '+esc(br(p.ultimo))+' · '+t(p.foraKg)+'</summary><p class="note">Material já produzido ou programado que, pelas regras da prévia (pedido 100%, cliente junto, data manual, fila da pintura), não fatura até o último dia.</p><div class="tw"><table><thead><tr><th>Cliente</th><th>Pedido</th><th>Origem</th><th>Motivo</th><th class="n">kg</th></tr></thead><tbody>'+p.fora.sort((a,b)=>b.kg-a.kg).map(x=>linhaIt({...x,data:null})).join('')+'</tbody></table></div></details>';
  // como foi calculado
  const cv=p.cvc,cvt=cv?['P7','P4','Pintura'].filter(x=>cv[x]).map(x=>x+': cabe '+t(cv[x].cabe)+' de '+t(cv[x].carga)+(num(cv[x].nao_cabe)>0.5?' (não cabe '+t(cv[x].nao_cabe)+')':'')).join(' · '):'';
  h+='<details class="box"><summary>COMO A PROJEÇÃO É CALCULADA</summary><div class="note"><p><b>Já faturado</b>: NFs do Aureon de '+esc(nomeMes.toLowerCase())+' ('+p.notas+' linhas). Cancelamento/reemissão (linha negativa com número da nossa sequência) desconta '+k(-p.cancelamentosKg)+' kg. '
   +'Devoluções de cliente ('+p.devolucoes.length+' NF, '+k(-p.devolucoesKg)+' kg) '+(p.descontaDev?'<b>estão descontadas</b>.':'<b>não estão descontadas</b>.')+' NFs marcadas para ignorar no Materiais faturados ficam fora.</p>'
   +'<p><b>Pronto para faturar</b>: quadros da Visão Geral publicada, já com as edições do site: FATURAMENTO PREVISTO, EMBALADO EM ESTOQUE, FILA DE EMBALAGEM e FILA DE PINTURA'+(p.incluirLib?', mais AGUARDANDO LIBERAÇÃO COMERCIAL ('+t(p.libKg)+', lançado no último dia porque depende do comercial)':' (AGUARDANDO LIBERAÇÃO COMERCIAL '+t(p.libKg)+' fora, por escolha)')+'. ESTOQUE SEM CLIENTE ('+t(p.semCli)+') não entra. Clientes que estão na lista RETIRADOS da Prévia de faturamento ('+esc((p.retirados||[]).join(', ')||'nenhum')+') '+(p.respeitaRet?'<b>estão fora</b> da projeção.':'<b>entram</b> ('+t(p.retiradosKg)+'), porque a regra é contar tudo menos estoque sem cliente; marque a caixa abaixo para tirá-los.')+' Cada material só aparece uma vez. A data de cada um é a da PRÉVIA DE FATURAMENTO (pintura pela FILA DA PINTURA, cliente junto, pedido 100%, datas manuais).</p>'
   +'<p><b>Ainda a produzir</b>: carteira de DEZEMBRO da Carga vs Capacidade (mesma da aba Ferramentas por prensa, já sem o que vai para janeiro). O que está lançado na MONTAR PROGRAMAÇÃO ('+p.linhasProg+' linhas) vale como está; o resto da carteira de dezembro ('+t(p.autoKg)+') entra nos dias com capacidade até '+esc(br(p.ultProd))+', na ordem de entrega do PCP. A prévia decide o dia de faturar (pintura, pedido 100%, cliente junto) até '+esc(br(p.ultimo))+'. O que fica pronto até '+esc(br(p.ultProd))+' e a prévia jogaria para depois do recesso fatura em '+esc(wd(p.diaPos))+'. '+(p.naoProgramadoKg>0.5?'Outros <b>'+t(p.naoProgramadoKg)+'</b> de pedidos com entrega até '+esc(br(p.ultimo))+' ficaram para janeiro na Carga vs Capacidade (pintura sem espaço até '+esc(br(p.ultProd))+' ou limite de dezembro por cliente) e não entram.':'')+'</p>'
   +(cvt?'<p><b>Conferência com a Carga vs Capacidade</b> (kg/h real e turnos a rodar até '+esc(br(p.ultProd))+'): '+esc(cvt)+'.</p>':'')+'</div></details>';
  // configuração
  if(owner){
   h+='<div class="box"><h3>META E PARÂMETROS</h3><form class="cfg" id="pj-cfg"><label>Meta do mês (t)<input type="number" name="meta" min="1" step="0.1" value="'+(p.meta/1000)+'" required></label><label>Fatura até<input type="date" name="ultimo" value="'+esc(p.ultimo)+'" required></label><label class="ck"><input type="checkbox" name="lib"'+(p.incluirLib?' checked':'')+'>Contar AGUARDANDO LIBERAÇÃO COMERCIAL</label><label class="ck"><input type="checkbox" name="ret"'+(p.respeitaRet?' checked':'')+'>Tirar os clientes retirados da Prévia</label><label class="ck"><input type="checkbox" name="dev"'+(p.descontaDev?' checked':'')+'>Descontar devoluções</label><button>SALVAR E PUBLICAR</button></form><p class="note">Vale para todos que consultam a Central. Não altera NF, carteira nem programação.</p></div>';
  }else h+='<p class="note">Meta e parâmetros são definidos pelo Edvaldo.</p>';
  h+='<div class="tip" id="pj-tip"></div></div>';
  host.insertAdjacentHTML('beforeend',h);
  // tooltip do gráfico
  const tip=host.querySelector('#pj-tip');
  host.querySelectorAll('[data-pj-dia]').forEach(el=>{const x=p.dias[Number(el.dataset.pjDia)];
   el.addEventListener('mousemove',e=>{tip.innerHTML='<b>'+esc(wd(x.data))+'</b><br>'+(x.real?'Faturado: '+k(x.real)+' kg<br>':'')+(x.pronto?'Pronto: '+k(x.pronto)+' kg<br>':'')+(x.produzir?'A produzir: '+k(x.produzir)+' kg<br>':'')+'Acumulado: '+k(x.acumulado)+' kg ('+pct(x.acumulado)+')';tip.style.display='block';tip.style.left=Math.min(e.clientX+14,innerWidth-230)+'px';tip.style.top=(e.clientY+14)+'px'});
   el.addEventListener('mouseleave',()=>{tip.style.display='none'})});
  host.querySelector('#pj-mais')?.addEventListener('click',e=>{host.querySelectorAll('.pj-mais').forEach(r=>r.hidden=false);e.target.closest('tr').remove()});
  const f=host.querySelector('#pj-cfg');
  if(f)f.onsubmit=e=>{e.preventDefault();const meta=Number(String(f.elements.meta.value).replace(',','.'))*1000;
   save({action:'projecao_mes',meta_kg:meta,ultimo_dia:f.elements.ultimo.value,incluir_liberacao:f.elements.lib.checked,respeitar_retirados:f.elements.ret.checked,descontar_devolucoes:f.elements.dev.checked,obs:'ajuste na tela Projeção do mês'})};
 }

 /* Barras por dia (faturado no passado; pronto + a produzir no futuro) + linha do acumulado + linha da meta. Um eixo só (kg). */
 function grafico(p,esc,k,t,wd){
  const n=p.dias.length;if(!n)return '<p class="note">Sem dias no período.</p>';
  const W=Math.max(640,n*46),H=300,L=58,R=58,T=16,B=40,pw=W-L-R,ph=H-T-B;
  const maxDia=Math.max(1,...p.dias.map(x=>x.real+x.pronto+x.produzir)),maxAc=Math.max(p.meta,p.total,1)*1.05;
  // dia e acumulado em escalas diferentes não vão no mesmo eixo: barras do dia ficam no painel de baixo, acumulado no de cima
  const hA=Math.round(ph*0.58),hD=ph-hA-18,yA=v=>T+hA-hA*v/maxAc,yD=v=>T+hA+18+hD-hD*v/maxDia;
  const bw=Math.min(30,pw/n*0.62),cx=i=>L+pw*(i+0.5)/n;
  let s='<svg viewBox="0 0 '+W+' '+H+'" width="100%" style="min-width:'+Math.min(W,900)+'px;max-height:380px" role="img" aria-label="Faturamento por dia e acumulado do mês">';
  // grade recessiva
  for(const f of [0,0.25,0.5,0.75,1]){const v=maxAc*f,y=yA(v);s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" stroke="#E6EAF0"/><text x="'+(L-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="10" fill="#5A6472">'+Math.round(v/1000)+' t</text>'}
  for(const f of [0,0.5,1]){const v=maxDia*f,y=yD(v);s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" stroke="#EEF1F5"/><text x="'+(L-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="10" fill="#5A6472">'+(Math.round(v/100)/10).toLocaleString('pt-BR')+' t</text>'}
  s+='<text x="'+L+'" y="'+(T+hA+13)+'" font-size="10" font-weight="700" fill="#5A6472">POR DIA</text><text x="'+L+'" y="'+(T-4)+'" font-size="10" font-weight="700" fill="#5A6472">ACUMULADO DO MÊS</text>';
  // meta
  const ym=yA(p.meta);s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+ym+'" y2="'+ym+'" stroke="#B42318" stroke-width="2" stroke-dasharray="6 4"/><text x="'+(W-R+4)+'" y="'+(ym+4)+'" font-size="11" font-weight="700" fill="#B42318">META '+Math.round(p.meta/1000)+' t</text>';
  // barras do dia (2px de espaço entre segmentos, ponta arredondada)
  p.dias.forEach((x,i)=>{let y0=yD(0);const seg=[[x.real,'#2E7D4F'],[x.pronto,'#7A5AA8'],[x.produzir,'#B7791F']].filter(z=>z[0]>0.5);
   seg.forEach(([v,c],j)=>{const hh=Math.max(1,yD(0)-yD(v))-(j?2:0);const y=y0-hh-(j?2:0);s+='<rect x="'+(cx(i)-bw/2)+'" y="'+y+'" width="'+bw+'" height="'+hh+'" rx="'+(j===seg.length-1?3:0)+'" fill="'+c+'"/>';y0=y});
   if(x.hoje)s+='<rect x="'+(cx(i)-bw/2-3)+'" y="'+T+'" width="'+(bw+6)+'" height="'+(ph)+'" fill="none" stroke="#1B2430" stroke-dasharray="2 3" rx="3"/>';
   s+='<text x="'+cx(i)+'" y="'+(H-B+14)+'" text-anchor="middle" font-size="10" fill="'+(x.hoje?'#1B2430':'#5A6472')+'" font-weight="'+(x.hoje?700:400)+'">'+esc(x.data.slice(8,10)+'/'+x.data.slice(5,7))+'</text><text x="'+cx(i)+'" y="'+(H-B+26)+'" text-anchor="middle" font-size="9" fill="#8A94A3">'+['dom','seg','ter','qua','qui','sex','sáb'][wday(x.data)]+'</text>'});
  // acumulado: realizado (linha cheia) e projeção (tracejada)
  const pts=p.dias.map((x,i)=>[cx(i),yA(x.acumulado),x]);
  const iH=p.dias.findIndex(x=>!x.passado);const cut=iH<0?pts.length:iH;
  const path=a=>a.map((q,i)=>(i?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1)).join(' ');
  const real=pts.slice(0,cut),proj=pts.slice(Math.max(0,cut-1));
  if(real.length>1)s+='<path d="'+path(real)+'" fill="none" stroke="#1B2430" stroke-width="2"/>';
  if(proj.length>1)s+='<path d="'+path(proj)+'" fill="none" stroke="#1B2430" stroke-width="2" stroke-dasharray="5 4"/>';
  pts.forEach(q=>{s+='<circle cx="'+q[0]+'" cy="'+q[1]+'" r="4" fill="'+(q[2].passado?'#1B2430':'#fff')+'" stroke="#1B2430" stroke-width="2"/>'});
  const fim=pts[pts.length-1];s+='<text x="'+(fim[0]+8)+'" y="'+(fim[1]-8)+'" font-size="12" font-weight="700" fill="#1B2430" text-anchor="end">'+esc(t(fim[2].acumulado))+'</text>';
  // áreas de hover (maiores que a marca)
  p.dias.forEach((x,i)=>{s+='<rect data-pj-dia="'+i+'" x="'+(L+pw*i/n)+'" y="'+T+'" width="'+(pw/n)+'" height="'+ph+'" fill="transparent"/>'});
  s+='</svg>';
  return '<div class="leg"><span><i style="background:#2E7D4F"></i>Já faturado</span><span><i style="background:#7A5AA8"></i>Pronto para faturar</span><span><i style="background:#B7791F"></i>Ainda a produzir</span><span>● linha cheia = acumulado faturado · ○ tracejada = projeção</span></div><div class="tw">'+s+'</div>';
 }

 const api={projetar,aplicar,render,PADRAO};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.projecaoMes=api;
})(typeof self!=='undefined'?self:this);
