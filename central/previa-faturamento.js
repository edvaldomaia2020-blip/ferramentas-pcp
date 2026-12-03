/* Prévia de faturamento de vários dias — mesmas regras da planilha
   "PRÉVIA DE FATURAMENTO" (aba PROGRAMAÇÃO + FILAS), calculadas no navegador.
   Função pura: recebe carteira, filas e programação; devolve dias, linhas e alertas.
   Regras:
   - Dias extras de produção (Edvaldo 03/12/2026: sábados 05 e 12/12 e 16/12; domingo parado) entram na programação e na pintura; faturamento não cai em sábado/domingo (vai para o dia útil seguinte).
   - Dia útil = segunda a sexta fora de feriado/recesso. Calendário com pelo menos `diasMin` dias úteis.
   - Natural fatura no dia útil seguinte ao dia de produção (D+dNatural).
   - Pintado entra na fila da pintura: fila atual primeiro (por prioridade), depois linhas programadas
     na ordem: prioridade na pintura (pedido ou cliente) > dia de produção > ordem de lançamento.
     Começa no fim do dia de produção; fatura no dia útil seguinte ao dia em que termina de pintar.
   - Pedido normal só fatura com 100% do saldo programado, tudo junto na data da última produção.
   - Filas sem número de pedido (embalado, embalagem, pintura) do mesmo cliente faturam juntas, na última data técnica entre elas (03/12/2026).
   - Clientes agrupados faturam tudo junto na última data do cliente (programação + filas).
   - Data manual (FATURAR EM) vence as demais regras. Pedido fora da carteira = natural, sem regra de 100%.
   - Natural/pintado de cada linha: proporção do saldo do pedido na prensa (ou no pedido todo). */
