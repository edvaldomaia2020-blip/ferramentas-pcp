/* DISTRIBUIÇÃO AUTOMÁTICA DE DEZEMBRO (pedido do Edvaldo 03/12/2026).
   Entrada: prioridades combinadas com o comercial em 02/12 (pedido, semana, kg na P7 e na P4, na ordem das linhas).
   Regras:
   - Capacidade por dia = a mesma da CARGA VS CAPACIDADE publicada (resumo_diario.capacidade.cap_data):
     03 a 16/12, 2 turnos de 12 h, segunda a sábado, domingo parado; P7 727 kg/h, P4 337 kg/h, pintura 405 kg/h.
   - Ordem: semana marcada, depois a ordem das linhas. Cada pedido começa no 1º dia da sua semana
     (ou antes, se `antecipar` e houver capacidade livre); o que não cabe no dia passa para o seguinte.
   - Turno Dia primeiro (metade da capacidade do dia), depois Noite.
   - Prensa da planilha até o saldo atual da carteira; o excedente vai para a outra prensa, sempre limitado ao saldo.
   - Pintura é o gargalo: a fila atual (pintura + embalagem pintada) pinta primeiro; o pintado produzido entra
     na pintura no dia seguinte, na ordem de prioridade. O pintado que não pinta até o último dia vai para
     janeiro e sai da prensa. Linhas já lançadas de outros pedidos ficam e ocupam a capacidade antes.
   Função pura: não grava nada; o resultado vira linhas da MONTAR PROGRAMAÇÃO e só vale depois de SALVAR. */
