/* Authenticated management over immutable published snapshots. */
(()=>{
 'use strict';
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const num=x=>Number(x||0).toLocaleString('pt-BR',{maximumFractionDigits:3});
 const table=(heads,rows)=>'<div class="cv-table"><table><thead><tr>'+heads.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 const css=document.createElement('style');css.textContent='.cv-table{overflow:auto;background:white;border:1px solid #ccd8e5;border-radius:6px;margin:16px 0}.cv-table table{width:100%;border-collapse:collapse;font-size:13px}.cv-table th,.cv-table td{padding:11px;border-bottom:1px solid #dce4ed;text-align:left;vertical-align:top}.cv-table th{background:#e7eef7}.cv-cards{display:flex;flex-wrap:wrap;gap:12px;margin:16px 0}.cv-card{padding:18px;background:white;border-left:5px solid #16786b;min-width:180px}.cv-card b{display:block;font-size:25px}.cv-tools{display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin:16px 0}.cv-tools label{display:block;margin:0}.cv-tools input,.cv-tools select{width:auto;max-width:100%;margin:6px 0;padding:10px;border:1px solid #9fb3c9}.cv-note{padding:15px;background:#fff3d5;line-height:1.6;border-left:4px solid #b28629}.cv-form{background:white;padding:18px;border:1px solid #ccd8e5;border-radius:6px}.cv-form input,.cv-form select{max-width:250px}.cv-error{color:#9b211c;font-weight:600}.cv-ok{color:#12634b;font-weight:600}';document.head.append(css);
 const cfTopCss='<style>.cf-head{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:0 0 6px}.cf-head h2{margin:0}.cf-info summary{cursor:pointer;font-size:12px;color:#475569;list-style:none;padding:3px 10px;border:1px solid #cbd5e1;border-radius:12px;background:#fff}.cf-info[open] summary{background:#fff3d5;border-color:#e2c27a}.cf-info div{position:absolute;z-index:5;max-width:620px;margin-top:6px;padding:10px 12px;background:#fff3d5;border-left:4px solid #b28629;font-size:13px;line-height:1.5;box-shadow:0 4px 14px #0002}.cf-bar{position:sticky;top:0;z-index:3;display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#fff;border:1px solid #ccd8e5;border-radius:6px;padding:7px 10px;box-shadow:0 2px 6px #0000000d}.cf-meta{font-size:12px;color:#475569}.cf-meta b{color:#19344f}.cf-sp{flex:1}.cf-pill{font-size:12px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:12px;padding:2px 10px;white-space:nowrap}.cf-pill.y{background:#dcfce7;border-color:#86efac}.cf-pill.a{background:#fef3c7;border-color:#f59e0b}.cf-bar button{padding:6px 10px;font-size:12px;white-space:nowrap}.cf-bar .cf-btn2{background:#fff;color:#0f766e;border:1px solid #0f766e}.cf-bar .cf-exec{background:#0f766e}.cf-bar button:disabled{opacity:.45;cursor:default}.cf-rod{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12px;margin:6px 2px 0}.cf-rod progress{width:160px;height:10px}.cf-run{color:#b45309;font-weight:700}.cf-box{margin:10px 0;background:#fff;border:1px solid #ccd8e5;border-radius:6px;padding:6px 10px}.cf-box summary{cursor:pointer;font-weight:700;font-size:13px}</style>';
 const dayNow=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
 function billing(data,day){
  const m=data.materiais||{},ind=m.indicador||{};
  let rows=ind.data===day?structuredClone(ind.pedidos||[]):[];
  if(data.previsao_edicao?.dia===day)rows=structuredClone(data.previsao_edicao.pedidos||rows);
  const map=new Map(rows.map(x=>[String(x.pedido),x]));
  for(const [id,e]of Object.entries(data._gestao?.faturamento?.[day]||{}))if(e.incluir)map.set(id,{...map.get(id),...e,pedido:id});else map.delete(id);
  const ignored=new Set((m.excluir_nf||[]).map(String));
  const notas=(m.linhas||[]).filter(x=>String(x.data||'').slice(0,10)===day&&!ignored.has(String(x.nota))&&Number(x.kg)>0);
  return {pedidos:[...map.values()].map(x=>{const real=notas.filter(n=>String(n.pedido||'').trim()===String(x.pedido)).reduce((s,n)=>s+Number(n.kg||0),0);return {...x,faturado_kg:real,saldo_kg:Math.max(0,Number(x.kg)-real)}}),notas,fonte:m.exportado_em};
 }
 function slots(data,edits){
  const items=new Map((data.resumo_diario?.carteira_atual?.itens||[]).map(x=>[x.chave,x]));const r=data.resumo_diario?.reuniao;
  const days=new Map(),sums=new Map();
  for(const [key,e]of Object.entries(edits)){
   const item=items.get(e.chave||key),kg=Number(e.kg);if(!item)throw Error('Item fora da carteira.');
   if(!['P4','P7'].includes(e.prensa)||!Number.isFinite(kg)||kg<0||kg>Number(item.kg)+.0001)throw Error('Prensa ou quantidade inválida.');
   if(!e.data||e.segurar||!kg)continue;
   const d=new Date(e.data+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(e.data)||Number.isNaN(+d)||d.toISOString().slice(0,10)!==e.data)throw Error('Data inválida.');
   if(e.data<'2026-11-18'||[0,6].includes(d.getUTCDay())||new Set([...(r?.feriados||[]),'2026-11-20','2026-12-25','2027-01-01']).has(e.data)||(e.data>='2026-12-16'&&e.data<='2026-12-31'))throw Error('Data encerrada, feriado, fim de semana ou recesso.');
   if(item.planejar_janeiro&&e.data<'2027-01-01')throw Error('Este item está reservado para janeiro.');
   const total=(sums.get(item.chave)||0)+kg;sums.set(item.chave,total);if(total>Number(item.kg)+.0001)throw Error('Soma dos dias ultrapassa o saldo do item.');
   const id=e.data+'|'+e.prensa,cap=Number(r?.prensas?.[e.prensa]?.kgh)*Number(r?.aproveitamento)*Number(r?.turnos_dia)*Number(r?.horas_turno);if(!Number.isFinite(cap)||cap<=0)throw Error('Capacidade indisponível.');
   const row=days.get(id)||{data:e.data,prensa:e.prensa,carga:0,capacidade:cap};row.carga+=kg;row.saldo=cap-row.carga;if(row.saldo<-.0001)throw Error('Carga acima da capacidade real de '+e.prensa+' em '+e.data+'.');days.set(id,row);
  }return [...days.values()].sort((a,b)=>(a.data+a.prensa).localeCompare(b.data+b.prensa));
 }
 const stages=[['FILA DE EMBALAGEM','fila_embalagem','Fila de embalagem'],['FILA DE PINTURA','fila_pintura','Fila de pintura'],['EMBALADO EM ESTOQUE','embalado_estoque','Embalado em estoque'],['FATURAMENTO PREVISTO','faturamento_previsto','Faturamento previsto'],['ESTOQUE SEM CLIENTE','estoque_sem_cliente','Estoque sem cliente'],['AGUARDANDO LIBERAÇÃO COMERCIAL','aguardando_liberacao','Aguardando liberação']];
 function recalcStages(next){
  const summary=next.resumo[0],oldPaint=Number(summary.fila_pintura||0);
  for(const [stage,key,label]of stages){const total=Math.round(next.quadros.filter(x=>x.quadro===stage).reduce((s,x)=>s+Number(x.kg||0),0)*1000)/1000;summary[key]=total;const mass=next.massa.find(x=>x.bloco==='FISICO_PERFIL'&&x.rotulo===label);if(!mass)throw Error('Etapa sem correspondência na conciliação.');mass.kg=total;}
  summary.carteira_pintura_kg=Number(summary.carteira_pintura_kg||0)+summary.fila_pintura-oldPaint;
  const r=next.resumo_diario?.reuniao,cap=Number(r?.pintura_kgh||450)*Number(r?.turnos_dia||2)*Number(r?.horas_turno||10);summary.carteira_pintura_dias=summary.carteira_pintura_kg/cap;
  const physical=next.massa.filter(x=>x.bloco.startsWith('FISICO_')).reduce((s,x)=>s+Number(x.kg||0),0),theory=Number(next.massa.find(x=>x.bloco==='TEORICO')?.kg);if(!Number.isFinite(theory))throw Error('Saldo teórico indisponível.');
  summary.diferenca_massa=Math.round((theory-physical)*1000)/1000;summary.diferenca_massa_pct=theory?100*summary.diferenca_massa/theory:0;
  for(const x of next.massa){if(x.bloco==='RESULTADO'&&x.rotulo.startsWith('Mapeado'))x.kg=physical;if(x.bloco==='RESULTADO'&&x.rotulo.startsWith('Diferen')){x.kg=summary.diferenca_massa;x.detalhe='Após ajustes manuais da análise';}}
  next._cloud_status={...next._cloud_status,diferenca_kg:summary.diferenca_massa,conciliacao:Math.abs(summary.diferenca_massa)<.001?'SEM DIFERENÇA':'DIVERGENCIA EM APURACAO'};
 }
 /* Aplica UMA alteração do Editar painel sobre a lista de quadros (sem recalcular totais). Mesmas regras de sempre:
    editar = nova quantidade total da linha; mover = conserva o total físico e junta no mesmo cliente do destino (nunca duplica);
    excluir = tira o saldo da linha só desta etapa. Devolve o texto do histórico. */
 function applyQuadro(quadros,op){
  const origin=quadros.find(x=>x.quadro===op.origem&&x.cliente===op.cliente);
  if(!origin||!stages.some(x=>x[0]===op.origem))throw Error('Linha não encontrada na etapa selecionada: '+op.cliente+' · '+op.origem+'.');
  if(op.action==='editar_quantidade'){
   if(op.kg===null||op.kg===undefined||String(op.kg).trim()==='')throw Error('Informe a nova quantidade.');
   const kg=Number(op.kg),before=Number(origin.kg);
   if(!Number.isFinite(kg)||kg<0)throw Error('A nova quantidade deve ser zero ou maior.');
   origin.kg=Math.round(kg*1000)/1000;
   return {quadros:quadros.filter(x=>x!==origin||origin.kg>0),texto:op.cliente+' · '+op.origem+' · quantidade: '+before+' → '+origin.kg+' kg'};
  }
  if(!['mover_material','excluir_analise'].includes(op.action))throw Error('Ação inválida.');
  const kg=op.action==='excluir_analise'?Number(origin.kg):Number(op.kg);
  if(!Number.isFinite(kg)||kg<=0||kg>Number(origin.kg)+.00001)throw Error('Quantidade deve ser positiva e não superar o saldo da origem ('+op.cliente+').');
  if(op.action==='mover_material'){
   if(op.destino===op.origem||!stages.some(x=>x[0]===op.destino))throw Error('Escolha outra etapa de destino.');
   let target=quadros.find(x=>x.quadro===op.destino&&x.cliente===op.cliente);if(!target){target={quadro:op.destino,cliente:op.cliente,kg:0};quadros.push(target)}
   target.kg=Math.round((Number(target.kg)+kg)*1000)/1000;
  }
  origin.kg=Math.round((Number(origin.kg)-kg)*1000)/1000;
  return {quadros:quadros.filter(x=>x!==origin||origin.kg>0),texto:op.cliente+' · '+kg+' kg · '+op.origem+(op.action==='mover_material'?' → '+op.destino:' · excluído desta etapa')};
 }
 function action(data,body){
  const next=structuredClone(data);next._gestao??={};next._gestao.faturamento??={};next._gestao.programacao??={};
  if(!String(body.obs||'').trim())throw Error('Informe o motivo.');
  let extra=null;
  if(['editar_quantidade','mover_material','excluir_analise'].includes(body.action)){
   const r=applyQuadro(next.quadros,body);next.quadros=r.quadros;recalcStages(next);
   body={...body,obs:r.texto+' · '+body.obs};
  }else if(body.action==='ajustes_lote'){
   /* Várias alterações do quadro (arrastar e soltar) salvas de uma vez: aplicadas em ordem, cada uma com a mesma validação;
      se uma falhar, nada é salvo. Cada uma vira uma linha própria no histórico, com a ação de sempre. */
   const ops=Array.isArray(body.ops)?body.ops:[];if(!ops.length)throw Error('Nenhuma alteração para salvar.');if(ops.length>100)throw Error('Muitas alterações de uma vez (máximo 100).');
   const at=new Date().toISOString();extra=[];
   ops.forEach((op,i)=>{if(!['editar_quantidade','mover_material','excluir_analise'].includes(op?.action))throw Error('Alteração '+(i+1)+' inválida.');const r=applyQuadro(next.quadros,op);next.quadros=r.quadros;extra.push({at,action:op.action,reason:r.texto+' · '+body.obs})});
   recalcStages(next);
  }else if(body.action==='faturamento'){

   if(!/^\d+$/.test(body.pedido)||!String(body.cliente||'').trim()||!/^\d{4}-\d{2}-\d{2}$/.test(body.dia)||!Number.isFinite(Number(body.kg))||Number(body.kg)<0)throw Error('Confira pedido, cliente, data e quantidade.');
   next._gestao.faturamento[body.dia]??={};next._gestao.faturamento[body.dia][body.pedido]={pedido:body.pedido,cliente:body.cliente,kg:Number(body.kg),incluir:body.incluir===true,obs:body.obs};
  }else if(body.action==='programacao'){
   const item=next.resumo_diario?.carteira_atual?.itens.find(x=>x.chave===body.chave);if(!item)throw Error('Item não encontrado.');
   if(!Number.isInteger(Number(body.prioridade))||Number(body.prioridade)<0)throw Error('Prioridade inválida.');
   const e={chave:body.chave,prensa:body.prensa,data:body.data,kg:Number(body.kg),prioridade:Number(body.prioridade),segurar:body.segurar===true,status:body.status,obs:body.obs};
   next._gestao.programacao[e.chave+'@'+(e.data||'sem-data')]=e;slots(next,next._gestao.programacao);item.prensa=e.prensa;item.status=e.status;
  }else if(body.action==='retirar_programacao'){
   if(!next._gestao.programacao[body.allocation])throw Error('Alocação não encontrada.');delete next._gestao.programacao[body.allocation];
  }else if(body.action==='previa'){
   if(!window.previaView)throw Error('Tela da prévia não carregou.');const pv=window.previaView;next._gestao.previa=pv.validar(body.base&&pv.mesclar?pv.mesclar(body.base,body.previa,next._gestao.previa||{}):body.previa);const n=next._gestao.previa.programacao.length;body={...body,obs:'Prévia de faturamento · '+n+' linha(s) de programação · '+body.obs};delete body.previa;delete body.base;
  }else if(body.action==='pintura_producao'){
   if(!window.pinturaProducao)throw Error('Quadro da pintura não carregou.');body={...body,obs:window.pinturaProducao.aplicar(next,body)+' · '+body.obs};
  }else if(body.action==='tinta_estoque'){
   if(!window.necessidadeTinta)throw Error('Tela de necessidade de tinta não carregou.');body={...body,obs:window.necessidadeTinta.aplicar(next,body)+' · '+body.obs};
  }else if(body.action==='tinta_solicitacoes'){
   if(!window.necessidadeTinta)throw Error('Tela de necessidade de tinta não carregou.');body={...body,obs:window.necessidadeTinta.aplicarSol(next,body)+' · '+body.obs};
  }else if(body.action==='projecao_mes'){
   if(!window.projecaoMes)throw Error('Tela da projeção do mês não carregou.');next._gestao??={};body={...body,obs:window.projecaoMes.aplicar(next,body)+' · '+body.obs};
  }else if(body.action==='prensa_ferramenta'){
    if(!window.prensaTroca)throw Error('Troca de prensa não carregou.');body={...body,obs:window.prensaTroca.aplicar(next,body)+' · '+body.obs};
   }else if(body.action==='desconsiderar_lote'){
    if(!window.itemDesconsiderar)throw Error('Desconsiderar item não carregou.');const at=new Date().toISOString();extra=window.itemDesconsiderar.aplicarLote(next,body).map(x=>({at,action:'desconsiderar_item',reason:x+' · '+body.obs}));
   }else if(body.action==='desconsiderar_item'){
    if(!window.itemDesconsiderar)throw Error('Desconsiderar item não carregou.');body={...body,obs:window.itemDesconsiderar.aplicar(next,body)+' · '+body.obs};
   }else if(body.action!=='confirmar_publicacao')throw Error('Ação inválida.');
  next._cloud_history=[...(extra?extra.reverse():[{at:new Date().toISOString(),action:body.action,reason:body.obs}]),...(next._cloud_history||[])].slice(0,200);return next;
 }
 let active='',host=null,context=null,filter='',press='',day=dayNow();
 function show(text,ok=false){const e=host.querySelector('#cv-status');if(e){e.textContent=text;e.className=ok?'cv-ok':'cv-error'}}
 async function save(body){host.querySelectorAll('button').forEach(b=>b.disabled=true);try{show('Salvando e publicando…',true);await window.centralCloud.save(body);show('SALVO E PUBLICADO. Todos consultam a mesma versão.',true);return true}catch(e){show(e.message);return false}finally{host.querySelectorAll('button').forEach(b=>b.disabled=false)}}
 async function render(key,target,ctx){active=key;host=target;context=ctx;const d=ctx.data||{};if(!d.resumo_diario){host.innerHTML='<p class="cv-note">Aguarde o carregamento da posição publicada.</p>';return}
  const owner=ctx.owner;host.innerHTML='<p id="cv-status" role="status"></p>';
  const append=s=>host.insertAdjacentHTML('beforeend',s);
  if(key==='ajustes'){
   if(!window.editarPainel)throw Error('Tela Editar painel não carregou.');
   window.editarPainel.render(host,ctx,{esc,num,save,show,stages,applyQuadro,owner});
  }else if(['dia','previsao'].includes(key)){

   const b=billing(d,day),sum=f=>b.pedidos.reduce((s,x)=>s+Number(x[f]||0),0);
   append('<h2>'+(key==='dia'?'FATURAMENTO DO DIA':'PREVISÃO DE FATURAMENTO')+'</h2><div class="cv-tools"><label>Data<input id="cv-day" type="date" value="'+day+'"></label></div><p class="cv-note">Fonte: '+esc(b.fonte||'conforme horário da base')+'. Comparação por pedido. Notas sem pedido não baixam outro pedido do mesmo cliente. A previsão por pedido é separada dos ajustes do quadro físico.</p><div class="cv-cards">'+[['Previsto',sum('kg')],['Faturado na base',b.notas.reduce((s,x)=>s+Number(x.kg),0)],['Falta nos previstos',sum('saldo_kg')]].map(([l,v])=>'<div class="cv-card">'+l+'<b>'+num(v)+' kg</b></div>').join('')+'</div>');
   append(table(['Pedido','Cliente','Previsto kg','Faturado kg','Falta kg'],b.pedidos.map(x=>[esc(x.pedido),esc(x.cliente),num(x.kg),num(x.faturado_kg),num(x.saldo_kg)])));
   if(key==='dia')append('<h3>NOTAS DO DIA</h3>'+table(['NF','Pedido','Cliente','Data','kg'],b.notas.map(x=>[esc(x.nota),esc(x.pedido),esc(x.cliente),esc(x.data),num(x.kg)])));
   host.querySelector('#cv-day').onchange=e=>{day=e.target.value;render(active,host,context)};
   if(key==='previsao'&&owner){append('<form class="cv-form" id="cv-bill"><h3>ALTERAR PREVISÃO POR PEDIDO</h3><div class="cv-tools"><label>Pedido<input name="pedido" required pattern="[0-9]+" list="cv-orders"></label><datalist id="cv-orders">'+b.pedidos.map(x=>'<option value="'+esc(x.pedido)+'">'+esc(x.cliente)+'</option>').join('')+'</datalist><label>Cliente<input name="cliente" required></label><label>Quantidade kg<input name="kg" type="number" min="0" step=".001" required></label><label>Ação<select name="incluir"><option value="true">Incluir / atualizar</option><option value="false">Retirar da previsão</option></select></label><label>Motivo<input name="obs" required></label><button>SALVAR E PUBLICAR</button></div></form>');const form=host.querySelector('#cv-bill');form.elements.pedido.onchange=()=>{const row=b.pedidos.find(x=>String(x.pedido)===form.elements.pedido.value);if(row){form.elements.cliente.value=row.cliente;form.elements.kg.value=row.kg}};form.onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(form));save({...v,action:'faturamento',dia:day,incluir:v.incluir==='true'})};}
  }else if(key==='programacao'){
   const all=d.resumo_diario.carteira_atual?.itens||[],edits=d._gestao?.programacao||{};let agenda=[],warning='';try{agenda=slots(d,edits)}catch(e){warning=e.message}
   const items=all.filter(x=>(!filter||(x.pedido+' '+x.cliente+' '+x.perfil).toLocaleUpperCase('pt-BR').includes(filter.toLocaleUpperCase('pt-BR')))&&(!press||x.prensa===press));
   append('<h2>PROGRAMAÇÃO DA FÁBRICA</h2><p class="cv-note">Somente alocações salvas entram na agenda. A lista da carteira não representa produção programada. Feriado de 20/11 e reservas de janeiro preservados. '+esc(warning)+'</p><h3>AGENDA ATRIBUÍDA</h3>'+table(['Data','Prensa','Capacidade kg','Carga kg','Saldo kg'],agenda.map(x=>[esc(x.data),x.prensa,num(x.capacidade),num(x.carga),num(x.saldo)]))+(agenda.length?'':'<p>Nenhuma alocação por dia foi salva.</p>'));
   append('<h3>ALOCAÇÕES POR ITEM</h3>'+table(['Item','Data','Prensa','kg','Segurar','Prioridade'],Object.values(edits).map(x=>[esc(x.chave),esc(x.data||'Sem data'),esc(x.prensa),num(x.kg),x.segurar?'SIM':'NÃO',esc(x.prioridade)])));
   append('<div class="cv-tools"><label>Cliente, pedido ou ferramenta<input id="cv-filter" value="'+esc(filter)+'"></label><label>Prensa<select id="cv-press"><option value="">Todas</option><option'+(press==='P7'?' selected':'')+'>P7</option><option'+(press==='P4'?' selected':'')+'>P4</option></select></label><button id="cv-search">FILTRAR</button></div><p>'+items.length+' itens da carteira.</p>'+table(['Pedido/item','Cliente','Ferramenta','Entrega','Saldo kg','Prensa','Status','Reserva'],items.map(x=>[esc(x.pedido+'/'+x.item),esc(x.cliente),esc(x.perfil),esc(x.entrega),num(x.kg),esc(x.prensa),esc(x.status),x.planejar_janeiro?'JANEIRO':''])));
   host.querySelector('#cv-search').onclick=()=>{filter=host.querySelector('#cv-filter').value;press=host.querySelector('#cv-press').value;render(active,host,context)};
   if(owner){append('<form class="cv-form" id="cv-plan"><h3>PROGRAMAR ITEM</h3><div class="cv-tools"><label>Item<select name="chave">'+items.map(x=>'<option value="'+esc(x.chave)+'">'+esc(x.pedido+'/'+x.item+' · '+x.cliente+' · '+x.perfil)+'</option>').join('')+'</select></label><label>Data<input name="data" type="date" required min="'+dayNow()+'"></label><label>Prensa<select name="prensa"><option>P7</option><option>P4</option></select></label><label>kg<input name="kg" type="number" min=".001" step=".001" required></label><label>Prioridade<input name="prioridade" type="number" min="0" step="1" value="0"></label><label>Status<select name="status"><option>LIBERADO P/ PROGRAMAR</option><option>AGUARDANDO LIBERAÇÃO PCP</option></select></label><label>Segurar<input name="segurar" type="checkbox"></label><label>Motivo<input name="obs" required></label><button>SALVAR E PUBLICAR</button></div></form>');const form=host.querySelector('#cv-plan');form.onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(form));save({...v,action:'programacao',segurar:form.elements.segurar.checked})};}
  }else if(key==='tinta'){
   if(!window.necessidadeTinta)throw Error('Tela de necessidade de tinta não carregou.');window.necessidadeTinta.render(host,{...ctx,owner});
  }else if(key==='projecao'){
   if(!window.projecaoMes)throw Error('Tela da projeção do mês não carregou.');window.projecaoMes.render(host,{...ctx,owner},{esc,num,save,show});
  }else if(key==='previa'||key==='montar'){
   window.previaView.render(host,ctx,{esc,num,table,save,show},key==='montar'?'montar':'consulta');
  }else if(key==='historico'){
   append('<h2>HISTÓRICO E RESTAURAÇÃO</h2><p class="cv-note">Restaurar cria uma nova publicação completa. As versões anteriores permanecem preservadas.</p>'+table(['Quando','Ação','Motivo'],(d._cloud_history||[]).map(x=>[esc(new Date(x.at).toLocaleString('pt-BR')),esc(x.action),esc(x.reason)]))+'<p>Versão publicada: '+esc(ctx.meta?.revision)+'</p>');
   try{const rows=await window.centralCloud.history();if(active!==key||host!==target)return;append(table(['Versão','Publicada em','Ação'],rows.map(x=>[esc(x.revision),esc(new Date(x.publicadoEm).toLocaleString('pt-BR')),x.publicacao===ctx.meta.publicacao?'ATUAL':owner?'<button data-cv-restore="'+esc(x.publicacao)+'">RESTAURAR</button>':'Consulta'])));host.querySelectorAll('[data-cv-restore]').forEach(b=>b.onclick=()=>{if(confirm('Restaurar esta posição completa? A posição atual continuará preservada no histórico.'))save({action:'restaurar',publicacao:b.dataset.cvRestore})});}catch(e){show('Não foi possível listar as publicações: '+e.message)}
  }else if(key==='pendencias'){
   const s=d._cloud_status;append('<h2>PENDÊNCIAS DE ATUALIZAÇÃO</h2><p class="cv-note">Horário da publicação não significa nova coleta. Consulte abaixo os horários das fontes.</p>'+table(['Fonte','Posição'],[['Carteira / Acesys',esc(d.resumo?.[0]?.carteira_em)],['Aureon',esc(d.resumo?.[0]?.aureon_em)],['Conciliação',esc(d.resumo?.[0]?.atualizado_em)],['Programação',esc(d.programacao_origem?.gerado_em)],['Coleta automática',esc(s?.automacao?.etapa||'Sem nova coleta confirmada nesta publicação')],['Pendências de importação',esc(s?String(s.conflicts):'Conferir na Central PCP local')]]));
  }else if(key==='regras'){
   if(!owner){append('<h2>REGRAS E DECISÕES</h2><p>Disponível somente ao acesso pessoal de Edvaldo.</p>');return;}
   window.regrasView.render(host,{esc,num,table,data:d});
  }else if(key==='fechamento'){
   append(cfTopCss+'<div class="cf-head"><h2>FECHAMENTO NO ACESYS</h2><details class="cf-info"><summary>ⓘ Como funciona</summary><div>Autorize cada item com SIM e salve. Salvar não executa. A execução exige confirmação de senha e usa somente as autorizações válidas desta base. Itens já fechados com sucesso saem desta lista e ficam no histórico. Itens com base alterada ficam bloqueados. Sucesso é o registro do robô no Acesys; a saída da carteira só fica confirmada após nova coleta.</div></details></div>');
   if(!owner){append('<p>Controle disponível somente ao acesso pessoal de Edvaldo.</p>');return;}
   append('<div id="cf-content"><div class="cf-bar"><span class="cf-meta">Controle não conectado</span><span class="cf-sp"></span><button id="cf-connect" class="cf-btn2">CONECTAR / RECARREGAR</button></div></div>');
   const target=host,area=host.querySelector('#cf-content');let timer=null,current=null;
   async function refresh(){
    if(active!=='fechamento'||host!==target)return;
    try{current=await window.centralCloud.closing('/state');draw(current);show('Controle conectado. Salvar autorizações não executa.',true);if(current.operacao?.running)timer=setTimeout(refresh,3000)}
    catch(e){show('Controle desconectado: '+e.message);area.innerHTML='<div class="cf-bar"><span class="cf-meta">Controle desconectado</span><span class="cf-sp"></span><button id="cf-connect" class="cf-btn2">CONECTAR / RECARREGAR</button></div><p class="cv-note">No computador PCP, abra uma vez INICIAR_FECHAMENTO_CENTRAL.bat na pasta pcp_protegido atualizada. Depois clique CONECTAR. Abrir o serviço não inicia coleta nem fechamento.</p>';cfBindConnect();}
   }
   async function call(path,body){clearTimeout(timer);target.querySelectorAll('button').forEach(b=>b.disabled=true);try{current=await window.centralCloud.closing(path,body);draw(current);show(path==='/save'?'AUTORIZAÇÕES SALVAS. Nenhum fechamento iniciado.':'Comando recebido. Acompanhe o estado abaixo.',true);if(current.operacao?.running)timer=setTimeout(refresh,3000)}catch(e){show(e.message);target.querySelectorAll('button').forEach(b=>b.disabled=false)}}
   const cfKg=v=>v==null||v===''?null:Number(v);
   const cfPend='<span class="cf-sm">após coleta</span>';
   const cfSol=x=>{const v=cfKg(x.solicitado_kg);return v==null?cfPend:num(v)};
   const cfEmb=x=>{const e=cfKg(x.embalado_kg);if(e==null)return cfPend;const ex=cfKg(x.extrudado_kg),rj=cfKg(x.rejeitado_kg);return '<span title="Extrudado '+num(ex)+' kg · rejeitado '+num(rj||0)+' kg">'+num(e)+'</span>'+(rj>0?' <span class="cf-sm cf-rej">rej '+num(rj)+'</span>':'')};
   const cfFat=x=>{const f=cfKg(x.faturado_aureon),sol=cfKg(x.solicitado_kg);if(f==null)return '—';return num(f)+(sol>0?' <span class="cf-sm">'+Math.round(f/sol*100)+'%</span>':'')};
   const cfData=d=>{const t=String(d||'');const m=t.match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[3]+'/'+m[2]+'/'+m[1].slice(2):t};
   const cfNfs=x=>{const l=Array.isArray(x.nfs)?x.nfs:[];if(!l.length)return x.ult_nf?'<span class="cf-sm">última NF '+esc(cfData(x.ult_nf))+'</span>':(x.nfs?'<span class="cf-sm">sem NF</span>':cfPend);const all=l.map(n=>n.nf+' · '+cfData(n.data)+(n.kg!=null?' · '+num(n.kg)+' kg':'')).join('\n');const n=l[l.length-1];return '<span title="'+esc(all)+'"><b>'+esc(n.nf)+'</b> '+esc(cfData(n.data))+(l.length>1?' <span class="cf-more">+'+(l.length-1)+'</span>':'')+'</span>'};
   const cfCss='<style>.cf-list{overflow:auto;background:#fff;border:1px solid #ccd8e5;border-radius:6px;margin:16px 0}.cf-list table{width:100%;border-collapse:collapse;font-size:13px}.cf-list th{background:#e7eef7;text-align:left;padding:7px 8px;font-size:12px;white-space:nowrap;position:sticky;top:0;z-index:1}.cf-list td{padding:5px 8px;border-bottom:1px solid #e8edf3;vertical-align:middle;white-space:nowrap}.cf-list tr:hover td{background:#f8fafc}.cf-list .r{text-align:right;font-variant-numeric:tabular-nums}.cf-list .grp td{background:#f1f5f9;font-weight:700;padding:5px 8px}.cf-ped{font-weight:700;max-width:260px;overflow:hidden;text-overflow:ellipsis}.cf-ped small{font-weight:400;color:#64748b}.cf-in{padding-left:22px!important;color:#94a3b8}.cf-perf{display:inline-block;background:#1f2937;color:#fff;font:700 13px Consolas,"Segoe UI",monospace;letter-spacing:.3px;padding:2px 8px;border-radius:5px}.cf-it{font-weight:700;margin-left:6px}.cf-ok{color:#15803d;font-weight:600}.cf-bad{color:#b42318;font-weight:600}.cf-sm{font-size:11px;color:#64748b}.cf-rej{color:#b45309}.cf-more{font-size:11px;background:#e2e8f0;border-radius:8px;padding:0 6px;color:#334155}.cf-list td b{font-family:Consolas,monospace}.cf-st{display:inline-block;font-size:11px;font-weight:700;border-radius:9px;padding:1px 8px;border:1px solid}.cf-st.n{background:#f1f5f9;color:#475569;border-color:#cbd5e1}.cf-st.y{background:#dcfce7;color:#166534;border-color:#86efac}.cf-st.x{background:#fee2e2;color:#991b1b;border-color:#fca5a5}.cf-res{display:inline-block;background:#fef3c7;color:#92400e;border:1px solid #f59e0b;border-radius:9px;font-size:11px;font-weight:700;padding:1px 7px;margin-right:4px}.cf-mot{display:block;max-width:380px;overflow:hidden;text-overflow:ellipsis;font-size:11px;color:#64748b;cursor:pointer;margin-top:1px}.cf-mot.open{white-space:normal}.cf-list select{font-size:13px;padding:3px 4px}</style>';
   const cfIsRes=x=>/RESIDUAL/i.test([x.bloco,x.tipo,x.origem,x.categoria].join(' '));
   const cfConf=x=>{const f=cfKg(x.faturado_aureon),e=cfKg(x.embalado_kg);if(cfIsRes(x))return '<span class="cf-bad">saldo '+num(x.kg_fechamento)+' kg</span>';if(e==null||f==null)return cfPend;const d=Math.round((e-f)*10)/10;return Math.abs(d)<=0.5?'<span class="cf-ok">✓ bate</span>':'<span class="cf-bad">'+(d>0?'+'+num(d)+' sem nota':num(d)+' kg')+'</span>'};
   const cfSt=x=>{const e=String(x.estado||''),c=e==='AUTORIZADO'?'y':/^(SEM AUTORIZA|NÃO AUTORIZ)/.test(e)?'n':'x';const m=String(x.motivo||'').replace(/^SALDO RESIDUAL:\s*/i,'');return (cfIsRes(x)?'<span class="cf-res">RESIDUAL</span>':'')+'<span class="cf-st '+c+'">'+esc(e)+'</span>'+(m?'<span class="cf-mot" title="'+esc(m)+' (clique para abrir)" onclick="this.classList.toggle(\'open\')">'+esc(m)+'</span>':'')};
   const cfList=rows=>{const groups=new Map();rows.forEach((x,i)=>{const k=String(x.pedido);if(!groups.has(k))groups.set(k,[]);groups.get(k).push([x,i])});const sum=(it,k)=>it.reduce((a,[x])=>a+(Number(x[k])||0),0),has=(it,k)=>it.some(([x])=>x[k]!=null);
    const opt=(x,i)=>'<select data-cf-choice="'+i+'"><option value="">Sem autorização</option><option value="SIM"'+(x.autorizacao==='SIM'?' selected':'')+'>SIM</option><option value="NÃO"'+(x.autorizacao==='NÃO'?' selected':'')+'>NÃO</option></select>';
    const ped=x=>'<td class="cf-ped" title="'+esc(x.pedido+' · '+x.cliente)+'">'+esc(x.pedido)+' <small>'+esc(x.cliente)+'</small></td>';
    const line=(x,i,first)=>'<tr>'+(first||'<td class="cf-in">↳</td>')+'<td><span class="cf-perf">'+esc(x.perfil)+'</span><span class="cf-it">/'+esc(x.item)+'</span></td><td class="r">'+cfSol(x)+'</td><td class="r">'+cfEmb(x)+'</td><td class="r">'+cfFat(x)+'</td><td>'+cfConf(x)+'</td><td>'+cfNfs(x)+'</td><td class="r"><b>'+num(x.kg_fechamento)+'</b></td><td>'+cfSt(x)+'</td><td>'+opt(x,i)+'</td></tr>';
    const body=[...groups].map(([p,it])=>it.length===1?line(it[0][0],it[0][1],ped(it[0][0])):'<tr class="grp">'+ped(it[0][0]).replace('<td','<td colspan="2"')+'<td class="r">'+(has(it,'solicitado_kg')?num(sum(it,'solicitado_kg')):'')+'</td><td class="r">'+(has(it,'embalado_kg')?num(sum(it,'embalado_kg')):'')+'</td><td class="r">'+num(sum(it,'faturado_aureon'))+'</td><td class="cf-sm" colspan="2">'+it.length+' itens</td><td class="r">'+num(sum(it,'kg_fechamento'))+'</td><td colspan="2"></td></tr>'+it.map(([x,i])=>line(x,i)).join('')).join('');
    return cfCss+'<div class="cf-list"><table><thead><tr><th>Pedido · cliente</th><th>Perfil / item</th><th class="r">Solicitado</th><th class="r">Embalado</th><th class="r">Faturado Aureon</th><th>Confronto</th><th>Última NF</th><th class="r">kg a fechar</th><th>Situação</th><th>Autorização</th></tr></thead><tbody>'+(body||'<tr><td colspan="10" class="cf-sm" style="padding:18px">Nenhum item pendente de decisão.</td></tr>')+'</tbody></table></div>'};
   function cfBindConnect(){const b=host.querySelector('#cf-connect');if(b)b.onclick=()=>{clearTimeout(timer);refresh()}}
   function draw(s){
    const running=s.operacao?.running,rows=s.todos||[],authorized=rows.filter(x=>x.estado==='AUTORIZADO');
    const progress=window.centralCloud.closingProgress(s),fech=Array.isArray(s.fechados)?s.fechados.length:Number(s.resumo?.fechados||0),resid=rows.filter(cfIsRes).length,pend=rows.filter(x=>x.estado!=='AUTORIZADO').length;
    const dt=t=>{const m=String(t||'').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);return m?m[3]+'/'+m[2]+' '+m[4]+':'+m[5]:esc(t||'—')};
    const op=running?'<span class="cf-run">EM ANDAMENTO: '+esc(s.operacao.tipo)+'</span>':s.operacao?.tipo?'Última: '+esc(s.operacao.tipo)+(Number(s.operacao.exit_code)===0?' <span class="cf-ok">✓</span>':' <span class="cf-bad">código '+esc(s.operacao.exit_code)+'</span>'):'';
    const pill=(l,v,c)=>'<span class="cf-pill'+(c?' '+c:'')+'">'+l+' <b>'+v+'</b></span>';
    const rod=progress.tracked?'<div class="cf-rod"><span>Última rodada: <b>'+progress.sucesso+' de '+progress.total+'</b> fechados</span><progress max="'+(progress.total||1)+'" value="'+progress.sucesso+'"></progress><span class="cf-sm">'+progress.confirmados+' confirmados após coleta · '+progress.conferir+' a conferir · '+progress.restantes+(progress.running?' ainda não executados':' não executados')+' · '+progress.revisar+' ainda na carteira</span></div>':(progress.sucesso||progress.historico_total?'<div class="cf-rod"><span class="cf-sm">Último lote: '+progress.sucesso+' itens com sucesso · histórico: '+progress.historico_total+' itens</span></div>':'');
    area.innerHTML='<div class="cf-bar"><span class="cf-meta">Base <b>'+dt(s.gerado_em)+'</b> · Aureon <b>'+dt(s.aureon_exportado_em)+'</b>'+(op?' · '+op:'')+'</span>'+pill('Pendentes',pend)+pill('Autorizados',authorized.length+' · '+num(s.resumo?.kg)+' kg','y')+(resid?pill('Residual',resid,'a'):'')+pill('Já fechados',fech)+'<span class="cf-sp"></span><button id="cf-connect" class="cf-btn2" title="Conectar / recarregar controle">↻</button><button id="cf-collect" class="cf-btn2">04 — COLETAR BASES</button><button id="cf-save">SALVAR AUTORIZAÇÕES</button><button id="cf-execute" class="cf-exec">EXECUTAR AUTORIZADOS</button></div>'+rod+(s.erro?'<p class="cv-error">'+esc(s.erro)+'</p>':'')+cfList(rows)+'<details class="cf-box"><summary>BUSCAR PEDIDO PARA INCLUSÃO MANUAL</summary><form id="cf-search" class="cv-tools"><label>Pedido<input name="pedido" pattern="[0-9]+" required></label><button>BUSCAR</button></form><div id="cf-search-results"></div></details><details class="cf-box"><summary>HISTÓRICO E CONFERÊNCIA ('+(s.execucoes?.historico||[]).length+')</summary>'+table(['Quando','Pedido','Itens','Cliente','kg','Resultado'],(s.execucoes?.historico||[]).map(x=>[esc(x.quando),esc(x.pedido),esc(x.itens.join(', ')),esc(x.cliente),num(x.kg),esc(x.status)]))+'<p>Envios anteriores pendentes de confirmação: '+esc((s.execucoes?.envios_pendentes||[]).join(', ')||'nenhum')+'. Executado só fica confirmado após uma nova coleta da carteira.</p></details>';
    cfBindConnect();
    area.querySelector('#cf-save').onclick=()=>{const choices={};area.querySelectorAll('[data-cf-choice]').forEach(e=>{choices[rows[Number(e.dataset.cfChoice)].chave]=e.value});call('/save',{escolhas:choices,snapshot:s.snapshot,revisao:s.revisao})};
    area.querySelector('#cf-collect').onclick=()=>call('/collect',{});
    area.querySelector('#cf-execute').onclick=()=>{if(confirm('Fechar no Acesys os '+authorized.length+' itens com SIM válido ('+num(s.resumo?.kg)+' kg)? Confira a lista antes de continuar.'))call('/execute',{snapshot:s.snapshot,revisao:s.revisao,itens:authorized.map(x=>x.chave).sort()})};
    area.querySelector('#cf-search').onsubmit=async e=>{e.preventDefault();try{const pedido=e.target.elements.pedido.value,result=await window.centralCloud.closing('/search',{pedido});const box=area.querySelector('#cf-search-results');box.innerHTML=table(['Pedido/item','Cliente','Perfil','Solicitado Acesys kg','Embalado Acesys kg','Disponível kg','Ação'],result.itens.map((x,i)=>[esc(x.pedido+'/'+x.item),esc(x.cliente),esc(x.perfil),cfSol(x),cfEmb(x),num(x.disponivel_acesys),x.ja_na_lista||x.ja_enviado?'Já listado/enviado':'<button data-cf-include="'+i+'">INCLUIR PARA CONFERÊNCIA</button>']));box.querySelectorAll('[data-cf-include]').forEach(button=>button.onclick=()=>{const row=result.itens[Number(button.dataset.cfInclude)],motivo=prompt('Motivo para incluir '+row.pedido+'/'+row.item+' na conferência manual:');if(motivo?.trim())call('/include',{pedido:row.pedido,item:row.item,motivo,snapshot:result.snapshot})});}catch(err){show(err.message)}};
    area.querySelectorAll('button,select,input').forEach(e=>e.disabled=!!running);area.querySelector('#cf-connect').disabled=false;area.querySelector('#cf-execute').disabled=!!running||!!s.erro||!authorized.length;area.querySelector('#cf-save').disabled=!!running||!!s.erro||!rows.length;
   }
   host.querySelector('#cf-connect').onclick=refresh;await refresh();

  }
 }
 window.centralViews={render,billing,slots,action,applyQuadro,stages};
})();