(function(root){
 'use strict';
 const DAY=86400000;
 const iso=d=>new Date(d).toISOString().slice(0,10);
 const parse=s=>{const t=Date.parse(String(s).slice(0,10)+'T00:00:00Z');if(Number.isNaN(t))throw Error('Data inválida: '+s);return t};
 const ddmm=s=>s?String(s).slice(8,10)+'/'+String(s).slice(5,7):'';
 const up=s=>String(s??'').toLocaleUpperCase('pt-BR').trim();
 const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
 const nmS=x=>up(String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')).replace(/[^A-Z0-9]+/g,' ').trim();
 const mesmoNome=(a,b)=>{a=nmS(a);b=nmS(b);return !!a&&!!b&&(a===b||a.startsWith(b+' ')||b.startsWith(a+' '))};
 const contains=(text,list)=>{const t=up(text);return list.some(x=>up(x)&&t.includes(up(x)))};

 // Decisões do Edvaldo no chat em 03/12/2026 (Prévia de faturamento):
 // - VEPAN: problema comercial, fatura no último dia útil do mês (16/12; recesso a partir de 17/12)
 // - RODOS 2000: fatura segunda 07/12
 // - BRITOS INDUSTRIA: fatura o pedido total amanhã 04/12 (embalado + pintura juntos)
 // - CERTEC: o embalado é parte do pedido 13572, que ainda falta produzir: só fatura quando o pedido fechar 100%
 const DECISOES_PCP={faturarEmFila:{'*|VEPAN':'2026-12-16','*|RODOS 2000':'2026-12-07','*|BRITOS INDUSTRIA':'2026-12-04'},pedidoFila:{'CERTEC':'13572'}};
 // feriados nacionais/municipais e recesso coletivo (extrusão até 15/12, pintura até 16/12/2026, volta 04/01/2027) — mantidos no site, sem planilha
 const FERIADOS_SITE=['2026-11-02','2026-11-15','2026-11-20','2026-12-25','2027-01-01','2027-02-08','2027-02-09','2027-03-26','2027-04-21','2027-05-01','2027-05-27','2027-09-07','2027-10-12','2027-11-02','2027-11-15','2027-11-20','2027-12-25',
  ...(()=>{const o=[];for(let t=Date.UTC(2026,11,17);t<=Date.UTC(2027,0,3);t+=864e5)o.push(new Date(t).toISOString().slice(0,10));return o})()];
 // 03/12/2026 (Edvaldo: nada de planilha): capacidade das prensas e da pintura fica no site (antes vinha do PAINEL da P.P.C.P.)
 // kg/h bruto; líquida = × 85% (prensas); atendimento (Carga vs Capacidade) = × 90%; a Prévia de faturamento usa P7/P4 sem os 90% e pintura a 90%.
 const CAPACIDADE_SITE={kgh:{P7:950,P4:440,Pintura:450},liquido:0.85,atendimento:0.90,pintura:0.90,inicioRecesso:'2026-12-17'};
 const DIAS_EXTRA=['2026-12-05','2026-12-12','2026-12-16']; // 03/12/2026: domingos 06 e 13/12 parados (segunda a sábado)
 const PERIODO_12H=['2026-12-03','2026-12-16'],HORAS_12H=24; // 03/12/2026 (Edvaldo): 2 turnos de 12 h em P7, P4 e pintura
  const fimDeSemana=s=>{const w=new Date(parse(s)).getUTCDay();return w===0||w===6};
  function calendario(inicio,feriados,minDias,ate,extras){
   const ex=new Set(extras||[]);
   const off=new Set((feriados||[]).map(x=>String(x).slice(0,10)));
  const dias=[];let t=parse(inicio);
  const fim=ate?parse(ate):null;
  while(dias.length<minDias||(fim!==null&&t<=fim)){
   const w=new Date(t).getUTCDay(),d=iso(t);
   if(ex.has(d)||(w!==0&&w!==6&&!off.has(d)))dias.push(d);
   t+=DAY;if(dias.length>2000)break;
  }
  return dias;
 }

 function calcular(input){
  const cfg=Object.assign({diasMin:15,dNatural:1,fator:1},input.parametros||{});
  const capPint=num(cfg.capPintura);if(capPint<=0)throw Error('Capacidade da pintura não informada.');
  const cap={P7:num(cfg.capP7),P4:num(cfg.capP4),Pintura:capPint};
  const agrupados=(input.agrupados||[]).filter(x=>up(x));
  const retirados=(input.retirados||[]).filter(x=>up(x));const retirado=c=>retirados.length>0&&contains(c,retirados);
  const prioridade=(input.prioridadePintura||[]).map(x=>String(x).trim()).filter(Boolean);
  const fora=new Map(Object.entries(input.foraCarteira||{}).map(([k,v])=>[String(k).trim(),v]));
  // carteira por pedido
  const ped=new Map();
  for(const c of input.carteira||[]){
   const p=String(c.pedido??'').trim(),kg=num(c.kg);if(!p||kg<=0)continue;
   const o=ped.get(p)||{pedido:p,cliente:c.cliente||'',entrega:null,saldo:0,P7:0,P4:0,natP7:0,natP4:0,nat:0,prod:0,cores:new Set(),itens:[]};
   const pr=c.prensa==='P7'||c.prensa==='P4'?c.prensa:'';
   o.saldo+=kg;if(pr){o[pr]+=kg;if(c.natural)o['nat'+pr]+=kg}if(c.natural)o.nat+=kg;
   if(c.entrega&&(!o.entrega||String(c.entrega)<o.entrega))o.entrega=String(c.entrega).slice(0,10);
   o.prod+=num(c.produzido);o.cores.add(c.natural?'NT':up(c.cor||'')||'COR');if(num(c.item)>0)o.itens.push(num(c.item));
   if(!o.cliente)o.cliente=c.cliente||'';ped.set(p,o);
  }
  // calendário: programação + 15 dias úteis (estende se algo faturar depois)
  const prog=(input.programacao||[]).filter(x=>String(x.pedido??'').trim());
  const ultimoProg=prog.filter(x=>typeof x.dia==='string').reduce((m,x)=>x.dia>m?x.dia:m,'');
  const maxIdx=prog.filter(x=>typeof x.dia==='number').reduce((m,x)=>Math.max(m,x.dia),0);
  let dias=calendario(cfg.inicio,input.feriados,Math.max(cfg.diasMin,maxIdx),ultimoProg||null,input.diasExtra);
  const idx=d=>{const s=String(d).slice(0,10);let i=dias.indexOf(s);if(i>=0)return i+1;
   if(s<dias[0])return 0;while(dias[dias.length-1]<s)dias=calendario(cfg.inicio,input.feriados,dias.length+10,null,input.diasExtra);
   i=dias.findIndex(x=>x>=s);return i+1};
  const dataDe=i=>{while(dias.length<i)dias=calendario(cfg.inicio,input.feriados,dias.length+10,null,input.diasExtra);return dias[i-1]};
   // produção pode ser em fim de semana (dia extra); faturamento vai para o próximo dia que não seja sábado/domingo
   const diaFat=i=>{while(i>0&&fimDeSemana(dataDe(i)))i++;return i};
  const pintaPrio=(pedido,cliente)=>prioridade.some(x=>x===pedido||up(cliente).includes(up(x)));

  // linhas da programação
  const linhas=prog.map((x,ordem)=>{
   const pedido=String(x.pedido).trim(),c=ped.get(pedido),p7=num(x.p7),p4=num(x.p4),total=p7+p4;
   const cliente=c?c.cliente:(fora.get(pedido)||'NÃO ESTÁ NA CARTEIRA');
   const fr=pr=>{if(!c)return 1;if(c[pr]>0)return c['nat'+pr]/c[pr];return c.saldo>0?c.nat/c.saldo:1};
   const natural=p7*fr('P7')+p4*fr('P4');
   const dia=typeof x.dia==='number'?x.dia:idx(x.dia);
   return {ordem,dia,data:dataDe(dia),turno:x.turno==='Dia'||x.turno==='Noite'?x.turno:null,pedido,cliente,entrega:c?.entrega||null,carteiraP7:c?c.P7:0,carteiraP4:c?c.P4:0,
    p7,p4,total,naturalKg:natural,pintadoKg:total-natural,faturarEm:x.faturarEm?String(x.faturarEm).slice(0,10):null,
    naCarteira:!!c,foraCarteira:!c,agrupa:contains(cliente,agrupados)};
  });
  // filas atuais
  const filas=(input.filas||[]).filter(f=>f.fila&&num(f.kg)>0).map((f,ordem)=>({ordem,fila:up(f.fila),cliente:f.cliente||'',
   pedido:f.pedido?String(f.pedido).trim():'',kg:num(f.kg),prioridade:num(f.prioridade)||99,faturarEm:f.faturarEm?String(f.faturarEm).slice(0,10):null,pintado:!!f.pintado,cores:Array.isArray(f.cores)?f.cores.map(up):null}));
  filas.forEach(f=>f.agrupa=contains(f.cliente,agrupados));
  // fila de pintura atual
  // input.pintura (painel FILA DA PINTURA, 27/11/2026): dia em que cada lote termina de pintar, com ajuste manual; sem ele, ordem de chegada
  const PG=input.pintura&&input.pintura.fim?input.pintura:null;
  let acc=0;
  filas.filter(f=>f.fila==='PINTURA').sort((a,b)=>a.prioridade-b.prioridade||a.ordem-b.ordem).forEach(f=>{f.iniPint=acc;acc+=f.kg/capPint;f.fimPint=acc});
  const fimFila=acc;
  filas.forEach(f=>{
   if(f.fila==='FATURAMENTO HOJE'||f.fila==='EMBALADO')f.tecnico=1;
   else if(f.fila==='EMBALAGEM'){f.tecnico=1+cfg.dNatural;const v=PG&&f.pintado?PG.fim.embalagem?.[f.cliente]:undefined;if(v){f.tecnico=Math.max(f.tecnico,v+1);f.pintaEm=v}}
   else if(f.fila==='PINTURA'){const v=PG?PG.fim.fila?.[f.cliente]:undefined;if(v){f.tecnico=v+1;f.pintaEm=v}else f.tecnico=Math.ceil(f.fimPint-1e-9)+1}
   else f.tecnico=1;
  });
  // pintura das linhas programadas
  let fim=fimFila;
  linhas.filter(l=>l.pintadoKg>=0.5&&l.dia>0)
   .sort((a,b)=>(pintaPrio(a.pedido,a.cliente)?0:1)-(pintaPrio(b.pedido,b.cliente)?0:1)||a.dia-b.dia||a.ordem-b.ordem)
   .forEach(l=>{fim=Math.max(fim,l.dia)+l.pintadoKg/capPint;l.fimPint=fim;l.iniPint=fim-l.pintadoKg/capPint});
  linhas.forEach(l=>{
   if(l.total<=0)return;
   const v=PG&&l.pintadoKg>=0.5?PG.fim.linha?.[l.ordem]:undefined;
   if(v){l.tecnico=v+1;l.pintaEm=v;return}
   l.tecnico=l.pintadoKg>=0.5?Math.ceil(l.fimPint-1e-9)+1:l.dia+cfg.dNatural;
   if(l.pintadoKg>=0.5)l.pintaEm=Math.ceil(l.fimPint-1e-9);
  });
   linhas.forEach(l=>{if(l.tecnico)l.tecnico=diaFat(l.tecnico)});filas.forEach(f=>{f.tecnico=diaFat(f.tecnico)});
   // lançado depois da coleta da carteira, em dias que já passaram: a carteira ainda não desconta essa produção, então abate o saldo (não entra no cálculo de faturamento)
  const extra=new Map();for(const x of input.jaProgramado||[]){const k=String(x.pedido).trim(),o=extra.get(k)||{p7:0,p4:0};o.p7+=num(x.p7);o.p4+=num(x.p4);extra.set(k,o)}
  const progPedido=new Map();linhas.forEach(l=>progPedido.set(l.pedido,(progPedido.get(l.pedido)||0)+l.total));
  extra.forEach((o,k)=>progPedido.set(k,(progPedido.get(k)||0)+o.p7+o.p4));
  const maxTec=(arr,f)=>arr.filter(f).reduce((m,x)=>Math.max(m,x.tecnico||0),0);
  const filasP=filas.filter(f=>f.fila!=='FATURAMENTO HOJE');
  // 03/12/2026 (Edvaldo, caso Ecológico): material da fila sem nº de pedido é parte de um pedido do cliente que JÁ COMEÇOU a ser produzido
  // (tem produzido > 0 ou itens já saíram da carteira) e ainda tem saldo programado na Montar programação, da mesma cor (ou natural).
  // Esse material só fatura quando o pedido terminar: extrusão programada + pintura. Pedido do cliente que não está programado não segura a fila.
  // "Itens já saíram da carteira" (numeração com buraco) só conta quando é o único pedido aberto do cliente naquela cor (sem dúvida de qual pedido é o material).
  const temBuraco=o=>{const it=[...new Set(o.itens)].sort((a,b)=>a-b);return it.length>0&&it[it.length-1]>it.length};
  filas.forEach(f=>{if(f.pedido||f.faturarEm||f.fila==='FATURAMENTO HOJE'||!f.cores||!f.cores.length)return;
   const abertos=[...ped.values()].filter(o=>o.saldo>1&&!fora.has(o.pedido)&&mesmoNome(o.cliente,f.cliente)&&f.cores.some(c=>c==='*'||o.cores.has(c)));
   f.vinc=abertos.filter(o=>(progPedido.get(o.pedido)||0)>0&&(o.prod>0||(abertos.length===1&&temBuraco(o)))).map(o=>o.pedido);
   if(!f.vinc.length)delete f.vinc});
  linhas.forEach(l=>{
   if(l.total<=0){l.faturaDia=null;return}
   if(l.faturarEm){l.faturaDia=Math.max(1,idx(l.faturarEm));l.regra='DATA MANUAL';return}
   if(l.agrupa){l.faturaDia=Math.max(maxTec(linhas,x=>x.cliente===l.cliente),maxTec(filasP,f=>f.cliente===l.cliente));l.regra='AGRUPADO CLIENTE';return}
   const saldo=ped.get(l.pedido)?.saldo||0;
   if(l.foraCarteira||progPedido.get(l.pedido)>=saldo-1){l.faturaDia=Math.max(maxTec(linhas,x=>x.pedido===l.pedido),maxTec(filasP,f=>f.pedido===l.pedido));l.regra=l.faturaDia>l.tecnico?'FIM DO PEDIDO':'OK';return}
   l.faturaDia=null;l.regra='AGUARDA 100%';l.falta=saldo-progPedido.get(l.pedido);
  });
  filas.forEach(f=>{
   if(f.faturarEm){f.faturaDia=Math.max(1,idx(f.faturarEm));f.regra='DATA MANUAL';return}
   if(f.fila==='FATURAMENTO HOJE'){f.faturaDia=f.tecnico;f.regra='OK';return}
   if(f.agrupa){f.faturaDia=Math.max(f.tecnico,maxTec(linhas,x=>x.cliente===f.cliente),maxTec(filasP,x=>x.cliente===f.cliente));f.regra='AGRUPADO CLIENTE';return}
   // 03/12/2026 (Edvaldo): material do mesmo cliente nas filas (embalado + embalagem + pintura) fatura junto, nunca quebrado:
   // vai na última data técnica do cliente entre as filas sem pedido (ex.: MGM com parte ainda na pintura só fatura quando terminar de pintar)
   if(!f.pedido){f.junto=true;return}
   const saldo=ped.get(f.pedido)?.saldo||0;
   if(saldo<=1){f.faturaDia=Math.max(f.tecnico,maxTec(filasP,x=>x.pedido===f.pedido));f.regra='OK';return}
   if((progPedido.get(f.pedido)||0)>=saldo-1){f.faturaDia=Math.max(f.tecnico,maxTec(linhas,x=>x.pedido===f.pedido),maxTec(filasP,x=>x.pedido===f.pedido));f.regra='FIM DO PEDIDO';return}
   f.faturaDia=null;f.regra='AGUARDA 100%';
  });
  // previsto de hoje fechado pela conciliação: o resto que cairia hoje vai para o próximo dia de faturamento
  if(input.hojeConciliacao){const mv=x=>{if(x.faturaDia===1&&x.fila!=='FATURAMENTO HOJE')x.faturaDia=diaFat(2)};linhas.forEach(mv);filas.filter(f=>!f.junto).forEach(mv);
   filas.forEach(f=>{if(f.junto&&f.tecnico===1)f.tecnico=diaFat(2)})}
  // filas sem pedido: data-base de cada uma (espera o pedido vinculado terminar) e depois o cliente todo junto na última data
  const baseFila=f=>{if(!f.vinc)return f.tecnico;let b=f.tecnico;for(const p of f.vinc){const saldo=ped.get(p).saldo;if((progPedido.get(p)||0)<saldo-1)return null;
   b=Math.max(b,maxTec(linhas,x=>x.pedido===p&&x.total>0))}return b};
  filas.filter(f=>f.junto).forEach(f=>{f.base=baseFila(f)});
  const grupos=[];filas.filter(f=>f.junto).forEach(f=>{const g=grupos.find(g=>mesmoNome(g[0].cliente,f.cliente));if(g)g.push(f);else grupos.push([f])});
  grupos.forEach(g=>{const aguarda=g.some(f=>f.base===null),dia=aguarda?null:Math.max(...g.map(f=>f.base)),vinc=new Set(g.flatMap(f=>f.vinc||[]));
   g.forEach(f=>{delete f.junto;if(aguarda){f.faturaDia=null;f.regra='AGUARDA 100%';f.falta=0;return}f.faturaDia=dia;f.regra=f.vinc?'FIM DO PEDIDO':dia>f.tecnico?'CLIENTE JUNTO':'OK'});
   // as linhas do pedido vinculado também esperam o material das filas (fatura tudo junto)
   if(!aguarda&&vinc.size)linhas.forEach(l=>{if(vinc.has(l.pedido)&&l.faturaDia&&l.regra!=='DATA MANUAL'&&l.faturaDia<dia){l.faturaDia=dia;l.regra='FIM DO PEDIDO'}})});
  // datas e alertas
  const ultimo=cfg.ultimoDiaFaturamento?String(cfg.ultimoDiaFaturamento).slice(0,10):null;
  const maxDia=Math.max(dias.length,...linhas.map(l=>l.faturaDia||0),...filas.map(f=>f.faturaDia||0),...linhas.map(l=>l.pintaEm||0));
  dataDe(maxDia);
  linhas.forEach(l=>{
   l.faturaEm=l.faturaDia?dataDe(l.faturaDia):null;l.pintaAte=l.pintaEm?dataDe(l.pintaEm):null;
   l.acabamento=l.total<=0?'':l.pintadoKg<0.5?'NATURAL':l.naturalKg<0.5?'PINTADO':'MISTO';
   const a=[];
   if(l.total<=0)a.push('INFORME O KG EM P7 E/OU P4');
   if(l.foraCarteira)a.push('FORA DA CARTEIRA (CONSIDERADO NATURAL)');
   if(l.naCarteira&&l.p7>0&&l.carteiraP7===0)a.push('FERRAMENTA SEM CADASTRO NA P7');
   if(l.naCarteira&&l.p4>0&&l.carteiraP4===0)a.push('FERRAMENTA SEM CADASTRO NA P4');
   if(l.regra==='AGUARDA 100%')a.push('AGUARDA FECHAR 100% (falta '+Math.round(l.falta)+' kg)');
   if(l.faturaDia&&l.tecnico&&l.faturaDia>l.tecnico&&!l.faturarEm)a.push('FATURA JUNTO EM '+ddmm(l.faturaEm)+(l.agrupa?' (AGRUPADO CLIENTE)':' (FIM DO PEDIDO)'));
   if(l.faturarEm&&l.faturarEm<dias[0])a.push('DATA MANUAL NO PASSADO ('+ddmm(l.faturarEm)+'): FATURA NO 1º DIA');
   if(l.faturaEm&&ultimo&&l.faturaEm>ultimo)a.push('FATURA DEPOIS DE '+ddmm(ultimo));
   if(l.faturaEm&&l.entrega&&l.faturaEm>l.entrega)a.push('ATRASA ENTREGA');
   l.alertas=a;
  });
  filas.forEach(f=>{f.faturaEm=f.faturaDia?dataDe(f.faturaDia):null;f.pintaAte=f.pintaEm?dataDe(f.pintaEm):f.fimPint!==undefined?dataDe(Math.max(1,Math.ceil(f.fimPint-1e-9))):null});
  // pintura por dia (fração do intervalo [ini,fim] que cai no dia)
  const fatia=(ini,fimP,j)=>Math.max(0,Math.min(fimP,j)-Math.max(ini,j-1))*capPint;
  const out=[];
  for(let j=1;j<=maxDia;j++){
   const doDia=linhas.filter(l=>l.dia===j);
   const p7=doDia.reduce((s,l)=>s+l.p7,0),p4=doDia.reduce((s,l)=>s+l.p4,0);
   const pdia=PG&&PG.porDia;
   const pintFila=pdia?num(pdia.fila[j-1]):filas.filter(f=>f.fimPint!==undefined).reduce((s,f)=>s+fatia(f.iniPint,f.fimPint,j),0);
   const pintNovo=pdia?num(pdia.novo[j-1]):linhas.filter(l=>l.fimPint!==undefined).reduce((s,l)=>s+fatia(l.iniPint,l.fimPint,j),0);
   const fatTodos=[...linhas.filter(l=>l.faturaDia===j).map(l=>({pedido:l.pedido,cliente:l.cliente,kg:l.total,origem:'PROGRAMAÇÃO',regra:l.regra||'',ordem:l.ordem})),
    ...filas.filter(f=>f.faturaDia===j).map(f=>({pedido:f.pedido,cliente:f.cliente,kg:f.kg,origem:f.fila,regra:f.regra||'',chave:f.fila+'|'+f.cliente}))];
   const fat=fatTodos.filter(x=>!retirado(x.cliente)),excluidos=fatTodos.filter(x=>retirado(x.cliente));
   const ocup={P7:cap.P7?p7/cap.P7:0,P4:cap.P4?p4/cap.P4:0,Pintura:(pintFila+pintNovo)/capPint};
   const situacao=Math.max(ocup.P7,ocup.P4,ocup.Pintura)>1?'ESTOUROU':Math.min(ocup.P7,ocup.P4)>=0.98?'DIA FECHADO':Math.max(ocup.P7,ocup.P4)>=0.9?'QUASE CHEIO':'ABERTO';
   out.push({dia:j,data:dataDe(j),p7,p4,pinturaFila:pintFila,pinturaNovo:pintNovo,pintura:pintFila+pintNovo,
    faturamento:fat.reduce((s,x)=>s+x.kg,0),faturamentoItens:fat,excluidos,ocupacao:ocup,situacao,
    sobraP7:cap.P7-p7,sobraP4:cap.P4-p4,sobraPintura:capPint-pintFila-pintNovo});
  }
  let acum=0;out.forEach(d=>{acum+=d.faturamento;d.acumulado=acum});
  const noPeriodo=d=>!ultimo||d.data<=ultimo;
  const periodo=out.filter(noPeriodo);
  const fatLinhas=linhas.filter(l=>!retirado(l.cliente)&&l.faturaEm&&(!ultimo||l.faturaEm<=ultimo));
  const resumo={
   previstoKg:periodo.reduce((s,d)=>s+d.faturamento,0),
   pedidos:new Set(fatLinhas.map(l=>l.pedido)).size,
   clientes:new Set(fatLinhas.map(l=>l.cliente)).size,
   maiorDia:periodo.reduce((m,d)=>d.faturamento>(m?.faturamento??-1)?d:m,null),
   aguardando100Kg:linhas.filter(l=>!retirado(l.cliente)&&l.regra==='AGUARDA 100%').reduce((s,l)=>s+l.total,0)+filas.filter(f=>!retirado(f.cliente)&&f.regra==='AGUARDA 100%').reduce((s,f)=>s+f.kg,0),
   depoisDoPeriodoKg:ultimo?out.filter(d=>d.data>ultimo).reduce((s,d)=>s+d.faturamento,0):0,
   jaProduzidoKg:filas.filter(f=>!retirado(f.cliente)&&f.faturaEm&&(!ultimo||f.faturaEm<=ultimo)).reduce((s,f)=>s+f.kg,0),
   fimFilaPinturaDias:PG?Math.max(0,...Object.values(PG.fim.fila||{})):fimFila
  };
  // pendentes: entrega até o último dia com saldo não programado
  const pendentes=[...ped.values()].filter(c=>c.entrega&&(!ultimo||c.entrega<=ultimo)).map(c=>({pedido:c.pedido,cliente:c.cliente,entrega:c.entrega,
   saldo:c.saldo,P7:c.P7,P4:c.P4,natural:c.nat,pintado:c.saldo-c.nat,programado:progPedido.get(c.pedido)||0,
   falta:Math.max(0,c.saldo-(progPedido.get(c.pedido)||0)),atrasado:c.entrega<dias[0]})).filter(x=>x.falta>1).sort((a,b)=>a.entrega<b.entrega?-1:a.entrega>b.entrega?1:0);
  // sugestões por prensa (entrega mais antiga primeiro)
  const sugestoes={};
  for(const pr of ['P7','P4']){
   const prog=new Map();linhas.forEach(l=>prog.set(l.pedido,(prog.get(l.pedido)||0)+l[pr.toLowerCase()]));extra.forEach((o,k)=>prog.set(k,(prog.get(k)||0)+o[pr.toLowerCase()]));
   sugestoes[pr]=[...ped.values()].filter(c=>c[pr]-(prog.get(c.pedido)||0)>1).map(c=>({pedido:c.pedido,cliente:c.cliente,entrega:c.entrega,
    saldo:c[pr],programado:prog.get(c.pedido)||0,falta:c[pr]-(prog.get(c.pedido)||0),
    acabamento:c['nat'+pr]<0.5?'PINTADO':c['nat'+pr]>=c[pr]-0.5?'NATURAL':'MISTO'})).sort((a,b)=>(a.entrega||'9')<(b.entrega||'9')?-1:(a.entrega||'9')>(b.entrega||'9')?1:0);
  }
  // saldo a programar de cada pedido por prensa (carteira menos o já lançado na programação), para a lista de pedidos da tela de montagem
  const progPr=new Map();linhas.forEach(l=>{const o=progPr.get(l.pedido)||{p7:0,p4:0};o.p7+=l.p7;o.p4+=l.p4;progPr.set(l.pedido,o)});
  extra.forEach((x,k)=>{const o=progPr.get(k)||{p7:0,p4:0};o.p7+=x.p7;o.p4+=x.p4;progPr.set(k,o)});
  const saldos=[...ped.values()].map(c=>{const g=progPr.get(c.pedido)||{p7:0,p4:0},f7=Math.max(0,c.P7-g.p7),f4=Math.max(0,c.P4-g.p4);
   return {pedido:c.pedido,cliente:c.cliente,entrega:c.entrega,carteiraP7:c.P7,carteiraP4:c.P4,progP7:g.p7,progP4:g.p4,faltaP7:f7,faltaP4:f4,falta:f7+f4}}).filter(x=>x.falta>=1)
   .sort((a,b)=>(a.entrega||'9')<(b.entrega||'9')?-1:(a.entrega||'9')>(b.entrega||'9')?1:String(a.pedido).localeCompare(String(b.pedido)));
  return {parametros:{...cfg,cap},dias:out,linhas,filas,resumo,pendentes,sugestoes,saldos,ultimoDiaFaturamento:ultimo};
 }

 /* Monta a entrada a partir da publicação da Central. */
 function capacidades(linhasCap,fator){
  const kg=(k,f)=>{const x=linhasCap?.[k];if(!x)return 0;return num(x.kgh)*num(x.aprov||1)*num(x.horas)*f};
  return {capP7:kg('P7',fator),capP4:kg('P4',fator),capPintura:kg('Pintura',1)};
 }
 function daPublicacao(d,manual){
  manual=manual||{};
  const prog=d.programacao||{},reu=d.resumo_diario?.reuniao||{};
  const fator=1; // Edvaldo 25/11: na prévia de faturamento NÃO aplicar os 90% (pedidos saem com até 10% de excedente); a Carga vs Capacidade segue com 90%
  const hoje0=manual.inicio||prog.inicio||new Date().toISOString().slice(0,10);
  const K=CAPACIDADE_SITE.kgh;let linhasCap={P7:{kgh:K.P7,aprov:CAPACIDADE_SITE.liquido,horas:20},P4:{kgh:K.P4,aprov:CAPACIDADE_SITE.liquido,horas:20},Pintura:{kgh:K.Pintura,aprov:1,horas:20}};
  // 03/12 a 16/12/2026: 2 turnos de 12 h (24 h/dia) em P7, P4 e pintura; depois vem o recesso
  if(hoje0>=PERIODO_12H[0]&&hoje0<=PERIODO_12H[1])linhasCap=Object.fromEntries(Object.entries(linhasCap).map(([k,v])=>[k,{...v,horas:HORAS_12H}]));
  const caps=capacidades(linhasCap,fator);
  // 03/12/2026 (Edvaldo): pintura segue a CARGA VS CAPACIDADE (405 kg/h = 90% do nominal), não os 450 kg/h da planilha
  caps.capPintura=K.Pintura*CAPACIDADE_SITE.pintura*num(linhasCap.Pintura.horas);
  // Carteira a produzir da ÚLTIMA atualização: programacao_origem (aba B1 da P.P.C.P., saldo já sem o produzido). A carteira_atual do resumo diário pode ficar congelada
  // em uma data antiga (o robô repassa a anterior quando não envia uma nova), por isso só entra como último recurso.
  const origem=d.programacao_origem||{},lst=x=>Array.isArray(x)&&x.length?x:null;
  const fonteItens=lst(origem.itens)?'programacao_origem':lst(prog.itens)?'programacao':'carteira_atual';
  const itens=fonteItens==='programacao_origem'?origem.itens:fonteItens==='programacao'?prog.itens:(d.resumo_diario?.carteira_atual?.itens||[]);
  const dataIso=t=>{t=String(t||'');let m=t.match(/(\d{4})-(\d{2})-(\d{2})/);if(m)return m[1]+'-'+m[2]+'-'+m[3];m=t.match(/(\d{2})\/(\d{2})\/(\d{4})/);return m?m[3]+'-'+m[2]+'-'+m[1]:null};
  const carteiraEm=dataIso(origem.carteira_em||prog.carteira_em||(fonteItens==='carteira_atual'?d.resumo_diario?.carteira_atual?.atualizado_em:null));
  const carteira=itens.map(x=>({pedido:x.pedido,item:x.item,produzido:num(x.produzido),cliente:x.cliente,kg:x.kg,prensa:x.prensa,entrega:x.entrega,cor:up(x.cor||x.beneficiamento||'NT')||'NT',
   natural:x.pintura!==undefined?!x.pintura:up(x.cor||x.beneficiamento||'NT')==='NT'}));
  // 03/12/2026 (Edvaldo: "não mexo mais na planilha"): feriados e recesso ficam no site (FERIADOS_SITE); os da publicação só somam
  const feriados=[...new Set([...FERIADOS_SITE,...(prog.feriados||[]),...(reu.feriados||[]),...recesso(prog.recesso)])].filter(x=>!DIAS_EXTRA.includes(String(x).slice(0,10)));
  const mapa={'FILA DE EMBALAGEM':'EMBALAGEM','FILA DE PINTURA':'PINTURA','EMBALADO EM ESTOQUE':'EMBALADO','FATURAMENTO PREVISTO':'FATURAMENTO HOJE'};
  const nm=x=>up(String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')).replace(/[^A-Z0-9]+/g,' ').trim();
  const mesmo=(a,b)=>{a=nm(a);b=nm(b);return !!a&&!!b&&(a===b||a.startsWith(b+' ')||b.startsWith(a+' '))};
  // data manual da fila: chave exata fila|cliente; a data dada ao cliente em FATURAMENTO HOJE acompanha o material se ele mudar de quadro (ex.: VEPAN foi para EMBALADO)
  // decisões do PCP pelo chat (valem até o Edvaldo mudar na tela; o que ele gravar vence)
  manual={...manual,faturarEmFila:{...DECISOES_PCP.faturarEmFila,...(manual.faturarEmFila||{})},pedidoFila:{...DECISOES_PCP.pedidoFila,...(manual.pedidoFila||{})}};
  const fatEm=Object.entries(manual.faturarEmFila||{});
  const dataExata=(fila,cliente)=>manual.faturarEmFila?.[fila+'|'+cliente]||manual.faturarEmFila?.['*|'+cliente];
  const dataFatHoje=cliente=>{const v=fatEm.filter(([k])=>k.startsWith('FATURAMENTO HOJE|')&&mesmo(k.slice(17),cliente)).map(([,v])=>v).sort();return v.length?v[v.length-1]:undefined};
  // linhas já produzidas (dias anteriores ao início) com FATURAR EM manual: o material delas está nas filas do cliente e leva a data junto
  const cliPed=new Map(carteira.map(c=>[String(c.pedido),c.cliente]));
  const herdada=new Map();for(const x of manual.programacaoAnterior||[]){if(!x.faturarEm)continue;const c=cliPed.get(String(x.pedido))||manual.foraCarteira?.[x.pedido];if(!c)continue;const v=String(x.faturarEm).slice(0,10);if(!herdada.has(c)||herdada.get(c)<v)herdada.set(c,v)}
  const dataHerdada=cliente=>{let best;for(const [c,v]of herdada)if(mesmo(c,cliente)&&(!best||v>best))best=v;return best};
  const filas=[];
  for(const q of d.quadros||[]){if(!mapa[q.quadro]||!(num(q.kg)>0))continue;const fila=mapa[q.quadro];
   const pedFila=Object.entries(manual.pedidoFila||{}).find(([c])=>mesmo(c,q.cliente))?.[1];
   const base={fila,cliente:q.cliente,kg:num(q.kg),prioridade:manual.prioridadeFila?.[q.cliente],...(pedFila&&fila!=='FATURAMENTO HOJE'?{pedido:String(pedFila)}:{}),
    faturarEm:dataExata(fila,q.cliente)||(fila!=='FATURAMENTO HOJE'?dataHerdada(q.cliente):undefined)||dataFatHoje(q.cliente)};
   // 27/11/2026: perfil pintado da fila de embalagem (quando o robô publica cores_pintura) vira linha própria: fatura depois da pintura
   const pint=fila==='EMBALAGEM'&&q.cores_pintura&&typeof q.cores_pintura==='object'?Math.min(base.kg,Object.values(q.cores_pintura).reduce((s,v)=>s+Math.max(0,num(v)),0)):0;
   // cores do material (liga a fila ao pedido iniciado da mesma cor); embalado já está pronto e pode ser de qualquer cor
   const ks=o=>o&&typeof o==='object'?Object.keys(o).filter(k=>num(o[k])>0).map(up):[];
   base.cores=fila==='PINTURA'?ks(q.cores):fila==='EMBALADO'?['*']:fila==='EMBALAGEM'?['NT']:[];
   if(pint>=1){if(base.kg-pint>=1)filas.push({...base,kg:base.kg-pint});filas.push({...base,kg:pint,pintado:true,cores:ks(q.cores_pintura)})}else filas.push(base)}
  const hoje=manual.inicio||prog.inicio||new Date().toISOString().slice(0,10);
  // 03/12/2026 (Edvaldo): o faturamento de HOJE é exatamente o quadro FATURAMENTO PREVISTO do painel da conciliação (Visão Geral) publicado hoje,
  // já com as edições feitas no site (mover embalado para previsto, excluir cliente). Nada mais fatura hoje. A previsão do dia gerada no PC
  // (previsao_edicao) NÃO é usada: ela é congelada de manhã e não traz as edições do painel.
  const concHoje=String(d.resumo?.[0]?.data||'').slice(0,10)===hoje&&filas.some(f=>f.fila==='FATURAMENTO HOJE');
  return {parametros:{inicio:hoje,ultimoDiaFaturamento:(manual.ultimoDiaFaturamento&&String(manual.ultimoDiaFaturamento).slice(0,10)>=hoje?manual.ultimoDiaFaturamento:fimDoMes(hoje))/* 03/12/2026: último dia gravado que já passou (ex.: 30/11) vale o fim do mês corrente */,diasMin:15,dNatural:1,fator,...caps},
    carteira,feriados,diasExtra:DIAS_EXTRA,filas,capData:capData(hoje,feriados),hojeConciliacao:concHoje,programacao:manual.programacao||[],agrupados:manual.agrupados||AGRUPADOS_PADRAO,retirados:manual.retirados||[],
   foraCarteira:manual.foraCarteira||{},prioridadePintura:manual.prioridadePintura||[],
   jaProgramado:carteiraEm?(manual.programacaoAnterior||[]).filter(x=>String(x.dia)>=carteiraEm):[],
   carteiraInfo:{fonte:fonteItens,em:carteiraEm,texto:origem.carteira_em||null,rotulo:origem.fonte||null,itens:itens.length}};
 }
 // capacidade por dia da Carga vs Capacidade calculada no site: de hoje até a véspera do recesso (ou 30 dias), 2×12 h seg–sáb no período de 12 h,
 // senão 2×10 h seg–sex; domingo, feriado e recesso 0. P7/P4 = bruto × 85% × 90%; pintura = 450 × 90%.
 function capData(hoje,feriados){
  const off=new Set(feriados||[]),C=CAPACIDADE_SITE,out={P7:{},P4:{},Pintura:{}};
  const fim=hoje<C.inicioRecesso?iso(parse(C.inicioRecesso)-DAY):iso(parse(hoje)+30*DAY);
  for(let t=parse(hoje);t<=parse(fim);t+=DAY){const dt=iso(t),w=new Date(t).getUTCDay();
   const h=off.has(dt)?0:(dt>=PERIODO_12H[0]&&dt<=PERIODO_12H[1])?(w===0?0:HORAS_12H):(w===0||w===6?0:20);
   out.P7[dt]=Math.round(C.kgh.P7*C.liquido*C.atendimento*h*10)/10;out.P4[dt]=Math.round(C.kgh.P4*C.liquido*C.atendimento*h*10)/10;out.Pintura[dt]=Math.round(C.kgh.Pintura*C.pintura*h*10)/10}
  return out}
 function recesso(r){if(!r||r.length<2)return[];const out=[];for(let t=parse(r[0]);t<=parse(r[1]);t+=DAY)out.push(iso(t));return out}
 function fimDoMes(d){const t=new Date(parse(d));return iso(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0))}
 const AGRUPADOS_PADRAO=['AELSON TAVARES','TRUCKVAN','AUTOMETAL','LOJA DO VIDRACEIRO','BRASIL DE RONDONIA','PRONTO ALUMINIO'];

 const api={DIAS_EXTRA,calcular,calendario,daPublicacao,capacidades,AGRUPADOS_PADRAO};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.previaFaturamento=api;
})(typeof self!=='undefined'?self:this);
