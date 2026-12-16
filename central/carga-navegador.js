/* CARGA VS CAPACIDADE REFEITA NO SITE (pedido do Edvaldo, 15/12/2026: "não era pra termos essa inteligência no site?").
   O computador PCP continua COLETANDO (Acesys, SAP, Aureon) e publica, junto com o resultado, a ENTRADA do cálculo
   (resumo_diario.capacidade.entrada: carteira linha a linha com o saldo original, capacidade por dia de cada linha, fila de
   pintura já extrudada, dias de janeiro, limite de dezembro por cliente já resolvido). Este arquivo refaz no navegador,
   com as MESMAS regras de conciliacao/ppcp_web.py (carga_capacidade, _limite_dezembro_clientes, _janeiro_semanas,
   _separar_meses, ferramentas_carteira, ferramentas_por_mes), aplicando os itens desconsiderados gravados na Central
   (_gestao.itensDesconsiderados). Assim o Desconsiderar muda a Carga vs Capacidade, as somas P7/P4/pintura, janeiro e as
   listas por prensa NA HORA, sem esperar o PC. Só a cópia exibida muda; a publicação gravada não.
   Regras que NÃO mudam aqui (vêm prontas do PC): capacidade por dia (kg/h real, turnos, calendário, paradas), fila de
   pintura da Visão Geral, sobras congeladas de dezembro (se ativas, a linha congelada segue a regra do PC).
   Sem "entrada" (publicação antiga) nada é refeito e vale o número do PC. */