(function(root){
 'use strict';
 // [pedido, início da semana, P7 kg, P4 kg, cliente] — ordem = prioridade dentro da semana
 const PLANO=[
  ["13437", "2026-12-03", 0, 700.6, "ADSN SELANTES E ACESSORIOS"],
  ["13438", "2026-12-03", 0, 1688.4, "ADSN SELANTES E ACESSORIOS"],
  ["13439", "2026-12-03", 333.5, 402.5, "ADSN SELANTES E ACESSORIOS"],
  ["13440", "2026-12-03", 333.5, 742.7, "ADSN SELANTES E ACESSORIOS"],
  ["13441", "2026-12-03", 0, 200, "ADSN SELANTES E ACESSORIOS"],
  ["13521", "2026-12-03", 1300, 100, "WPS ESQUADRIAS"],
  ["13522", "2026-12-07", 600, 0, "WPS ESQUADRIAS"],
  ["13523", "2026-12-03", 0, 200, "WPS ESQUADRIAS"],
  ["13623", "2026-12-03", 7200, 2600, "PEREIRA BRITO"],
  ["13580", "2026-12-03", 0, 8070.3, "TOPLUZ"],
  ["13572", "2026-12-03", 0, 800, "CERTEC"],
  ["13549", "2026-12-07", 1178, 5457.59, "ECOLOGICO LOCACAO E SERVICOS"],
  ["13583", "2026-12-03", 0, 300, "ECOLOGICO LOCACAO E SERVICOS"],
  ["13510", "2026-12-14", 3800, 2800, "PRONTO ALUMINIO"],
  ["13511", "2026-12-07", 7200, 2200, "PRONTO ALUMINIO"],
  ["13527", "2026-12-14", 14800, 0, "AELSON TAVARES"],
  ["13674", "2026-12-03", 5363, 0, "PALMEIRA REBOQUES"],
  ["13613", "2026-12-03", 274, 0, "NEW SIDER (OSASCO)"],
  ["13575", "2026-12-03", 440, 0, "RODOBERG IMPLEMENTOS RODOVIARI"],
  ["13644", "2026-12-03", 9818, 0, "DURAES FILIAL (DECTEMPER)"],
  ["13640", "2026-12-03", 365, 0, "FIX 0004-14"],
  ["13639", "2026-12-03", 400, 0, "RODOVTRUCK"],
  ["13552", "2026-12-03", 1220, 0, "AUTOMETAL"],
  ["13661", "2026-12-03", 389, 0, "AUTO SIDER"],
  ["13496", "2026-12-03", 384.48, 0, "VICUNHA"],
  ["13328", "2026-12-03", 3450, 0, "TRUCKVAN"],
  ["13561", "2026-12-07", 5000, 1000, "PRONTO ALUMINIO"],
  ["13562", "2026-12-07", 6300, 2700, "PRONTO ALUMINIO"],
  ["13527", "2026-12-07", 0, 14900, "AELSON TAVARES"],
  ["13567", "2026-12-07", 3500, 0, "MGM"],
  ["13568", "2026-12-07", 1500, 0, "MGM"],
  ["13569", "2026-12-07", 13300, 0, "MGM"],
  ["13597", "2026-12-07", 4812, 1373.4, "ACO FORT ESTUFAS"],
  ["13672", "2026-12-07", 5900, 0, "TS TECH"],
  ["13649", "2026-12-07", 920, 300, "MUNDIAL COLOR PERFIS"],
  ["13650", "2026-12-07", 600, 300, "MUNDIAL COLOR PERFIS"],
  ["13651", "2026-12-07", 1100, 0, "MUNDIAL COLOR PERFIS"],
  ["13624", "2026-12-07", 7300, 3000, "PEREIRA BRITO"],
  ["13495", "2026-12-07", 0, 300, "JOMARCA"],
  ["13608", "2026-12-07", 0, 390, "JOMARCA"],
  ["13664", "2026-12-07", 0, 885.81, "JOMARCA"],
  ["13665", "2026-12-07", 0, 1680, "JOMARCA"],
  ["13653", "2026-12-07", 1148, 0, "CR PARTS"],
  ["13637", "2026-12-07", 500, 0, "DOBRE EIXO"],
  ["13638", "2026-12-07", 1000, 0, "DOBRE EIXO"],
  ["13652", "2026-12-07", 1000, 0, "DOBRE EIXO"],
  ["13646", "2026-12-14", 4100, 0, "MGM"],
  ["13645", "2026-12-14", 0, 400, "MGM"],
  ["13626", "2026-12-14", 0, 1798.01, "BALUARTE"],
  ["13641", "2026-12-14", 600, 0, "FORCE LIFT"],
  ["13656", "2026-12-14", 936, 4283.4, "LOJA DO VIDRACEIRO"],
  ["13627", "2026-12-14", 1320.3, 1530, "METAL PRYME ESTUFAS AGRICOLAS"],
  ["13516", "2026-12-14", 2000, 0, "TRUCKVAN"],
  ["13642", "2026-12-14", 314.83, 0, "XBAR"],
  ["13643", "2026-12-14", 1859.31, 0, "XBAR"],
  ["13475", "2026-12-14", 900, 0, "BBTEC BARRAMENTOS"],
  ["13476", "2026-12-14", 750, 0, "BBTEC BARRAMENTOS"],
  ["13537", "2026-12-14", 3290, 0, "BBTEC BARRAMENTOS"],
  ["13595", "2026-12-14", 1250, 0, "BBTEC BARRAMENTOS"],
  ["13655", "2026-12-14", 900, 0, "BBTEC BARRAMENTOS"],
  ["13666", "2026-12-14", 1450, 0, "BBTEC BARRAMENTOS"],
  ["13667", "2026-12-14", 300, 0, "BBTEC BARRAMENTOS"]
 ];
 const SEMANAS={'2026-12-03':'03–06/12','2026-12-07':'07–13/12','2026-12-14':'14–16/12'};
 const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
 function distribuir(o){
  const capData=o.capData||{},hoje=o.hoje,antecipar=!!o.antecipar;
  const dias=Object.keys(capData.P7||{}).filter(d=>d>=hoje).sort();
  if(!dias.length)throw Error('A Carga vs Capacidade publicada não traz a capacidade por dia (cap_data).');
  const cap=(pr,d)=>num(capData[pr]?.[d]);
  const uso={P7:{},P4:{}},usoT={};const add=(m,k,v)=>{m[k]=(m[k]||0)+v};
  const turnoLivre=(pr,d,t)=>cap(pr,d)/2-(usoT[pr+d+t]||0);
  // carteira atual por pedido e prensa (kg e pintado)
  const cart=new Map();
  for(const c of o.carteira||[]){const p=String(c.pedido??'').trim(),pr=c.prensa==='P7'||c.prensa==='P4'?c.prensa:'';if(!p||!pr||!(num(c.kg)>0))continue;
   const x=cart.get(p)||{P7:0,P4:0,pintP7:0,pintP4:0,cliente:c.cliente||''};x[pr]+=num(c.kg);if(!c.natural)x['pint'+pr]+=num(c.kg);cart.set(p,x)}
  const plano=(o.plano||PLANO).map((x,i)=>({ordem:i,pedido:String(x[0]),semana:x[1],P7:num(x[2]),P4:num(x[3]),cliente:x[4]||''}))
   .sort((a,b)=>a.semana<b.semana?-1:a.semana>b.semana?1:a.ordem-b.ordem);
  // pedidos da lista + pedidos tirados da lista (as linhas deles também saem; o saldo volta para os pendentes)
  const doPlano=new Set([...plano.map(x=>x.pedido),...(o.substituir||[]).map(String)]);
  // linhas já lançadas de outros pedidos ficam (hoje em diante) e ocupam a capacidade
  const mantidas=(o.existentes||[]).filter(l=>l.dia>=hoje&&!doPlano.has(String(l.pedido)));
  const removidas=(o.existentes||[]).filter(l=>l.dia>=hoje&&doPlano.has(String(l.pedido)));
  for(const l of mantidas)for(const pr of ['P7','P4']){const kg=num(l[pr.toLowerCase()]);if(kg>0){add(uso[pr],l.dia,kg);add(usoT,pr+l.dia+(l.turno==='Noite'?'Noite':'Dia'),kg)}}
  // pintura: fila atual primeiro
  const pint={};let fila=num(o.filaPintura);
  for(const d of dias){const t=Math.min(fila,cap('Pintura',d));pint[d]=t;fila-=t}
  const filaSobra=fila;
  const pintar=(kg,dDisp)=>{let rest=kg;for(const d of dias){if(d<dDisp)continue;const f=cap('Pintura',d)-pint[d];if(f<0.5)continue;const t=Math.min(f,rest);pint[d]+=t;rest-=t;if(rest<0.01)break}return rest};
  const prox=d=>dias.find(x=>x>d)||'9999-12-31';
  for(const l of mantidas){const c=cart.get(String(l.pedido));if(!c)continue;for(const pr of ['P7','P4']){const kg=num(l[pr.toLowerCase()]);if(kg>0&&c[pr]>0)pintar(kg*c['pint'+pr]/c[pr],prox(l.dia))}}
  const linhas=[],janeiro=[],avisos=[],resumo=[];
  const usado=new Map(); // pedido|prensa -> kg já distribuído (pedido repetido em duas semanas)
  for(const p of plano){
   const c=cart.get(p.pedido);
   if(!c){avisos.push(p.pedido+' '+p.cliente+': sem saldo na carteira a produzir (já produzido ou fora da carteira), não entrou.');resumo.push({ordem:p.ordem,pedido:p.pedido,cliente:p.cliente,semana:p.semana,P7:0,P4:0,janeiro:0,ini:null,fim:null,semSaldo:true});continue}
   const saldo=pr=>Math.max(0,c[pr]-(usado.get(p.pedido+'|'+pr)||0));
   // prensa da planilha até o saldo; excedente vai para a outra prensa
   const q={P7:Math.min(p.P7,saldo('P7')),P4:Math.min(p.P4,saldo('P4'))};
   const exc={P7:p.P7-q.P7,P4:p.P4-q.P4};
   const mv7=Math.min(exc.P4,saldo('P7')-q.P7),mv4=Math.min(exc.P7,saldo('P4')-q.P4);
   q.P7+=Math.max(0,mv7);q.P4+=Math.max(0,mv4);
   const perdido=p.P7+p.P4-q.P7-q.P4;
   if(Math.abs(q.P7-p.P7)>1||Math.abs(q.P4-p.P4)>1)avisos.push(p.pedido+' '+p.cliente+': planilha P7 '+Math.round(p.P7)+' / P4 '+Math.round(p.P4)+' kg; saldo atual na carteira P7 '+Math.round(saldo('P7'))+' / P4 '+Math.round(saldo('P4'))+' kg → lançado P7 '+Math.round(q.P7)+' / P4 '+Math.round(q.P4)+(perdido>1?' ('+Math.round(perdido)+' kg a menos: já produzido)':'')+'.');
   const r={ordem:p.ordem,pedido:p.pedido,cliente:c.cliente||p.cliente,semana:p.semana,P7:0,P4:0,janeiro:0,ini:null,fim:null};
   for(const pr of ['P7','P4']){
    let kg=q[pr];if(kg<1)continue;
    const frac=c[pr]>0?c['pint'+pr]/c[pr]:0;
    const ini=antecipar?dias[0]:(p.semana<dias[0]?dias[0]:p.semana);
    // tenta alocar; se o pintado não pinta até o fim, tira esse kg do fim e tenta de novo (vai p/ janeiro)
    let aloc=[],jan=0;
    for(let tent=0;tent<4;tent++){
     aloc=[];let rest=kg;const tmpT={};
     for(const d of dias){if(d<ini)continue;
      for(const t of ['Dia','Noite']){const f=turnoLivre(pr,d,t)-(tmpT[d+t]||0);if(f<1||rest<1)continue;const v=Math.min(f,rest);aloc.push({d,t,v});tmpT[d+t]=(tmpT[d+t]||0)+v;rest-=v}
      if(rest<1)break}
     const naoCabe=rest;
     if(frac<=0){jan=naoCabe;break}
     // simula a pintura numa cópia
     const salvo={...pint};let falta=0;for(const a of aloc)falta+=pintar(a.v*frac,prox(a.d));
     Object.assign(pint,salvo);
     if(falta<1||tent===3){for(const a of aloc)pintar(a.v*frac,prox(a.d));jan=naoCabe+(tent===3?falta/frac:0);
      if(tent===3&&falta>=1){let tirar=falta/frac;while(tirar>0.5&&aloc.length){const a=aloc[aloc.length-1],u=Math.min(a.v,tirar);a.v-=u;tirar-=u;if(a.v<1)aloc.pop()}}
      break}
     kg=Math.max(0,kg-falta/frac);jan=q[pr]-kg;
    }
    jan=Math.max(jan,q[pr]-aloc.reduce((s,a)=>s+a.v,0));
    for(const a of aloc){add(uso[pr],a.d,a.v);add(usoT,pr+a.d+a.t,a.v);
     const v=Math.ceil(a.v-1e-6);if(v<1)continue;
     linhas.push({dia:a.d,turno:a.t,pedido:p.pedido,p7:pr==='P7'?v:0,p4:pr==='P4'?v:0});
     r[pr]+=v;if(!r.ini||a.d<r.ini)r.ini=a.d;if(!r.fim||a.d>r.fim)r.fim=a.d}
    usado.set(p.pedido+'|'+pr,(usado.get(p.pedido+'|'+pr)||0)+q[pr]);
    if(jan>=1){r.janeiro+=jan;janeiro.push({pedido:p.pedido,cliente:r.cliente,prensa:pr,kg:Math.round(jan),motivo:frac>0?'pintura cheia até '+dias[dias.length-1].slice(8,10)+'/12':'prensa cheia'})}
   }
   resumo.push(r);
  }
  // junta linhas iguais (mesmo dia, turno, pedido, prensa)
  const m=new Map();for(const l of linhas){const k=l.dia+'|'+l.turno+'|'+l.pedido+'|'+(l.p7?'7':'4');const x=m.get(k);if(x){x.p7+=l.p7;x.p4+=l.p4}else m.set(k,{...l})}
  const total=pr=>Object.values(uso[pr]).reduce((s,v)=>s+v,0),capTot=pr=>dias.reduce((s,d)=>s+cap(pr,d),0);
  return {linhas:[...m.values()],mantidas,removidas,janeiro,avisos,resumo,dias,filaSobra,
   porDia:dias.map(d=>({dia:d,P7:uso.P7[d]||0,P4:uso.P4[d]||0,Pintura:pint[d]||0,capP7:cap('P7',d),capP4:cap('P4',d),capPintura:cap('Pintura',d)})),
   totais:{P7:total('P7'),P4:total('P4'),Pintura:dias.reduce((s,d)=>s+(pint[d]||0),0),capP7:capTot('P7'),capP4:capTot('P4'),capPintura:capTot('Pintura')}};
 }
 const api={PLANO,SEMANAS,distribuir};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.distribuirDezembro=api;
})(typeof self!=='undefined'?self:this);
