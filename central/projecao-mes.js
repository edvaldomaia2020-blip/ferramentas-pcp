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
 const PADRAO={minimo_kg:100,meta_kg:300000,ultimo_dia:'2026-12-18',ultimo_producao:'2026-12-16'}; // Edvaldo 11/12/2026: meta 300 t; fatura até 18/12; extrusão/pintura até 16/12
 // Exclusões da projeção (decisões do Edvaldo no chat em 11/12/2026). Valem só para esta aba (não mexem na Carga vs Capacidade).
 // onde: 'produzir' = sai da lista 3 · 'tudo' = sai das listas 2 e 3 (o já faturado real fica) · 'liberacao' = o pronto do cliente vai para AGUARDANDO LIBERAÇÃO COMERCIAL.
 // Ferramenta sem cliente: o pedido inteiro que tem a ferramenta sai da produção. Cliente + ferramenta: só os kg daquela ferramenta.
 const EXCLUSOES_PADRAO=[
  {cliente:'VEPAN',onde:'liberacao',obs:'foi para aguardando liberação comercial'},
  {ferramenta:'ETR-001',onde:'produzir',obs:'ferramenta quebrou: pedidos não serão feitos'},
  {cliente:'ECOLOGICO',onde:'produzir',obs:'não tem mais nada para produzir'},
  {cliente:'JIANPING',onde:'tudo',obs:'fica para o ano que vem'},
  {cliente:'PRONTO ALUMINIO',ferramenta:'E90-053',onde:'produzir',obs:'não podemos contar com a ferramenta este ano'},
  {cliente:'RODOWESSLER',onde:'produzir',obs:'não considerar este ano'},
  {cliente:'NEO FORMAS',onde:'tudo',obs:'desconsiderar este ano'},
  {cliente:'MGM',onde:'sem_pintura',obs:'combinado com a diretoria: fatura este ano mesmo sem pintar (todo o pedido a produzir)'}];
 const chaveRegra=r=>[nm(r.cliente||''),nmF(r.ferramenta||''),r.onde].join('|');
 const nmF=x=>up(x).replace(/[^A-Z0-9]/g,'');
 const cliRegra=(r,c)=>!!r.cliente&&(mesmoNome(r.cliente,c)||nm(c).includes(nm(r.cliente)));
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
  const regras=exclusoes(d);
  const auto=programacaoCvC(d,ini,progSite,regras);
  const manual={...D,inicio:ini,programacao:[...progSite,...auto.linhas],programacaoAnterior:D.programacao.filter(x=>x.dia<ini)};
  const input=P.daPublicacao(d,manual);let r=P.calcular(input),avisoPint=null;
  if(root.pinturaFila){try{const pf=root.pinturaFila.montar(d,input,r,manual);input.pintura={fim:pf.fim,porDia:pf.porDia};
   const tf=pf.tirar||{fila:{},embalagem:{}};input.filas=input.filas.map(f=>{const t=f.fila==='PINTURA'?tf.fila[f.cliente]:f.fila==='EMBALAGEM'&&f.pintado?tf.embalagem[f.cliente]:0;return t?{...f,kg:f.kg-t}:f}).filter(f=>f.kg>=1);
   r=P.calcular(input)}catch(e){avisoPint=e.message}}
  return {input,r,manual,avisoPint,linhasProg:progSite.length,nSite:progSite.length,auto,regras};
 }

 /* Linhas automáticas a partir da carteira de dezembro publicada (capacidade.ferramentas_mes.dez = carga até 16/12 da Carga vs Capacidade).
    Por pedido e prensa: kg de dezembro − kg já lançado na Montar programação de hoje em diante. Distribui pela capacidade do dia
    (cap_data da CvC, menos o que a Montar programação já usa no dia), na ordem de entrega do PCP. */
 // lista gravada no site + decisões padrão novas que ainda não estão nela (e que o Edvaldo não tirou)
 function exclusoes(d){const g=d._gestao?.projecaoMes||{},x=g.exclusoes,rem=new Set(g.exclusoesRemovidas||[]);
  const base=Array.isArray(x)?x.slice():EXCLUSOES_PADRAO.slice();const tem=new Set(base.map(chaveRegra));
  for(const r of EXCLUSOES_PADRAO)if(!tem.has(chaveRegra(r))&&!rem.has(chaveRegra(r)))base.push(r);
  return base.map((r,i)=>({...r,i,kg:0}))}
 function programacaoCvC(d,ini,progSite,regras){
  regras=regras||[];
  const cap=d.resumo_diario?.capacidade,dez=cap?.ferramentas_mes?.dez,cd=cap?.cap_data||{};
  if(!dez)return {linhas:[],kg:0,semCap:0,fonte:null};
  const site=new Map();for(const x of progSite){const k=String(x.pedido).trim(),o=site.get(k)||{P7:0,P4:0};o.P7+=num(x.p7);o.P4+=num(x.p4);site.set(k,o)}
  const usadoDia={P7:{},P4:{}};for(const x of progSite){const dt=String(x.dia);usadoDia.P7[dt]=(usadoDia.P7[dt]||0)+num(x.p7);usadoDia.P4[dt]=(usadoDia.P4[dt]||0)+num(x.p4)}
  const linhas=[];let kg=0,semCap=0;
  // pedidos que têm ferramenta excluída (regra de ferramenta sem cliente): o pedido inteiro sai
  const pedFerr=new Map();for(const pr of ['P7','P4'])for(const it of dez[pr]?.itens||[])for(const l of it.lista||[]){const k=String(l.pedido).trim();const s=pedFerr.get(k)||new Set();s.add(nmF(it.ferramenta));pedFerr.set(k,s)}
  const regraDe=(it,l)=>regras.find(r=>(r.onde==='produzir'||r.onde==='tudo')&&(r.ferramenta?(r.cliente?cliRegra(r,l.cliente)&&nmF(r.ferramenta)===nmF(it.ferramenta):pedFerr.get(String(l.pedido).trim())?.has(nmF(r.ferramenta))):cliRegra(r,l.cliente)));
  for(const pr of ['P7','P4']){
   const ped=new Map();
   for(const it of dez[pr]?.itens||[])for(const l of it.lista||[]){const rg=regraDe(it,l);if(rg){rg.kg+=num(l.kg);continue}const k=String(l.pedido).trim();const o=ped.get(k)||{pedido:k,kg:0,ent:'9'};o.kg+=num(l.kg);const e=String(l.entrega_pcp||l.entrega||'9');if(e<o.ent)o.ent=e;ped.set(k,o)}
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
  for(const n of nfs){const kg=num(n.kg),dt=String(n.data).slice(0,10);if(dt>=hoje)continue; // 11/12/2026 (Edvaldo): já faturado = Aureon até ontem
   if(kg>0){fatDia[dt]=(fatDia[dt]||0)+kg;G.get(n.cliente).fat+=kg;notas.push(n);continue}
   const nn=notaNum(n.nota);
   if(Number.isFinite(nn)&&nn>=lo&&nn<=hi){fatDia[dt]=(fatDia[dt]||0)+kg;G.get(n.cliente).fat+=kg;cancel.push(n)}
   else{devol.push(n);G.get(n.cliente).dev+=kg;if(cfg.descontar_devolucoes){fatDia[dt]=(fatDia[dt]||0)+kg;G.get(n.cliente).fat+=kg}}}
  const faturadoKg=Object.values(fatDia).reduce((s,v)=>s+v,0);
  const ultimaNF=nfs.reduce((x,n)=>String(n.data).slice(0,10)>x?String(n.data).slice(0,10):x,'');
  // NF de hoje (ou depois) já na base: abate do que a projeção põe hoje para o mesmo cliente (nunca conta duas vezes)
  const nfHoje=new Map(); // NF de hoje não conta no faturado (só até ontem), então o pronto de hoje fica inteiro
  // 2) e 3) PRONTO e A PRODUZIR pela prévia
  const pv=previa(d,hoje),r=pv.r,ret=(pv.manual.retirados||[]).filter(x=>up(x));
  const retirado=c=>ret.length>0&&ret.some(x=>up(c).includes(up(x)));
  const datas=r.dias.map(x=>x.data);
  const depoisProd=datas.find(x=>x>ultProd); // 1º dia da prévia depois do fim da produção (prévia pula o recesso)
  let diaPos=isoAdd(ultProd,1);while(wday(diaPos)===0||wday(diaPos)===6)diaPos=isoAdd(diaPos,1); // 1º dia útil de faturamento depois de 16/12
  const itens=[],fora=[];
  const entra=(o,tipo)=>{
   // 11/12/2026: clientes da lista "retirados" da Prévia só saem da projeção se o Edvaldo marcar (regra dele: entra tudo menos estoque sem cliente)
   const rg=pv.regras.find(r=>!r.ferramenta&&cliRegra(r,o.cliente)&&(r.onde==='tudo'||(r.onde==='produzir'&&tipo==='produzir')));
   if(rg){rg.kg+=o.kg;return}
   const rl=tipo==='pronto'&&pv.regras.find(r=>r.onde==='liberacao'&&cliRegra(r,o.cliente));
   if(rl){if(!cfg.incluir_liberacao){rl.kg+=o.kg;return}rl.kg+=o.kg;itens.push({...o,tipo,data:ultimo,origem:o.origem+' → LIBERAÇÃO COMERCIAL',liberacao:true});return}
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
  for(const l of r.linhas)if(l.total>0)entra({cliente:l.cliente,pedido:l.pedido,kg:l.total,origem:(l.ordem>=pv.nSite?'CARTEIRA DEZ. (CvC) ':'PROGRAMAÇÃO ')+l.data.slice(8,10)+'/'+l.data.slice(5,7),faturaEm:l.faturaEm,regra:l.regra,manual:!!l.faturarEm,pintado:l.pintadoKg,prod:l.data},'produzir');
  // NF de hoje já lançada abate o pronto de hoje do mesmo cliente
  for(const [g,kg]of nfHoje){let resto=kg;for(const it of itens)if(resto>0&&it.data===hoje&&it.tipo==='pronto'&&G.get(it.cliente)===g){const t=Math.min(resto,it.kg);it.kg-=t;resto-=t;it.abatidoNF=(it.abatidoNF||0)+t}}
  // AGUARDANDO LIBERAÇÃO COMERCIAL: já produzido, depende do comercial (entra no último dia se marcado)
  const lib=(d.quadros||[]).filter(q=>q.quadro==='AGUARDANDO LIBERAÇÃO COMERCIAL'&&num(q.kg)>0).map(q=>({cliente:q.cliente,kg:num(q.kg)}));
  const libKg=lib.reduce((s,x)=>s+x.kg,0);
  if(cfg.incluir_liberacao)for(const x of lib)if(!pv.regras.some(r=>r.onde==='tudo'&&!r.ferramenta&&cliRegra(r,x.cliente)))itens.push({cliente:x.cliente,pedido:'',kg:x.kg,origem:'AGUARDANDO LIBERAÇÃO COMERCIAL',tipo:'pronto',data:ultimo,ajuste:'DEPENDE DO COMERCIAL',liberacao:true});
  const semCli=(d.quadros||[]).filter(q=>q.quadro==='ESTOQUE SEM CLIENTE').reduce((s,q)=>s+num(q.kg),0);
  // 11/12/2026 (Edvaldo, combinado com a diretoria): cliente "fatura sem pintura" (MGM) conta TODO o pedido a produzir,
  // mesmo o que a pintura não comporta até 16/12, e não espera fechar 100%: fatura até o último dia.
  for(const rg of pv.regras.filter(r=>r.onde==='sem_pintura'&&r.cliente)){
   for(let i=fora.length-1;i>=0;i--){const x=fora[i];if(x.tipo==='produzir'&&cliRegra(rg,x.cliente)){fora.splice(i,1);itens.push({...x,data:x.faturaEm&&x.faturaEm<=ultimo?x.faturaEm:diaPos,ajuste:'SEM PINTURA (DIRETORIA)'});rg.kg+=x.kg}}
   const cart=new Map();for(const c of pv.input.carteira||[])if(cliRegra(rg,c.cliente)){const k=String(c.pedido).trim();const o=cart.get(k)||{cliente:c.cliente,kg:0};o.kg+=num(c.kg);cart.set(k,o)}
   const ja=new Map();for(const x of itens)if(x.tipo==='produzir'&&cliRegra(rg,x.cliente)){const k=String(x.pedido).trim();ja.set(k,(ja.get(k)||0)+x.kg)}
   for(const [ped,o]of cart){const resto=o.kg-(ja.get(ped)||0);if(resto>=1){itens.push({cliente:o.cliente,pedido:ped,kg:resto,origem:'CARTEIRA (fora da CvC) — SEM PINTURA',tipo:'produzir',data:diaPos<=ultimo?diaPos:ultimo,ajuste:'SEM PINTURA (DIRETORIA)',prod:null});rg.kg+=resto;rg.extra=(rg.extra||0)+resto}}
   if(rg.extra>=1){const cv=d.resumo_diario?.capacidade?.linhas||{},livre=['P7','P4'].reduce((s,k)=>s+Math.max(0,num(cv[k]?.cap)-num(cv[k]?.carga)),0);
    avisos.push(rg.cliente+' sem pintura: '+Math.round(rg.extra).toLocaleString('pt-BR')+' kg a produzir além da carga de dezembro da Carga vs Capacidade (espaço livre de extrusão até '+ultProd.slice(8,10)+'/'+ultProd.slice(5,7)+': '+Math.round(livre).toLocaleString('pt-BR')+' kg).')}
  }
  // 11/12/2026 (Edvaldo): pedido pequeno (≤ minimo_kg, padrão 100 kg) não faz sentido contar: sai das listas 2 e 3 e do total.
  // Soma por tipo + cliente + pedido (fila sem pedido soma por cliente). Já faturado nunca sai.
  const minimo=Math.max(0,num(cfg.minimo_kg)),pequenos=[];
  if(minimo>0){const gk=it=>it.tipo+'|'+G.get(it.cliente).nome+'|'+String(it.pedido||'').trim()+'|'+(it.liberacao?'L':''),soma=new Map();
   for(const it of itens)soma.set(gk(it),(soma.get(gk(it))||0)+it.kg);
   for(let i=itens.length-1;i>=0;i--){const it=itens[i],tot=soma.get(gk(it));if(tot>0&&tot<=minimo){pequenos.push(it);itens.splice(i,1);const rs=it.ajuste==='SEM PINTURA (DIRETORIA)'&&pv.regras.find(r=>r.onde==='sem_pintura'&&cliRegra(r,it.cliente));if(rs)rs.kg-=it.kg}}}
  const pequenosKg=pequenos.reduce((s,x)=>s+x.kg,0);
  for(const it of itens){const g=G.get(it.cliente);g[it.tipo]+=it.kg}
  for(const x of fora){G.get(x.cliente).fora+=x.kg}
  const prontoKg=itens.filter(x=>x.tipo==='pronto').reduce((s,x)=>s+x.kg,0),produzirKg=itens.filter(x=>x.tipo==='produzir').reduce((s,x)=>s+x.kg,0);
  // dias do gráfico: do dia 1 ao último dia (seg-sex + qualquer dia com valor)
  const dias=[];let acc=0;
  for(let dt=mes+'-01';dt<=ultimo;dt=isoAdd(dt,1)){
   const real=dt<hoje?num(fatDia[dt]):0;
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
   regras:pv.regras,minimo,pequenos,pequenosKg,libKg:libKg+pv.regras.filter(r=>r.onde==='liberacao').reduce((s,r)=>s+r.kg,0),
   retirados:ret,retiradosKg:itens.filter(x=>x.retirado).reduce((s,x)=>s+x.kg,0),respeitaRet:!!cfg.respeitar_retirados,
   notasLista:[...notas,...cancel,...(cfg.descontar_devolucoes?devol:[])].filter(n=>String(n.data).slice(0,10)<hoje),
   cvc,avisos,linhasProg:pv.linhasProg,autoKg:pv.auto.kg,autoFonte:pv.auto.fonte,notas:notas.length};
 }

 /* Validação e gravação (chamada por centralViews.action). */
 function aplicar(next,body){
  const meta=Number(body.meta_kg),ult=String(body.ultimo_dia||'');
  if(!Number.isFinite(meta)||meta<=0||meta>5e6)throw Error('Meta inválida: informe em toneladas, maior que zero.');
  const t=new Date(ult+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(ult)||Number.isNaN(+t)||t.toISOString().slice(0,10)!==ult)throw Error('Último dia de faturamento inválido.');
  const ant=next._gestao.projecaoMes||{};
  let exc=ant.exclusoes;
  if(body.exclusoes!==undefined){if(!Array.isArray(body.exclusoes)||body.exclusoes.length>200)throw Error('Lista de exclusões inválida.');
   exc=body.exclusoes.map((r,i)=>{const o={cliente:String(r.cliente||'').trim().toLocaleUpperCase('pt-BR'),ferramenta:String(r.ferramenta||'').trim().toLocaleUpperCase('pt-BR'),onde:String(r.onde||''),obs:String(r.obs||'').trim()};
    if(!o.cliente&&!o.ferramenta)throw Error('Exclusão '+(i+1)+': informe o cliente ou a ferramenta.');if(!['produzir','tudo','liberacao','sem_pintura'].includes(o.onde))throw Error('Exclusão '+(i+1)+': escolha onde vale.');
    if((o.onde==='liberacao'||o.onde==='sem_pintura')&&!o.cliente)throw Error('Exclusão '+(i+1)+': esta regra precisa do cliente.');if(!o.cliente)delete o.cliente;if(!o.ferramenta)delete o.ferramenta;return o})}
  const minimo=body.minimo_kg===undefined?(ant.minimo_kg??PADRAO.minimo_kg):Number(body.minimo_kg);if(!Number.isFinite(minimo)||minimo<0||minimo>5000)throw Error('Mínimo por pedido inválido: de 0 a 5.000 kg.');
  next._gestao.projecaoMes={minimo_kg:Math.round(minimo),meta_kg:Math.round(meta),ultimo_dia:ult,ultimo_producao:ant.ultimo_producao||PADRAO.ultimo_producao,descontar_devolucoes:body.descontar_devolucoes===true,respeitar_retirados:body.respeitar_retirados===true,incluir_liberacao:body.incluir_liberacao!==false,...(exc?{exclusoes:exc}:{}),...(Array.isArray(body.removidas)?{exclusoesRemovidas:[...new Set([...(ant.exclusoesRemovidas||[]),...body.removidas.map(String).slice(0,200)])]}:ant.exclusoesRemovidas?{exclusoesRemovidas:ant.exclusoesRemovidas}:{}),em:new Date().toISOString()};
  return 'Projeção do mês: meta '+Math.round(meta/1000)+' t · mínimo '+Math.round(minimo)+' kg/pedido · fatura até '+ult.slice(8,10)+'/'+ult.slice(5,7)+(body.descontar_devolucoes===true?' · desconta devoluções':'')+(body.incluir_liberacao===false?' · sem aguardando liberação':'')+(body.respeitar_retirados===true?' · sem os clientes retirados da Prévia':'')+(body.exclusoes!==undefined?' · '+exc.length+' exclusões':'');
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
.pjm details.lst{border-left:6px solid var(--c);padding:0}.pjm details.lst>summary{padding:10px 12px;font-size:14px;list-style-position:inside}.pjm details.lst>summary span{display:block;font-weight:400;font-size:12px;color:var(--sub);margin:2px 0 0 18px}.pjm details.lst[open]>summary{border-bottom:1px solid var(--line)}.pjm details.lst>.tw,.pjm details.lst>.note{margin:8px 12px}.pjm .rs{color:#8A5300}.pjm .pill.rs{background:#FFF1D6;color:#8A5300}.pjm tr.rsv td{background:#FFFAF0}.pjm button.pj-del{border:1px solid #E3B4AF;background:#fff;color:#B42318;border-radius:3px;cursor:pointer;padding:0 6px}.pjm form.cfg input:not([type]),.pjm form.cfg select{font:inherit;padding:5px 7px;border:1px solid #B8C4D3;border-radius:4px}.pjm .pill{display:inline-block;font-size:10px;font-weight:700;padding:1px 6px;border-radius:3px;background:#EEF1F5;color:var(--sub)}`;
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
  let h='<div class="pjm"><div class="tt"><div><h2>PROJEÇÃO DE FECHAMENTO DO MÊS — '+esc(nomeMes)+'</h2><p>Faturamento em kg · já faturado + em andamento pra faturar + falta produzir, com faturamento até '+esc(wd(p.ultimo))+' (fábrica produz até '+esc(br(p.ultProd))+')</p></div><p>NFs até '+esc(br(p.ultimaNF)||'—')+' · Aureon '+esc(String(p.exportado).replace('T',' ').slice(0,16))+'</p></div>';
  for(const a of p.avisos)h+='<div class="av">'+esc(a)+'</div>';
  const atinge=p.total>=p.meta;
  h+='<div class="kp"><div class="k" style="--c:var(--fat)"><span>JÁ FATURADO (AUREON ATÉ ONTEM)</span><b>'+t(p.faturadoKg)+'</b><small>'+k(p.faturadoKg)+' kg · '+pct(p.faturadoKg)+' da meta</small></div>'
   +'<div class="k" style="--c:var(--pro)"><span>EM ANDAMENTO PRA FATURAR</span><b>'+t(p.prontoKg)+'</b><small>'+k(p.prontoKg)+' kg · filas, previsto e embalado'+(p.incluirLib&&p.libKg>=0.5?' · '+t(p.libKg)+' de liberação comercial (ressalva)':'')+'</small></div>'
   +'<div class="k" style="--c:var(--prd)"><span>FALTA PRODUZIR PRA FATURAR</span><b>'+t(p.produzirKg)+'</b><small>'+k(p.produzirKg)+' kg · pedidos da carteira de dezembro até '+esc(br(p.ultProd))+'</small></div>'
   +'<div class="k tot"><span>PROJEÇÃO DO MÊS</span><b>'+t(p.total)+'</b><small>'+k(p.total)+' kg · '+pct(p.total)+' da meta</small></div>'
   +'<div class="k meta '+(atinge?'ok':'bad')+'"><span>META '+t(p.meta)+' · '+(atinge?'EXCEDE':'FALTA')+'</span><b>'+(atinge?'+':'−')+t(Math.abs(p.falta))+'</b><small>'+(atinge?'✔ projeção acima da meta':'✕ projeção abaixo da meta')+'</small></div></div>';
  // barra empilhada × meta
  const esc100=Math.max(p.meta,p.total)*1.04||1,w=x=>(100*Math.max(0,x)/esc100).toFixed(2)+'%';
  h+='<div class="box"><div class="bar" role="img" aria-label="Projeção '+t(p.total)+' contra meta '+t(p.meta)+'"><i style="width:'+w(p.faturadoKg)+';background:var(--fat)" title="Já faturado '+k(p.faturadoKg)+' kg"></i><i style="width:'+w(p.prontoKg)+';background:var(--pro)" title="Pronto '+k(p.prontoKg)+' kg"></i><i style="width:'+w(p.produzirKg)+';background:var(--prd)" title="A produzir '+k(p.produzirKg)+' kg"></i><span class="mt" style="left:'+w(p.meta)+'" title="Meta '+k(p.meta)+' kg"></span></div>'
   +'<div class="leg" style="margin-top:6px"><span><i style="background:var(--fat)"></i>Já faturado</span><span><i style="background:var(--pro)"></i>Em andamento pra faturar</span><span><i style="background:var(--prd)"></i>Falta produzir</span><span><i style="background:none;border-left:2px dashed var(--bad);border-radius:0"></i>Meta '+t(p.meta)+'</span></div></div>';
  // gráfico por dia
  h+='<div class="box"><h3>FATURAMENTO POR DIA E ACUMULADO</h3>'+grafico(p,esc,k,t,wd)+'</div>';
  // 11/12/2026 (Edvaldo): só três listas recolhíveis, com o total no título
  const pedAg=(arr)=>{const m=new Map();for(const x of arr){if(x.kg<0.5)continue;const key=nm(x.cliente)+'|'+(x.pedido||'')+'|'+(x.liberacao?'L':'');const o=m.get(key)||{cliente:x.cliente,pedido:x.pedido||'',kg:0,origens:new Set(),datas:new Set(),fat:new Set(),lib:!!x.liberacao,ret:false};
   o.kg+=x.kg;o.origens.add(String(x.origem||'').replace(/ \d{2}\/\d{2}$/,''));if(x.prod)o.datas.add(x.prod);if(x.data)o.fat.add(x.data);if(x.retirado)o.ret=true;m.set(key,o)}
   return [...m.values()].sort((a,b)=>[...a.fat].sort()[0]<[...b.fat].sort()[0]?-1:[...a.fat].sort()[0]>[...b.fat].sort()[0]?1:b.kg-a.kg)};
  const datasTxt=s=>[...s].sort().map(br).join(', ');
  const tab=(heads,rows,foot)=>'<div class="tw"><table><thead><tr>'+heads.map(x=>'<th'+(x.endsWith('kg')?' class="n"':'')+'>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody>'+(foot||'')+'</table></div>';
  const foraDe=tipo=>{const f=pedAg(p.fora.filter(x=>x.tipo===tipo).map(x=>({...x,data:null})));if(!f.length)return '';const mot=new Map(p.fora.filter(x=>x.tipo===tipo).map(x=>[nm(x.cliente)+'|'+(x.pedido||''),x.motivo]));
   return '<p class="note" style="margin:8px 0 2px"><b>Não fecha até '+esc(br(p.ultimo))+' (fora do total): '+k(f.reduce((s,x)=>s+x.kg,0))+' kg</b></p>'+tab(['Cliente','Pedido','Motivo','kg'],f.map(x=>'<tr style="color:#5A6472"><td>'+esc(x.cliente)+'</td><td>'+esc(x.pedido)+'</td><td>'+esc(mot.get(nm(x.cliente)+'|'+x.pedido)||'')+'</td><td class="n">'+k(x.kg)+'</td></tr>'))};
  // 1) JÁ FATURADO
  const porCli=new Map();for(const n of p.notasLista){const key=nm(n.cliente);const o=porCli.get(key)||{cliente:n.cliente,kg:0,nfs:new Set(),ult:''};o.kg+=num(n.kg);o.nfs.add(n.nota);const dt=String(n.data).slice(0,10);if(dt>o.ult)o.ult=dt;porCli.set(key,o)}
  const fatRows=[...porCli.values()].filter(x=>Math.abs(x.kg)>=0.5).sort((a,b)=>b.kg-a.kg);
  h+='<details class="box lst" style="--c:var(--fat)"><summary>1 · JÁ FATURADO — '+t(p.faturadoKg)+' <span>Aureon até '+esc(br(p.ultimaNF))+' (até ontem) · '+fatRows.length+' clientes</span></summary>'
   +tab(['Cliente','NFs','Última NF','kg'],fatRows.map(x=>'<tr><td>'+esc(x.cliente)+'</td><td>'+x.nfs.size+'</td><td>'+esc(br(x.ult))+'</td><td class="n">'+k(x.kg)+'</td></tr>'),'<tfoot><tr><td>TOTAL</td><td></td><td></td><td class="n">'+k(p.faturadoKg)+'</td></tr></tfoot>')
   +'<p class="note">Cancelamento/reemissão (nossa sequência) descontado: '+k(p.cancelamentosKg)+' kg. Devoluções de cliente '+(p.descontaDev?'descontadas':'não descontadas')+': '+k(p.devolucoesKg)+' kg. NF de hoje entra amanhã, com a coleta do Aureon.</p></details>';
  // 2) EM ANDAMENTO PRA FATURAR
  const andam=pedAg(p.itens.filter(x=>x.tipo==='pronto')),libKgL=andam.filter(x=>x.lib).reduce((s,x)=>s+x.kg,0);
  h+='<details class="box lst" style="--c:var(--pro)"><summary>2 · EM ANDAMENTO PRA FATURAR — '+t(p.prontoKg)+' <span>filas, previsto e embalado que fecham até '+esc(br(p.ultimo))+(libKgL>=0.5?' · <b class="rs">inclui '+t(libKgL)+' de LIBERAÇÃO COMERCIAL (com ressalva)</b>':'')+'</span></summary>'
   +tab(['Cliente','Pedido','Onde está','Fatura','kg'],andam.map(x=>'<tr'+(x.lib?' class="rsv"':'')+'><td>'+esc(x.cliente)+(x.ret?' <span class="pill">RETIRADO DA PRÉVIA</span>':'')+'</td><td>'+esc(x.pedido)+'</td><td>'+esc([...x.origens].join(' + '))+(x.lib?' <span class="pill rs">RESSALVA: depende do comercial liberar</span>':'')+'</td><td>'+esc(x.lib?'até '+br(p.ultimo):datasTxt(x.fat))+'</td><td class="n">'+k(x.kg)+'</td></tr>'),'<tfoot><tr><td>TOTAL</td><td></td><td></td><td></td><td class="n">'+k(p.prontoKg)+'</td></tr></tfoot>')
   +foraDe('pronto')+'</details>';
  // 3) FALTA PRODUZIR PRA FATURAR
  // 11/12/2026 (Edvaldo): lista 3 com UMA linha por cliente, somando os pedidos
  const prodCli=new Map();for(const x of p.itens.filter(x=>x.tipo==='produzir'&&x.kg>=0.5)){const key=nm(x.cliente);const o=prodCli.get(key)||{cliente:x.cliente,kg:0,ped:new Map(),datas:new Set(),fat:new Set(),ret:false};
   o.kg+=x.kg;o.ped.set(x.pedido,(o.ped.get(x.pedido)||0)+x.kg);if(x.prod)o.datas.add(x.prod);if(x.data)o.fat.add(x.data);if(x.retirado)o.ret=true;prodCli.set(key,o)}
  const prod=[...prodCli.values()].sort((a,b)=>b.kg-a.kg);
  h+='<details class="box lst" style="--c:var(--prd)"><summary>3 · FALTA PRODUZIR PRA FATURAR — '+t(p.produzirKg)+' <span>pedidos da carteira de dezembro, produzidos até '+esc(br(p.ultProd))+' · '+prod.length+' clientes</span></summary>'
   +tab(['Cliente','Pedidos','Produz','Fatura','kg'],prod.map(x=>'<tr><td>'+esc(x.cliente)+(x.ret?' <span class="pill">RETIRADO DA PRÉVIA</span>':'')+'</td><td class="note">'+esc([...x.ped].map(([pd,kg])=>pd+' ('+k(kg)+')').join(', '))+'</td><td>'+esc(datasTxt(x.datas))+'</td><td>'+esc(datasTxt(x.fat))+'</td><td class="n"><b>'+k(x.kg)+'</b></td></tr>'),'<tfoot><tr><td>TOTAL</td><td></td><td></td><td></td><td class="n">'+k(p.produzirKg)+'</td></tr></tfoot>')
   +foraDe('produzir')+'</details>';
  // exclusões da projeção (decisões do PCP), editáveis no site
  const ONDE={produzir:'Só falta produzir (lista 3)',tudo:'Tudo (listas 2 e 3)',liberacao:'Pronto vai p/ liberação comercial',sem_pintura:'Fatura sem pintura (todo o pedido a produzir entra)'};
  const totExc=p.regras.filter(r=>r.onde==='produzir'||r.onde==='tudo').reduce((s,r)=>s+r.kg,0),totSP=p.regras.filter(r=>r.onde==='sem_pintura').reduce((s,r)=>s+r.kg,0);
  h+='<details class="box"><summary>EXCLUSÕES E DECISÕES DA PROJEÇÃO — '+p.regras.length+' decisões · tiram '+t(totExc)+(totSP>=0.5?' · sem pintura soma '+t(totSP):'')+'</summary><p class="note">Valem só para esta aba (não mexem na Carga vs Capacidade nem na Prévia). O já faturado real nunca sai.</p>'
   +(p.minimo>0?'<p class="note" style="margin:6px 12px"><b>PEDIDO PEQUENO:</b> pedido com até '+k(p.minimo)+' kg não conta (mude em META E PARÂMETROS). Tirou '+k(p.pequenosKg)+' kg'+(p.pequenos.length?': '+esc([...p.pequenos.reduce((m,x)=>{const c=x.cliente+(x.pedido?' '+x.pedido:'');m.set(c,(m.get(c)||0)+x.kg);return m},new Map())].map(([c,kg])=>c+' ('+k(kg)+')').join(', ')):'')+'.</p>':'')
   +tab(['Cliente','Ferramenta','Onde vale','Motivo','kg afetado',''],p.regras.map((r,i)=>'<tr><td>'+esc(r.cliente||'(todos)')+'</td><td>'+esc(r.ferramenta||'')+(r.ferramenta&&!r.cliente?' <span class="pill">pedido inteiro</span>':'')+'</td><td>'+esc(ONDE[r.onde]||r.onde)+'</td><td>'+esc(r.obs||'')+'</td><td class="n">'+k(r.kg)+'</td><td>'+(owner?'<button type="button" class="pj-del" data-i="'+i+'" title="Tirar esta exclusão">✕</button>':'')+'</td></tr>'))
   +(owner?'<form class="cfg" id="pj-exc" style="margin:8px 12px"><label>Cliente<input name="cliente" placeholder="ex.: NEO FORMAS"></label><label>Ferramenta<input name="ferramenta" placeholder="ex.: ETR-001"></label><label>Onde vale<select name="onde"><option value="produzir">Só falta produzir (lista 3)</option><option value="tudo">Tudo (listas 2 e 3)</option><option value="liberacao">Pronto vai p/ liberação comercial</option><option value="sem_pintura">Fatura sem pintura (todo o pedido a produzir)</option></select></label><label>Motivo<input name="obs"></label><button>INCLUIR E PUBLICAR</button></form>':'')+'</details>';
  // configuração
  if(owner){
   h+='<div class="box"><h3>META E PARÂMETROS</h3><form class="cfg" id="pj-cfg"><label>Meta do mês (t)<input type="number" name="meta" min="1" step="0.1" value="'+(p.meta/1000)+'" required></label><label>Fatura até<input type="date" name="ultimo" value="'+esc(p.ultimo)+'" required></label><label>Desconsiderar pedido até (kg)<input type="number" name="minimo" min="0" max="5000" step="1" value="'+p.minimo+'" required></label><label class="ck"><input type="checkbox" name="lib"'+(p.incluirLib?' checked':'')+'>Contar AGUARDANDO LIBERAÇÃO COMERCIAL</label><label class="ck"><input type="checkbox" name="ret"'+(p.respeitaRet?' checked':'')+'>Tirar os clientes retirados da Prévia</label><label class="ck"><input type="checkbox" name="dev"'+(p.descontaDev?' checked':'')+'>Descontar devoluções</label><button>SALVAR E PUBLICAR</button></form><p class="note">Vale para todos que consultam a Central. Não altera NF, carteira nem programação.</p></div>';
  }else h+='<p class="note">Meta e parâmetros são definidos pelo Edvaldo.</p>';
  h+='<div class="tip" id="pj-tip"></div></div>';
  host.insertAdjacentHTML('beforeend',h);
  // tooltip do gráfico
  const tip=host.querySelector('#pj-tip');
  host.querySelectorAll('[data-pj-dia]').forEach(el=>{const x=p.dias[Number(el.dataset.pjDia)];
   el.addEventListener('mousemove',e=>{tip.innerHTML='<b>'+esc(wd(x.data))+'</b><br>'+(x.real?'Faturado: '+k(x.real)+' kg<br>':'')+(x.pronto?'Em andamento: '+k(x.pronto)+' kg<br>':'')+(x.produzir?'Falta produzir: '+k(x.produzir)+' kg<br>':'')+'Acumulado: '+k(x.acumulado)+' kg ('+pct(x.acumulado)+')';tip.style.display='block';tip.style.left=Math.min(e.clientX+14,innerWidth-230)+'px';tip.style.top=(e.clientY+14)+'px'});
   el.addEventListener('mouseleave',()=>{tip.style.display='none'})});
  const lista=()=>p.regras.map(r=>({cliente:r.cliente,ferramenta:r.ferramenta,onde:r.onde,obs:r.obs}));
  const salvarExc=(exclusoes,txt,removidas)=>save({action:'projecao_mes',minimo_kg:p.minimo,removidas:removidas||[],meta_kg:p.meta,ultimo_dia:p.ultimo,incluir_liberacao:p.incluirLib,respeitar_retirados:p.respeitaRet,descontar_devolucoes:p.descontaDev,exclusoes,obs:txt});
  host.querySelectorAll('.pj-del').forEach(b=>b.onclick=()=>{const l=lista(),r=l[Number(b.dataset.i)];if(!confirm('Tirar a exclusão de '+(r.cliente||r.ferramenta)+'? Volta a contar na projeção.'))return;l.splice(Number(b.dataset.i),1);salvarExc(l,'tirou exclusão '+(r.cliente||'')+' '+(r.ferramenta||''),[chaveRegra(r)])});
  const fx=host.querySelector('#pj-exc');if(fx)fx.onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(fx));if(!v.cliente.trim()&&!v.ferramenta.trim()){alert('Informe o cliente ou a ferramenta.');return}salvarExc([...lista(),v],'incluiu exclusão '+v.cliente+' '+v.ferramenta)};
  const f=host.querySelector('#pj-cfg');
  if(f)f.onsubmit=e=>{e.preventDefault();const meta=Number(String(f.elements.meta.value).replace(',','.'))*1000;
   save({action:'projecao_mes',minimo_kg:Number(String(f.elements.minimo.value).replace(',','.')),meta_kg:meta,ultimo_dia:f.elements.ultimo.value,incluir_liberacao:f.elements.lib.checked,respeitar_retirados:f.elements.ret.checked,descontar_devolucoes:f.elements.dev.checked,obs:'ajuste na tela Projeção do mês'})};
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
  return '<div class="leg"><span><i style="background:#2E7D4F"></i>Já faturado</span><span><i style="background:#7A5AA8"></i>Em andamento pra faturar</span><span><i style="background:#B7791F"></i>Falta produzir</span><span>● linha cheia = acumulado faturado · ○ tracejada = projeção</span></div><div class="tw">'+s+'</div>';
 }

 const api={projetar,aplicar,render,PADRAO};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.projecaoMes=api;
})(typeof self!=='undefined'?self:this);