(()=>{
 'use strict';
 const r2=v=>Math.round((v+Number.EPSILON)*100)/100;
 const up=s=>String(s??'').trim().toUpperCase();
 const chaveDe=(fe,p)=>up(fe)+'|'+String(p??'').split('.')[0].trim();
 const segunda=iso=>{const d=new Date(iso+'T12:00:00Z'),w=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-w);return d.toISOString().slice(0,10)};
 const maisDias=(iso,n)=>{const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
 const semanaIso=iso=>{const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+3-(d.getUTCDay()+6)%7);const y0=Date.UTC(d.getUTCFullYear(),0,1,12);return Math.ceil(((d-y0)/864e5+1)/7)};
 const milhar=v=>Math.round(v).toLocaleString('pt-BR');
 const ordem=(a,b)=>{const ea=a.entrega||'9999-01-01',eb=b.entrega||'9999-01-01';return ea<eb?-1:ea>eb?1:a.pedido<b.pedido?-1:a.pedido>b.pedido?1:0};
 const ordenar=(l,f)=>l.map((x,i)=>[x,i]).sort((a,b)=>f(a[0],b[0])||a[1]-b[1]).map(x=>x[0]);

 /* aloca a fila (lista de kg) nos dias com capacidade, em ordem; devolve [kg que coube por item, último dia] */
 function alocar(dias,cap,uso,fila){
  const livres=dias.filter(x=>cap[x]-(uso[x]||0)>1e-6).map(x=>[x,cap[x]-(uso[x]||0)]);let i=0,ultimo=null;const coube=[];   // 15/12: desconta o já alocado (2ª passada)
  for(const kg of fila){let resto=kg;
   while(resto>1e-6&&i<livres.length){const usa=Math.min(resto,livres[i][1]);resto-=usa;livres[i][1]-=usa;ultimo=livres[i][0];uso[livres[i][0]]=(uso[livres[i][0]]||0)+usa;if(livres[i][1]<=1e-6)i++}
   coube.push(kg-resto)}
  return [coube,ultimo];
 }

 /* 16/12/2026 (Edvaldo): "desconsiderar desse mês não quer dizer que sai da programação, ele entra mês que vem e deve
    permanecer no número total". Só estes motivos tiram o item da carga; os outros tiram só de dezembro e o item vai
    para a reserva de janeiro (mesma lista em conciliacao/ppcp_web.py, MOTIVOS_SAEM_DA_CARGA). */
 const SAEM_DA_CARGA=new Set(['SALDO CANCELADO','SALDO RESIDUAL']);
 const saiDaCarga=m=>SAEM_DA_CARGA.has(String(m||'').trim().toUpperCase());

 function recalcular(cap0,decididos){
  const E=cap0&&cap0.entrada;if(!E||E.versao!==1||!Array.isArray(E.linhas))return null;
  // decididos: Map chave→motivo (Set antigo = sem motivo conhecido, tratado como "sai da carga")
  const D=decididos instanceof Map?decididos:new Map([...(decididos instanceof Set?decididos:[])].map(k=>[k,'SALDO CANCELADO'])),cap=structuredClone(cap0);
  const base=E.base,fim=E.fim,fimSeg=E.fim_seg,K=Object.keys(E.taxa),fimMax=Object.values(fim).sort().pop();
  const dias=Object.keys(E.cap_dia[K[0]]||{}).sort();
  // carteira (linha a linha) com o saldo original; desconsiderado: saldo cancelado/residual sai com saldo zero,
  // os demais motivos ficam com o saldo e vão para a reserva de janeiro (row.jan = motivo)
  const fora=new Map(),B=[];
  for(const l of E.linhas){const [ri,pedido,item,fe,kg,ent,pr,pint,status,cli,ch,lim,pcod,entrada,entrega]=l;
   const k=chaveDe(fe,pcod),row={ri,pedido,item,fe,kg:Number(kg),ent,pr,pint:!!pint,status,cli,ch,lim,pcod,entrada,entrega};
   if(D.has(k)){const motivo=D.get(k),sai=saiDaCarga(motivo);let x=fora.get(k);
    if(!x){x={chave:k,ferramenta:String(fe).trim(),pedido:pcod,cliente:cli,prensa:pr,motivo,destino:sai?'sai':'janeiro',kg:0,pintura_kg:0,na_carteira:true};fora.set(k,x)}
    x.kg+=row.kg;if(row.pint)x.pintura_kg+=row.kg;x.prensa=pr;x.cliente=cli||x.cliente;if(sai)row.kg=0;else row.jan=motivo}
   B.push(row)}
  const ativos=B.filter(r=>r.kg>0);
  // --- carga_capacidade ---
  let itens=[],itensRes=[];const reserva={P7:0,P4:0,Pintura:0};let semPrensa=0;
  for(const r of ativos){if(!r.pr)semPrensa+=r.kg;
   if(r.jan||(r.ent&&r.ent>fimSeg)){for(const k of [...(r.pr?[r.pr]:[]),...(r.pint?['Pintura']:[])])reserva[k]+=r.kg;
    itensRes.push({pedido:r.pedido,ferramenta:r.fe,kg:r.kg,entrega:r.ent,prensa:r.pr,pintura:r.pint,_ri:r.ri,...(r.jan?{desconsiderado:r.jan}:{})});continue}
   itens.push({pedido:r.pedido,item:r.item,ferramenta:r.fe,kg:r.kg,entrega:r.ent,prensa:r.pr,pintura:r.pint,status:r.status,cliente:r.cli,_ri:r.ri,ch:r.ch,lim:r.lim})}
  // limite de dezembro por cliente (_limite_dezembro_clientes)
  const limites=[];
  if(base.slice(5,7)==='12'){const grupos=new Map();
   for(const x of itens)if(x.ch&&x.lim!=null&&x.lim>=0){if(!grupos.has(x.ch))grupos.set(x.ch,[x.lim,[]]);grupos.get(x.ch)[1].push(x)}
   if(grupos.size){const tirar=new Set(),novos=[];
    for(const ch of [...grupos.keys()].sort()){const [lim,sel]=grupos.get(ch);let resto=lim,jan=0;
     for(const x of ordenar(sel,ordem)){const fica=Math.min(x.kg,Math.max(0,resto));resto-=fica;const vai=x.kg-fica;if(vai<=0.01)continue;
      jan+=vai;tirar.add(x);if(fica>0.01)novos.push({...x,kg:fica});
      for(const k of [...(x.prensa==='P7'||x.prensa==='P4'?[x.prensa]:[]),...(x.pintura?['Pintura']:[])])reserva[k]+=vai;
      itensRes.push({pedido:x.pedido,ferramenta:x.ferramenta,kg:vai,entrega:x.entrega,prensa:x.prensa,pintura:x.pintura,limite_dezembro:ch,_ri:x._ri})}
     const tot=sel.reduce((s,x)=>s+x.kg,0);
     limites.push({cliente:ch,limite_kg:r2(lim),carteira_dez_kg:r2(tot),em_dezembro_kg:r2(tot-jan),para_janeiro_kg:r2(jan),pedidos:[...new Set(sel.map(x=>x.pedido))].sort()})}
    itens=itens.filter(x=>!tirar.has(x)).concat(novos)}}
  const uso={};for(const k of K)uso[k]={};
  const cols=(cap0.semanas||[]).map(s=>{const c=structuredClone(s);for(const k of K){const v=c.linhas[k]||(c.linhas[k]={cap:0,dias:0});v.carga=0;v.entrega=0}return c});
  const semanas=cols.filter(s=>!s.recesso),recesso=cols.find(s=>s.recesso)||{recesso:true,linhas:Object.fromEntries(K.map(k=>[k,{cap:0,carga:0,entrega:0,dias:0}]))};
  const coluna=(k,ent)=>{if(!ent||ent<base)return semanas[0]||recesso;if(ent>fim[k])return recesso;for(const s of semanas)if(ent<=s.fim)return s;return recesso};
  const linhas={};
  // 1) pintura (gargalo): fila já extrudada primeiro
  const pint=ordenar(itens.filter(x=>x.pintura),ordem),filaKg=Number(E.fila_kg||0);
  let [coube,ultimo]=alocar(dias,E.cap_dia.Pintura,uso.Pintura,[filaKg,...pint.map(x=>x.kg)]);
  const filaCoube=coube[0],adiado={P7:0,P4:0,'':0},janPint=[];
  pint.forEach((x,i)=>{const c=coube[i+1];x.kg_ano=c;if(x.kg-c>0.01){adiado[x.prensa]+=x.kg-c;janPint.push({pedido:x.pedido,ferramenta:x.ferramenta,prensa:x.prensa||'sem prensa',kg:r2(x.kg-c),entrega:x.entrega||null})}});
  coluna('Pintura',null).linhas.Pintura.entrega+=filaKg;for(const x of pint)coluna('Pintura',x.entrega).linhas.Pintura.entrega+=x.kg;
  const somaC=coube.slice(1).reduce((s,v)=>s+v,0),totP=filaKg+pint.reduce((s,x)=>s+x.kg,0);
  linhas.Pintura={carga:r2(totP),cabe:r2(filaCoube+somaC),nao_cabe:r2(totP-filaCoube-somaC),fim_previsto:ultimo,fila_extrudada:r2(filaKg),
   itens:pint.length,pedidos:new Set(pint.map(x=>x.pedido)).size,atrasado:r2(pint.filter(x=>x.entrega&&x.entrega<base).reduce((s,x)=>s+x.kg,0))};
  // 2) extrusão: carga da prensa sem o saldo de pintura que foi para janeiro
  const janExt=[];
  for(const k of ['P7','P4']){const sel=ordenar(itens.filter(x=>x.prensa===k),ordem),fila=sel.map(x=>x.pintura?(x.kg_ano??x.kg):x.kg);
   let [cb,ult]=alocar(dias,E.cap_dia[k],uso[k],fila);
   sel.forEach((x,i)=>{x.kg_dez=cb[i];coluna(k,x.entrega).linhas[k].entrega+=fila[i];if(fila[i]-cb[i]>0.01)janExt.push({pedido:x.pedido,ferramenta:x.ferramenta,prensa:k,kg:r2(fila[i]-cb[i]),entrega:x.entrega||null})});
   // 15/12/2026 (Edvaldo, "Extrudar agora, pintar em janeiro"): pintado sem lugar na pintura usa a SOBRA da prensa, por entrega
   const sel2=sel.filter(x=>x.pintura&&x.kg-(x.kg_ano??x.kg)>0.01),fila2=sel2.map(x=>x.kg-(x.kg_ano??x.kg));
   const [cb2,ult2]=alocar(dias,E.cap_dia[k],uso[k],fila2);let antec=0;
   sel2.forEach((x,i)=>{const c=cb2[i];x.kg_antec=c;x.kg_dez=(x.kg_dez||0)+c;antec+=c;
    if(c>0.01){coluna(k,x.entrega).linhas[k].entrega+=c;const j=janPint.find(j=>j.pedido===x.pedido&&j.ferramenta===x.ferramenta&&j.prensa===k&&!('extrudado_dez' in j));if(j)j.extrudado_dez=r2(c)}});
   if(ult2&&(!ult||ult2>ult))ult=ult2;
   const tot=fila.reduce((s,v)=>s+v,0)+antec,sc=cb.reduce((s,v)=>s+v,0)+cb2.reduce((s,v)=>s+v,0);
   linhas[k]={carga:r2(tot),carteira:r2(sel.reduce((s,x)=>s+x.kg,0)),cabe:r2(sc),nao_cabe:r2(tot-sc),adiado_pintura:r2(adiado[k]),extrusao_antecipada:r2(antec),fim_previsto:ult,
    itens:sel.length,pedidos:new Set(sel.map(x=>x.pedido)).size,atrasado:r2(sel.filter(x=>x.entrega&&x.entrega<base).reduce((s,x)=>s+x.kg,0))}}
  for(const k of K){const L0=cap0.linhas?.[k]||{},novo={...L0,...linhas[k],reserva_janeiro:r2(reserva[k])};
   if(L0.congelado){const calc={};for(const f of ['cap','carga','cabe','nao_cabe','adiado_pintura'])if(f in novo)calc[f]=f==='cap'?(L0.calculado?.cap??L0.cap):novo[f];
    cap.linhas[k]={...L0,calculado:calc,reserva_janeiro:r2(reserva[k])}}
   else cap.linhas[k]=novo}
  // semanas: programado (uso) por semana, entrega, saldo e atraso acumulado
  for(const k of K){let ent=0,prog=0;for(const s of cols){const v=s.linhas[k];
   if(!s.recesso){const seg=segunda(s.ini);v.carga=Object.entries(uso[k]).filter(([x])=>x>=seg&&x<=s.fim).reduce((a,[,b])=>a+b,0)}
   ent+=v.entrega;prog+=v.carga;v.carga=r2(v.carga);v.entrega=r2(v.entrega);v.saldo=r2(v.cap-v.carga);v.atraso=r2(Math.max(0,ent-prog))}}
  cap.semanas=cols;
  cap.uso_dia=Object.fromEntries(['P7','P4'].map(k=>[k,Object.fromEntries(Object.keys(uso[k]).sort().map(x=>[x,r2(uso[k][x])]))]));
  cap.janeiro_pintura=ordenar(janPint,(a,b)=>b.kg-a.kg);cap.janeiro_extrusao=ordenar(janExt,(a,b)=>b.kg-a.kg);
  cap.pintura_adiada_sem_prensa=r2(adiado['']);cap.sem_prensa_kg=r2(semPrensa);cap.limites_dezembro=limites;
  if(Array.isArray(cap.premissas)){const i=cap.premissas.findIndex(x=>String(x).startsWith('Limite de dezembro por cliente'));
   const txt=limites.length?'Limite de dezembro por cliente (aba Regras e decisões): '+limites.map(x=>x.cliente+' até '+milhar(x.limite_kg)+' kg em dezembro (carteira de dezembro '+milhar(x.carteira_dez_kg)+' kg; '+milhar(x.para_janeiro_kg)+' kg passaram para janeiro)').join('; ')+'.':null;
   if(i>=0){if(txt)cap.premissas[i]=txt;else cap.premissas.splice(i,1)}else if(txt)cap.premissas.unshift(txt);
   const j=cap.premissas.findIndex(x=>String(x).startsWith('Itens desconsiderados')),dj=[...fora.values()].filter(x=>x.destino==='janeiro'),ds=[...fora.values()].filter(x=>x.destino==='sai');
   const tj=dj.reduce((s,x)=>s+x.kg,0),ts=ds.reduce((s,x)=>s+x.kg,0);
   const txt2=fora.size?'Itens desconsiderados na aba Ferramentas por prensa: '+milhar(tj)+' kg ('+dj.length+' itens) saem só de dezembro e entram na reserva de janeiro'+(ds.length?'; '+milhar(ts)+' kg ('+ds.length+' itens, saldo cancelado/residual) saem da carga':'')+'.':null;
   if(j>=0){if(txt2)cap.premissas[j]=txt2;else cap.premissas.splice(j,1)}else if(txt2)cap.premissas.push(txt2)}
  cap.janeiro=janeiroSemanas(E,K,pint,itens,janExt,itensRes,cap0.janeiro);
  // --- listas por prensa (ferramentas_carteira / _separar_meses / ferramentas_por_mes) ---
  const mes=separarMeses(ativos,itens,itensRes);
  const F0=cap0.ferramentas;
  if(F0){const meta=metaFerramentas(F0);cap.ferramentas=listaFerramentas(ativos,meta,F0,null,null);copiarCab(cap.ferramentas,F0);
   if(cap0.ferramentas_mes){const out={dez:listaFerramentas(ativos,meta,F0,mes,'dez'),jan:listaFerramentas(ativos,meta,F0,mes,'jan')};
    const ch=m=>new Set(['P7','P4','SEM'].flatMap(g=>out[m][g].itens.flatMap(x=>x.lista.map(p=>up(x.ferramenta)+'|'+p.pedido))));
    const amb=new Set([...ch('dez')].filter(k=>ch('jan').has(k)));
    for(const m of ['dez','jan']){for(const g of ['P7','P4','SEM'])for(const x of out[m][g].itens)for(const p of x.lista){const k=up(x.ferramenta)+'|'+p.pedido;if(amb.has(k))p.parcial=true;if(meta.novo.has(k))p.novo=true}
     const Fm=cap0.ferramentas_mes[m]||{};copiarCab(out[m],Fm);out[m].ferramentaria_lida=Fm.ferramentaria_lida??F0.ferramentaria_lida;out[m].trocas=Fm.trocas??F0.trocas}
    cap.ferramentas_mes=out}}
  cap.desconsiderados=[...fora.values()].map(x=>({...x,kg:r2(x.kg),pintura_kg:r2(x.pintura_kg)}));
  for(const [k,m] of D)if(!fora.has(k)){const [fe,p]=k.split('|');cap.desconsiderados.push({chave:k,ferramenta:fe,pedido:p,cliente:'',prensa:'',motivo:m,destino:saiDaCarga(m)?'sai':'janeiro',kg:0,pintura_kg:0,na_carteira:false})}
  cap.desconsiderados.sort((a,b)=>(b.kg-a.kg)||(a.chave<b.chave?-1:1));
  cap.recalculado_no_site=true;
  return {cap,ativos};
 }

 function janeiroSemanas(E,K,pint,itens,janExt,itensRes,J0){
  const J=E.janeiro,ini=J.inicio,dias=J.dias,smin=J.semanas_min||4,smax=J.semanas_max||8;
  const capd=Object.fromEntries(K.map(k=>[k,Object.fromEntries(dias.map(x=>[x,J.cap_dia[k]]))])),uso=Object.fromEntries(K.map(k=>[k,{}]));
  let fila=[];
  for(const x of pint){const kg=x.kg-(x.kg_ano??x.kg);if(kg>0.01)fila.push({prensa:x.prensa,pintura:true,kg,entrega:x.entrega,pedido:x.pedido,antec:x.kg_antec||0})}
  for(const x of janExt)fila.push({prensa:x.prensa,pintura:false,kg:x.kg,entrega:x.entrega,pedido:x.pedido});
  for(const x of itensRes)fila.push({prensa:x.prensa,pintura:x.pintura,kg:x.kg,entrega:x.entrega,pedido:x.pedido});
  fila=ordenar(fila,ordem);
  const pf=fila.filter(x=>x.pintura),[cp,up_]=alocar(dias,capd.Pintura,uso.Pintura,pf.map(x=>x.kg));pf.forEach((x,i)=>x.kg_jan=cp[i]);
  const soma=a=>a.reduce((s,v)=>s+v,0),linhas={Pintura:{carga:r2(soma(pf.map(x=>x.kg))),cabe:r2(soma(cp)),depois:r2(soma(pf.map(x=>x.kg))-soma(cp)),fim_previsto:up_}};
  for(const k of ['P7','P4']){const sel=fila.filter(x=>x.prensa===k),kgs=sel.map(x=>x.pintura?Math.max(0,(x.kg_jan??x.kg)-(x.antec||0)):x.kg),[cb,ul]=alocar(dias,capd[k],uso[k],kgs);
   const tk=soma(sel.map(x=>x.kg-(x.antec||0)));   // 15/12: o extrudado em dezembro a prensa de janeiro não extruda de novo
   linhas[k]={carga:r2(tk),cabe:r2(soma(cb)),depois:r2(tk-soma(cb)),fim_previsto:ul}}
  const usados=K.flatMap(k=>Object.keys(uso[k])).sort(),ultUso=usados.length?usados[usados.length-1]:ini;
  const n=Math.max(smin,Math.floor((Date.parse(ultUso)-Date.parse(ini))/864e5/7)+1),semanas=[];
  for(let w=0;w<Math.min(n,smax);w++){const seg=maisDias(ini,7*w),sex=maisDias(seg,4),du=dias.filter(x=>x>=seg&&x<=sex);
   const dm=x=>x.slice(8,10)+'/'+x.slice(5,7),rot=du.length?(du[0].slice(5,7)===du[du.length-1].slice(5,7)?du[0].slice(8,10):dm(du[0]))+'–'+dm(du[du.length-1]):dm(seg);
   semanas.push({id:'S'+String(semanaIso(seg)).padStart(2,'0'),ini:seg,fim:maisDias(seg,6),rotulo:rot,linhas:Object.fromEntries(K.map(k=>[k,{cap:r2(du.reduce((s,x)=>s+capd[k][x],0)),carga:r2(Object.entries(uso[k]).filter(([x])=>x>=seg&&x<=sex).reduce((s,[,v])=>s+v,0)),entrega:0,dias:du.length}]))})}
  for(const x of fila){const ks=[...(x.prensa==='P7'||x.prensa==='P4'?[x.prensa]:[]),...(x.pintura?['Pintura']:[])];let alvo=semanas[0];
   if(x.entrega&&x.entrega>=ini){alvo=semanas[semanas.length-1];for(const s of semanas)if(x.entrega<=s.fim){alvo=s;break}}
   for(const k of ks)alvo.linhas[k].entrega+=x.kg-(k!=='Pintura'?(x.antec||0):0)}
  for(const k of K){let ea=0,pa=0;for(const s of semanas){const v=s.linhas[k];ea+=v.entrega;pa+=v.carga;v.entrega=r2(v.entrega);v.saldo=r2(v.cap-v.carga);v.atraso=r2(Math.max(0,ea-pa))}
   linhas[k].cap=r2(semanas.reduce((s,x)=>s+x.linhas[k].cap,0));linhas[k].cap_dia=r2(J.cap_dia[k])}
  return {inicio:ini,semanas,linhas,fim_horizonte:semanas.length?semanas[semanas.length-1].fim:ini};
 }

 function separarMeses(ativos,itens,itensRes){
  const sai=new Map();for(const r of ativos)sai.set(r.ri,{dez:0,jan:0,kg:r.kg,motivos:[]});
  const mot=(ri,m)=>{const v=sai.get(ri);if(v&&!v.motivos.includes(m))v.motivos.push(m)};
  for(const x of itens){if(!sai.has(x._ri))continue;let dez;
   if(x.prensa==='P7'||x.prensa==='P4'){dez=x.kg_dez??0;const ef=x.pintura?(x.kg_ano??x.kg):x.kg;if(x.pintura&&x.kg-ef>0.01)mot(x._ri,'pintura cheia');if((x.kg_antec||0)>0.01)mot(x._ri,'extruda em dezembro, pinta em janeiro');if(ef-(dez-(x.kg_antec||0))>0.01)mot(x._ri,'sem capacidade na '+x.prensa)}
   else{dez=x.pintura?(x.kg_ano??x.kg):x.kg;if(x.kg-dez>0.01)mot(x._ri,'pintura cheia')}
   sai.get(x._ri).dez+=dez}
  for(const x of itensRes){if(x.desconsiderado)mot(x._ri,'desconsiderado: '+String(x.desconsiderado).toLowerCase());else if(x.limite_dezembro)mot(x._ri,'limite de dezembro '+x.limite_dezembro);else mot(x._ri,'entrega '+(x.entrega?x.entrega.slice(5,7)+'/'+x.entrega.slice(0,4):'2027'))}
  for(const v of sai.values()){v.dez=Math.min(v.kg,Math.max(0,v.dez));v.jan=v.kg-v.dez}
  return sai;
 }

 function metaFerramentas(F0){const m=new Map(),novo=new Set();
  for(const g of ['P7','P4','SEM'])for(const x of F0[g]?.itens||[]){m.set(up(x.ferramenta),{outra:x.outra??null,matriz:x.matriz||[],trocada:x.trocada??null});for(const p of x.lista||[])if(p.novo)novo.add(up(x.ferramenta)+'|'+p.pedido)}
  return {m,novo}}
 function copiarCab(F,F0){for(const k of ['ferramentaria_lida','trocas','carteira_em','fonte_carteira','anterior'])if(k in F0)F[k]=F0[k]}
 function listaFerramentas(ativos,meta,F0,peso,mes){
  const grupos={P7:new Map(),P4:new Map(),SEM:new Map()};
  for(const r of ativos){let kg=r.kg;if(peso){const v=peso.get(r.ri);kg=v?v[mes]:0;if(kg<=0.01)continue}
   const fe=String(r.fe||'').trim()||'(sem ferramenta)',g=r.pr==='P7'||r.pr==='P4'?r.pr:'SEM';
   let x=grupos[g].get(fe);if(!x){x={kg:0,pedidos:new Set(),clientes:new Map(),pintura:0,lista:new Map()};grupos[g].set(fe,x)}
   x.kg+=kg;x.pedidos.add(r.pcod);const cli=String(r.cli||'').trim()||'Cliente não informado';x.clientes.set(cli,(x.clientes.get(cli)||0)+kg);
   let p=x.lista.get(r.pcod);if(!p){p={pedido:r.pcod,cliente:cli,kg:0,entrada:null,entrega:null,entrega_pcp:null};x.lista.set(r.pcod,p)}
   p.kg+=kg;
   if(peso&&mes==='jan'){p.motivos??=[];for(const m of peso.get(r.ri).motivos)if(!p.motivos.includes(m))p.motivos.push(m)}
   for(const [k,v] of [['entrada',r.entrada],['entrega',r.entrega],['entrega_pcp',r.ent]])if(v)p[k]=!p[k]||v<p[k]?v:p[k];
   if(r.pint)x.pintura+=kg}
  const out={};
  for(const g of ['P7','P4','SEM']){const lst=[];
   for(const [fe,x] of grupos[g]){const md=meta.m.get(up(fe))||{};
    lst.push({ferramenta:fe,kg:r2(x.kg),pedidos:x.pedidos.size,pintura_kg:r2(x.pintura),
     clientes:ordenar([...x.clientes],(a,b)=>b[1]-a[1]).map(([c,k])=>({cliente:c,kg:r2(k)})),
     lista:ordenar([...x.lista.values()],(a,b)=>b.kg-a.kg).map(p=>({...p,kg:r2(p.kg)})),
     outra:g==='SEM'?null:(md.outra??null),matriz:md.matriz||[],trocada:md.trocada??null})}
   const ord=ordenar(lst,(a,b)=>b.kg-a.kg);
   const G=[...grupos[g].values()];
   out[g]={kg:r2(ord.reduce((s,y)=>s+y.kg,0)),ferramentas:ord.length,pedidos:new Set(G.flatMap(x=>[...x.pedidos])).size,
    clientes:new Set(G.flatMap(x=>[...x.clientes.keys()])).size,com_outra:ord.filter(y=>y.outra).length,itens:ord}}
  if(!peso){for(const g of ['P7','P4','SEM'])for(const x of out[g].itens){const o=(F0[g]?.itens||[]).find(y=>up(y.ferramenta)===up(x.ferramenta));
   if(o)for(const p of x.lista){const q=(o.lista||[]).find(y=>y.pedido===p.pedido);if(q){if('antes_kg' in q)p.antes_kg=q.antes_kg;if('novo' in q)p.novo=q.novo}}}}
  return out;
 }

 /* carteira da Reunião (cards P7/P4/pintura): mesma conta do PC (cart), refeita sem os desconsiderados */
 function carteiraReuniao(ativos,E,C0){if(!C0)return C0;
  const corte=E.corte,extra=Number(E.fila_extra||0);
  const cart=f=>{const o={};for(const p of ['P7','P4']){const sel=ativos.filter(r=>r.pr===p&&f(r));o[p]={kg:r2(sel.reduce((s,r)=>s+r.kg,0)),pedidos:new Set(sel.map(r=>r.pedido)).size}}
   const sel=ativos.filter(r=>r.pint&&f(r));o.Pintura={kg:r2(sel.reduce((s,r)=>s+r.kg,0)+extra),pedidos:new Set(sel.map(r=>r.pedido)).size,fila_extra_kg:r2(extra)};return o};
  return {...C0,...(corte?{mes:cart(r=>r.ent&&r.ent<=corte&&!r.jan)}:{}),total:cart(()=>true),liberada:cart(r=>String(r.status||'').startsWith('LIBERADO'))};
 }

 /* Snapshot exibido: devolve uma cópia com a carga refeita, ou o próprio snap quando não há entrada. */
 function aplicarNoSnapshot(snap){try{
  const cap0=snap?.resumo_diario?.capacidade;if(!cap0?.entrada)return snap;
  const G=snap?._gestao?.itensDesconsiderados||{},D=new Map();
  for(const [k,v] of Object.entries(G))if(v&&v.motivo)D.set(chaveDe(v.ferramenta||k.split('|')[0],v.pedido||k.split('|')[1]),v.motivo);
  const r=recalcular(cap0,D);if(!r)return snap;
  const out={...snap,resumo_diario:{...snap.resumo_diario,capacidade:r.cap}};
  if(snap.resumo_diario.reuniao?.carteira&&r.cap.entrada.corte!==undefined)out.resumo_diario.reuniao={...snap.resumo_diario.reuniao,carteira:carteiraReuniao(r.ativos,r.cap.entrada,snap.resumo_diario.reuniao.carteira)};
  delete out.resumo_diario.capacidade.entrada;      // a cópia exibida não precisa da entrada
  return out;
 }catch(e){console.warn('Carga vs Capacidade não refeita no site; vale a do PC',e);return snap}}

 window.cargaNavegador={recalcular,aplicarNoSnapshot,chaveDe,saiDaCarga};
})();
