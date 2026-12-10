/* 07/12/2026 (Edvaldo, P10/P12/P17): aba REGRAS E DECISÕES. Só o acesso pessoal do Edvaldo.
   Lê e grava pelo serviço local do computador PCP (127.0.0.1:8771, regras_central.py). Salvar não coleta nem publica:
   o robô usa as regras na próxima rodada (02 / PUBLICAR).
   10/12/2026 (Edvaldo, estudo de 09/12): SOBRAS DE DEZEMBRO CONGELADAS (provisório), seção congelado_dezembro.
   10/12/2026 (Edvaldo, comercial): coluna Limite dez. kg por cliente (MGM 5.000 kg), lida pela Carga vs Capacidade.
   07/12/2026: a VERIFICAR REJEIÇÃO saiu da Visão Geral e veio para cá (marcar REJEITADO/SUCATA, MANTER/EXCLUIR por pedido/item). */
(()=>{
 'use strict';
 const PCT=new Set(['excesso_pedido_pct','fat_min_produzido','fat_min_embalado','pintura_tol_pct','fechar_pct_faturado']);
 const NOMES={fila_embalagem_dias_max:'Fila de embalagem: dias máximos sem resposta',fila_embalagem_min_kg:'Fila de embalagem: kg mínimo por item',excesso_pedido_pct:'Excesso de produção aceito no pedido (%)',fat_min_produzido:'Faturar quando faturável ≥ % do pedido',fat_min_embalado:'Faturar quando embalado ≥ % do produzido',pintura_tol_pct:'Tolerância de retorno da pintura (%)',tarugo_horas_min:'Alerta de tarugo abaixo de (horas)',fechar_pct_faturado:'Propor fechar saldo com faturado ≥ (%)',saldo_pos_nf_max_kg:'Sobra depois de NF do pedido que sai do previsto (até kg)'};
 const DIAS=['seg','ter','qua','qui','sex'];
 /* 08/12/2026 (Edvaldo: "criar regras em vez de ajustar caso a caso"): regras automáticas que estão no código do robô
    (carteira_corrigida.py / sincronização). Ficam listadas aqui para consulta; mudar uma delas exige pedido ao Claude. */
 const REGRAS_ROBO=[
  ['08/12/2026','Embalado maior que o extrudado não vira estoque nem previsto','Item que já saiu todo em nota e ainda mostra embalado no Acesys: o excesso sai do embalado e do previsto e vai para conferência (volume apontado em dobro ou no pedido errado). Tolerância 30 kg ou 3% do extrudado; não vale para retorno pintado.','Vitrine 13469/7 ETG-026 (1.015 kg), Rodos 13587/6 (122 kg)'],
  ['08/12/2026','Fila de embalagem confere por cliente + perfil + corte + cor, juntando pedidos','Quando a produção foi apontada num pedido e a embalagem do mesmo material em outro pedido do mesmo cliente, o embalado a mais de um abate a sobra sem embalar do outro.','Durães EVT-019 13541/13644 (609 → 83 kg)'],
  ['08/12/2026','Ajuste da Central só vale com decisão sua registrada','Editar, ajustar, excluir ou mover ainda ativo. Sem decisão registrada vale a coleta; quando um movimento vence, o total que ele travou vence junto. Embalado colocado à mão vence quando a NF do cliente cobre (pedido > razão social > nome; tolerância 2% ou 30 kg).','Persap 505 kg no embalado; Durães 3.397,6 kg na fila e 3.773 kg no embalado'],
  ['08/12/2026','Sincronização não grava posição antiga como ajuste','Se o computador PCP tem coleta mais nova e houve mudança online, entra só o que foi mudado online; posição online anterior à importação é descartada.','07/12 15:40: sincronização trouxe a posição 318 (coleta de 04/12) e congelou os números'],
  ['08/12/2026','Nota fiscal só baixa uma vez','A regra da NF do pedido da pintura sem a cor usa só a parte da nota que ainda não foi abatida do pedido.','Britos 13679: NF 5.642 kg baixava 4.578 kg e depois mais 5.616 kg (5.616 kg voltaram)']
 ];
 const regrasRobo=(esc,table)=>'<h3>REGRAS AUTOMÁTICAS DO ROBÔ</h3><p class="cv-note">Valem para todos os clientes, em toda rodada. Para mudar, peça ao Claude no chat.</p>'
  +table(['Desde','Regra','Como funciona','Origem'],REGRAS_ROBO.map(r=>[esc(r[0]),'<b>'+esc(r[1])+'</b>',esc(r[2]),esc(r[3])]));
 /* 08/12/2026 (Edvaldo: "minimizar a quase 0 os erros, sem eu precisar interferir"): lista única de regras do robô
    (pcp_protegido\regras_robo.json) conferida em toda rodada. A publicação traz o resultado em _cloud_provas. */
 const COR={'OK':'#15803d','CORRIGIDA AUTOMATICAMENTE':'#15803d','VIOLADA':'#b91c1c','SEM CONFERÊNCIA':'#a16207','PROVA NÃO EXECUTADA':'#a16207','NÃO EXECUTADA':'#a16207'};
 const selo=(esc,s)=>'<b style="color:'+(COR[s]||'#334155')+'">'+esc(s)+'</b>';
 const caso=(esc,num,v)=>esc([v.cliente,v.pedido,v.perfil,v.quadro,v.teste,(v.pedidos||[]).slice(0,3).join(', ')].filter(Boolean).join(' · '))+(v.kg||v.corrigido?' — '+num(v.corrigido??v.kg)+' kg':'');
 function conferencia(P,esc,num,table){
  if(!P)return '<h3>CONFERÊNCIA AUTOMÁTICA DA ÚLTIMA RODADA</h3><p class="cv-note">Esta publicação ainda não trouxe a conferência automática. Ela aparece aqui depois da próxima rodada do robô.</p>'+regrasRobo(esc,table);
  const R=P.resumo_regras||{},quando=P.em?new Date(P.em).toLocaleString('pt-BR'):'';
  let h='<h3>CONFERÊNCIA AUTOMÁTICA DA ÚLTIMA RODADA</h3><p class="cv-note">Em toda rodada, antes de publicar, o robô confere cada regra abaixo pela prova ligada a ela. '
   +(P.modo==='corrigir'?'Quando a causa é conhecida ele corrige sozinho (publica o valor que dá para provar) e manda a origem para as pendências do Acesys.':'Modo observar: só avisa, nenhum número muda.')
   +' Regra sem prova aparece como SEM CONFERÊNCIA. Rodada de '+esc(quando)+'.</p>'
   +'<p><b>'+(R['OK']||0)+'</b> ok · <b>'+(R['CORRIGIDA AUTOMATICAMENTE']||0)+'</b> corrigida(s) · '+'<b style="color:'+((R['VIOLADA']||0)?'#b91c1c':'#15803d')+'">'+(R['VIOLADA']||0)+' violada(s)</b>'+' · <b>'+(R['SEM CONFERÊNCIA']||0)+'</b> sem conferência'+((R['PROVA NÃO EXECUTADA']||0)?' · '+(R['PROVA NÃO EXECUTADA'])+' prova não executada':'')+'</p>';
  if(P.erro_lista)h+='<p class="cv-error">'+esc(P.erro_lista)+'</p>';
  h+=table(['Regra','Desde','Situação hoje','Como funciona','Origem'],(P.regras||[]).map(r=>['<b>'+esc(r.id+' '+r.nome)+'</b>',esc(r.desde),selo(esc,r.status)+(r.detalhe?'<br><small>'+esc(r.detalhe)+'</small>':''),esc(r.como),esc(r.origem)]));
  const det=(P.provas||[]).filter(p=>(p.violacoes||[]).length||(p.corrigidas||[]).length);
  if(det.length)h+='<h3>O QUE A CONFERÊNCIA ENCONTROU</h3>'+table(['Prova','Situação','Casos'],det.map(p=>['<b>'+esc(p.id+' '+p.nome)+'</b>',selo(esc,(p.corrigidas||[]).length&&!(p.violacoes||[]).length?'CORRIGIDA AUTOMATICAMENTE':p.status),
   [...(p.corrigidas||[]).map(v=>'corrigido: '+caso(esc,num,v)),...(p.violacoes||[]).map(v=>caso(esc,num,v))].slice(0,12).join('<br>')]));
  return h;
 }
 function render(host,ctx){
  const {esc,num,table}=ctx;let st=null,R=null;
  host.innerHTML='<h2>REGRAS E DECISÕES DO PCP</h2><p class="cv-note">Somente você vê esta aba. Aqui ficam as decisões por pedido, as regras por cliente, os grupos que faturam juntos, as notas canceladas e os parâmetros do robô. A planilha (aba LANCAR) não conta mais. Salvar grava no computador PCP; o robô usa na próxima rodada (02 / PUBLICAR). Cada gravação guarda a versão anterior.</p><p id="rg-status" role="status"></p><div class="cv-tools"><button id="rg-load">CONECTAR / RECARREGAR</button></div><div id="rg-area"></div>'+conferencia(ctx.data&&ctx.data._cloud_provas,esc,num,table);
  const area=host.querySelector('#rg-area'),msg=(t,ok)=>{const e=host.querySelector('#rg-status');e.textContent=t;e.className=ok?'cv-ok':'cv-error'};
  const inp=(name,val,attrs='')=>'<input data-f="'+name+'" value="'+esc(val??'')+'" '+attrs+'>';
  const chk=(name,on)=>'<input type="checkbox" data-f="'+name+'"'+(on?' checked':'')+'>';
  const btn=(act,i,txt)=>'<button type="button" data-act="'+act+'" data-i="'+i+'">'+txt+'</button>';
  function lists(){
   return {ped:Object.entries(R.pedidos||{}).map(([p,v])=>({pedido:p,...v})),cli:Object.entries(R.clientes||{}).map(([n,v])=>({nome:n,...v})),
    gru:Object.entries(R.grupos||{}).map(([n,v])=>({nome:n,membros:(v||[]).join(', ')})),nf:(R.nf_canceladas||[]).map(x=>typeof x==='string'?{nf:x,obs:''}:x),
    rej:Object.entries(R.rejeicao||{}).map(([c,v])=>({chave:c,...v}))};
  }
  let L=null;
  function harvest(){
   if(!L)return;
   area.querySelectorAll('[data-row]').forEach(tr=>{const [k,i]=tr.dataset.row.split(':'),o=L[k][Number(i)];tr.querySelectorAll('[data-f]').forEach(e=>{const f=e.dataset.f;
    if(f.startsWith('dia'))return;o[f]=e.type==='checkbox'?e.checked:e.value});if(k==='cli')o.dias_semana=[...tr.querySelectorAll('[data-f^="dia"]')].filter(e=>e.checked).map(e=>Number(e.dataset.f.slice(3)))});
   const cg=area.querySelector('#rg-cong');if(cg){const c=R.congelado_dezembro=R.congelado_dezembro||{};c.ativo=cg.querySelector('[data-c=ativo]').checked;c.origem=cg.querySelector('[data-c=origem]').value;
    for(const k of ['P7','P4','Pintura']){c[k]=c[k]||{};c[k].cap_kg=cg.querySelector('[data-c="'+k+'.cap_kg"]').value;c[k].livre_kg=cg.querySelector('[data-c="'+k+'.livre_kg"]').value}}
   area.querySelectorAll('[data-param]').forEach(e=>{const k=e.dataset.param,v=Number(String(e.value).replace(',','.'));R.parametros[k]=PCT.has(k)?v/100:v});
  }
  function doc(){
   const out={parametros:R.parametros,pedidos:{},clientes:{},grupos:{},nf_canceladas:L.nf.filter(x=>String(x.nf).trim()).map(x=>({nf:String(x.nf).trim(),obs:x.obs||''}))};
   for(const x of L.ped){const p=String(x.pedido).trim();if(!p)continue;if(out.pedidos[p])throw Error('Pedido '+p+' aparece duas vezes.');out.pedidos[p]={decisao:x.decisao,depende:String(x.depende||'').split(/[,; ]+/).filter(Boolean),obs:x.obs||'',em:x.em||'',origem:x.origem||'Central'}}
   for(const x of L.cli){const n=String(x.nome).trim();if(!n)continue;const lim=String(x.limite_dezembro_kg??'').trim(),limN=lim===''?'':Number(lim.replace(/\./g,'').replace(',','.'));if(lim!==''&&!(limN>=0))throw Error('Limite de dezembro de '+n+': número inválido.');out.clientes[n]={limite_dezembro_kg:limN,carga_min_kg:x.carga_min_kg,carga_fatura_embalado:!!x.carga_fatura_embalado,aceita_parcial:!!x.aceita_parcial,parcial_min_kg:x.parcial_min_kg,so_100:!!x.so_100,espera_todos_pedidos:!!x.espera_todos_pedidos,fora_da_previsao:!!x.fora_da_previsao,dias_semana:x.dias_semana||[],obs:x.obs||''}}
   for(const x of L.gru){const n=String(x.nome).trim();if(n)out.grupos[n]=String(x.membros||'').split(',').map(s=>s.trim()).filter(Boolean)}
   if(R.congelado_dezembro){const c=R.congelado_dezembro,nb=v=>{const t=String(v??'').trim();if(t==='')return '';const n=Number(t.replace(/\./g,'').replace(',','.'));if(!(n>=0))throw Error('Sobras congeladas: número inválido ('+t+').');return n};
    out.congelado_dezembro={ativo:!!c.ativo,origem:c.origem||'',em:c.em||''};for(const k of ['P7','P4','Pintura']){const v=c[k]||{};out.congelado_dezembro[k]={cap_kg:nb(v.cap_kg),livre_kg:nb(v.livre_kg)}}}
   if(st.rejeicao_decisoes){out.rejeicao={};for(const x of L.rej){const c=String(x.chave).trim().replace('-','/');if(!c)continue;if(out.rejeicao[c])throw Error('Pedido/item '+c+' aparece duas vezes na rejeição.');out.rejeicao[c]={decisao:x.decisao,obs:x.obs||'',em:x.em||'',origem:x.origem||'Central'}}}
   return out;
  }
  function rejeicao(){
   const ls=st.rejeicao_listas;
   if(!ls||!st.rejeicao_decisoes)return '<h3>VERIFICAR REJEIÇÃO</h3><p class="cv-note">O serviço de regras deste computador ainda é o antigo: feche e abra INICIAR_FECHAMENTO_CENTRAL.bat e clique CONECTAR / RECARREGAR.</p>';
   const dec=c=>L.rej.find(x=>x.chave===c),kg=v=>num(v);
   const acoes=x=>x.chave?(x.opcoes||[]).map(o=>{const d=dec(x.chave);return d&&d.decisao===o?'<b class="cv-ok">'+esc(o)+'</b>':'<button type="button" data-rej="'+esc(x.chave+'|'+o)+'">'+esc(o)+'</button>'}).join(' '):'';
   const lista=(tit,cab,rows,comAcao)=>'<h4>'+tit+' ('+rows.length+')</h4>'+(rows.length?table(comAcao?['Cliente pedido/item','kg','Detalhe','Decidir']:['Cliente pedido/item','kg','Detalhe'],rows.map(x=>comAcao?[esc(x.rotulo),kg(x.kg),esc(x.detalhe),acoes(x)]:[esc(x.rotulo),kg(x.kg),esc(x.detalhe)])):'<p>Nada.</p>');
   const opts=v=>st.rejeicao_decisoes.map(d=>'<option'+(d===v?' selected':'')+'>'+esc(d)+'</option>').join('');
   return '<h3>VERIFICAR REJEIÇÃO</h3><p>Sobra sem embalar até 300 kg, item produzido em 95% ou mais e sem produção há 2 dias ou mais. Nada sai sozinho: decida aqui e clique SALVAR REGRAS. REJEITADO/SUCATA tira a sobra do quadro e põe na sucata uma vez; REJEIÇÃO MANTER vale o maior entre carteira e relatório; REJEIÇÃO EXCLUIR vale o relatório e a diferença não vai para a sucata. Listas da última rodada do robô ('+esc(ls.gerado_em||'?')+'): a decisão salva aparece nelas na próxima rodada (02 / PUBLICAR).</p>'
    +lista('A VERIFICAR','',ls.verificar||[],true)
    +lista('REJEIÇÃO: CARTEIRA × RELATÓRIO (vale o maior)','',ls.divergencia||[],true)
    +lista('MARCADOS (já na sucata ou decididos)','',ls.marcados||[],false)
    +'<h4>DECISÕES DE REJEIÇÃO GRAVADAS</h4><p>Para desfazer uma marcação, clique Remover e salve: a sobra volta para a lista na próxima rodada.</p>'
    +'<div data-tab="rej">'+table(['Pedido/item','Decisão','Observação','Desde',''],L.rej.map((x,i)=>[inp('chave',x.chave,'size="8" placeholder="13377/1"'),'<select data-f="decisao">'+opts(x.decisao)+'</select>',inp('obs',x.obs,'size="40"'),esc(x.em||'(ao salvar)'),btn('del-rej',i,'Remover')]))+'</div>'
    +'<div class="cv-tools">'+btn('add-rej',0,'+ DECISÃO DE REJEIÇÃO')+'</div>';
  }
  function draw(){
   const t=st.tarugo||{},c=t.calculo||{},b=c.bitolas||{},cont=t.contagem||{};
   const opts=v=>st.decisoes.map(d=>'<option'+(d===v?' selected':'')+'>'+esc(d)+'</option>').join('');
   area.innerHTML='<p>Regras gravadas em: <b>'+esc(st.versao||'sem data')+'</b></p>'
   +'<h3>TARUGO POR BITOLA</h3><p>Contagem de '+esc(cont.data||'?')+' '+esc(cont.hora||'')+' ('+esc(cont.fonte||'')+'). Saldo = contagem + chegadas do SAP − consumo do Acesys. Cálculo de '+esc(c.calculado_em||'?')+'.</p>'
   +table(['Bitola','Contagem kg','Chegou kg','Consumido kg','Saldo kg','Horas de produção','Situação'],Object.values(b).map(x=>[esc(x.bitola),num(x.contagem_kg),num(x.chegou_kg),num(x.consumido_kg),'<b>'+num(x.saldo_kg)+'</b>',num(x.horas),x.saldo_kg<0?'<span class="cv-error">NEGATIVO: chegada sem lançamento no SAP ou contagem antiga</span>':x.alerta?'<span class="cv-error">ABAIXO DE '+num(c.horas_min)+' h</span>':'<span class="cv-ok">OK</span>']))
   +'<form id="rg-tarugo" class="cv-tools"><label>Data<input type="date" name="data" required value="'+new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'})+'"></label><label>Hora<input type="time" name="hora" required></label><label>Tarugo 7" (P7) kg<input name="P7" inputmode="decimal" required></label><label>Tarugo 4" (P4) kg<input name="P4" inputmode="decimal" required></label><button>GRAVAR NOVA CONTAGEM</button></form>'
   +rejeicao()
   +'<h3>DECISÕES POR PEDIDO</h3><p>DEPENDE DE OUTRO PEDIDO = fatura junto com os pedidos informados. Decisão manual vence as regras de cliente.</p>'
   +'<div data-tab="ped">'+table(['Pedido','Decisão','Faturar junto com','Observação','Desde',''],L.ped.map((x,i)=>[inp('pedido',x.pedido,'size="7"'),'<select data-f="decisao">'+opts(x.decisao)+'</select>',inp('depende',Array.isArray(x.depende)?x.depende.join(', '):x.depende,'size="14" placeholder="13675, 13679"'),inp('obs',x.obs,'size="40"'),esc(x.em||''),btn('del-ped',i,'Remover')]))
   +'</div><div class="cv-tools">'+btn('add-ped',0,'+ PEDIDO')+'</div>'
   +'<h3>REGRAS POR CLIENTE</h3><p>O nome é um trecho do nome do cliente (ex.: AELSON). Carga mínima: só prevê quando o embalado do cliente soma esse peso. Marcando "fatura todo o embalado", passou da carga vai todo o embalado em estoque do cliente para o faturamento do dia, mesmo com pedido incompleto. Aceita parcial: fatura o embalado acima do mínimo. Dias: só prevê nesses dias. Limite dez. kg: na CARGA VS CAPACIDADE só esse peso do cliente fica em dezembro (pela data de entrega PCP); o restante da carteira de dezembro dele vai para janeiro. Vazio = sem limite.</p>'
   +'<div data-tab="cli">'+table(['Cliente','Carga mín. kg','Carga fatura todo o embalado','Aceita parcial','Mín. parcial kg','Só 100%','Espera todos os pedidos','Fora da previsão','Limite dez. kg (Carga vs Cap.)','Dias de faturamento','Observação',''],L.cli.map((x,i)=>[inp('nome',x.nome,'size="14"'),inp('carga_min_kg',x.carga_min_kg,'size="7"'),chk('carga_fatura_embalado',x.carga_fatura_embalado),chk('aceita_parcial',x.aceita_parcial),inp('parcial_min_kg',x.parcial_min_kg,'size="7"'),chk('so_100',x.so_100),chk('espera_todos_pedidos',x.espera_todos_pedidos),chk('fora_da_previsao',x.fora_da_previsao),inp('limite_dezembro_kg',x.limite_dezembro_kg,'size="7" placeholder="sem limite"'),DIAS.map((d,j)=>'<label style="display:inline">'+chk('dia'+j,(x.dias_semana||[]).includes(j))+d+'</label>').join(' '),inp('obs',x.obs,'size="24"'),btn('del-cli',i,'Remover')]))
   +'</div><div class="cv-tools">'+btn('add-cli',0,'+ CLIENTE')+'</div>'
   +'<h3>GRUPOS DE CLIENTES (FATURAM JUNTOS)</h3>'
   +'<div data-tab="gru">'+table(['Grupo','Clientes do grupo (separados por vírgula)',''],L.gru.map((x,i)=>[inp('nome',x.nome,'size="16"'),inp('membros',x.membros,'size="60"'),btn('del-gru',i,'Remover')]))
   +'</div><div class="cv-tools">'+btn('add-gru',0,'+ GRUPO')+'</div>'
   +'<h3>NOTAS CANCELADAS NO AUREON</h3><p>Nota cancelada não baixa pedido. Use o formato 29361-1.</p>'
   +'<div data-tab="nf">'+table(['Nota','Observação',''],L.nf.map((x,i)=>[inp('nf',x.nf,'size="10"'),inp('obs',x.obs,'size="50"'),btn('del-nf',i,'Remover')]))
   +'</div><div class="cv-tools">'+btn('add-nf',0,'+ NOTA')+'</div>'
   +(()=>{const c=R.congelado_dezembro||{},ci=(k,f,ph)=>'<input data-c="'+k+'.'+f+'" size="8" placeholder="'+ph+'" value="'+esc((c[k]||{})[f]??'')+'">';
     return '<h3>SOBRAS DE DEZEMBRO CONGELADAS (CARGA VS CAPACIDADE)</h3><p>Provisório. Ligado, os totais de dezembro da Carga vs Capacidade mostram estes números em vez do cálculo pela carteira (as semanas continuam calculadas). Capacidade vazia = a calculada. Vale na próxima rodada do robô.</p><div id="rg-cong"><p><label><input type="checkbox" data-c="ativo"'+(c.ativo?' checked':'')+'> Congelar as sobras de dezembro</label> · Origem <input data-c="origem" size="34" value="'+esc(c.origem||'')+'"> '+(c.em?'· desde '+esc(c.em):'')+'</p>'
      +table(['Linha','Capacidade kg','Livre kg'],['P7','P4','Pintura'].map(k=>[esc(k),ci(k,'cap_kg','calculada'),ci(k,'livre_kg','')]))+'</div>'})()
   +'<h3>PARÂMETROS DO ROBÔ</h3>'
   +table(['Parâmetro','Valor'],Object.keys(NOMES).map(k=>[esc(NOMES[k]),'<input data-param="'+k+'" size="6" value="'+esc(PCT.has(k)?Math.round((R.parametros[k]??0)*1000)/10:R.parametros[k]??'')+'">']))
   +'<div class="cv-tools"><button type="button" id="rg-save">SALVAR REGRAS</button></div>'
   +(st.historico?.length?'<p>Versões anteriores guardadas: '+esc(st.historico.slice(0,5).join(', '))+'</p>':'');
   area.querySelectorAll('[data-tab]').forEach(w=>[...(w.querySelector('tbody')?.rows||[])].forEach((tr,i)=>tr.dataset.row=w.dataset.tab+':'+i));
   area.querySelectorAll('[data-rej]').forEach(b=>b.onclick=()=>{harvest();const [c,d]=b.dataset.rej.split('|'),o=L.rej.find(x=>x.chave===c);
    if(o){o.decisao=d;o.em=''}else L.rej.push({chave:c,decisao:d,obs:'',em:''});draw();msg('Decisão '+d+' para '+c+' ainda não salva. Clique SALVAR REGRAS.',false)});
   area.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{harvest();const [op,k]=b.dataset.act.split('-'),i=Number(b.dataset.i);
    if(op==='del')L[k].splice(i,1);else L[k].push(k==='ped'?{pedido:'',decisao:'FATURAR HOJE',depende:'',obs:'',em:''}:k==='cli'?{nome:'',dias_semana:[]}:k==='gru'?{nome:'',membros:''}:k==='rej'?{chave:'',decisao:'REJEITADO/SUCATA',obs:'',em:''}:{nf:'',obs:''});draw();msg('Alteração ainda não salva. Clique SALVAR REGRAS.',false)});
   area.querySelector('#rg-save').onclick=async()=>{harvest();let body;try{body={regras:doc(),versao:st.versao}}catch(e){return msg(e.message)}
    if(!confirm('Salvar as regras? O robô usa na próxima rodada.'))return;await call('/regras',body,'REGRAS SALVAS. Valem na próxima rodada do robô (02 / PUBLICAR).')};
   area.querySelector('#rg-tarugo').onsubmit=async e=>{e.preventDefault();const f=e.target.elements,n=v=>Number(String(v).replace(/\./g,'').replace(',','.'));
    if(!confirm('Gravar contagem de tarugo: 7" '+f.P7.value+' kg e 4" '+f.P4.value+' kg?'))return;harvest();await call('/tarugo',{data:f.data.value,hora:f.hora.value,P7:n(f.P7.value),P4:n(f.P4.value)},'CONTAGEM GRAVADA. O saldo é recalculado na próxima rodada do robô.',true)};
  }
  function load(s){st=s;R=structuredClone(s.regras||{});R.parametros={...(R.parametros||{})};L=lists();draw()}
  async function call(path,body,ok,keep){host.querySelectorAll('button').forEach(b=>b.disabled=true);try{const s=await window.centralCloud.regras(path,body);if(keep){const r=R,l=L;st=s;R=r;L=l;R.parametros=R.parametros||{};draw()}else load(s);msg(ok,true)}catch(e){msg(e.message)}finally{host.querySelectorAll('button').forEach(b=>b.disabled=false)}}
  async function refresh(){try{load(await window.centralCloud.regras('/regras'));msg('Conectado ao computador PCP.',true)}catch(e){area.innerHTML='<p class="cv-note">No computador PCP, abra INICIAR_FECHAMENTO_CENTRAL.bat na pasta pcp_protegido (ele liga também o serviço de regras). Depois clique CONECTAR / RECARREGAR.</p>';msg('Regras desconectadas: '+e.message)}}
  host.querySelector('#rg-load').onclick=refresh;refresh();
 }
 window.regrasView={render};
})();
