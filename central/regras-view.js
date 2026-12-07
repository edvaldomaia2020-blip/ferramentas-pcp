/* 07/12/2026 (Edvaldo, P10/P12/P17): aba REGRAS E DECISÕES. Só o acesso pessoal do Edvaldo.
   Lê e grava pelo serviço local do computador PCP (127.0.0.1:8771, regras_central.py). Salvar não coleta nem publica:
   o robô usa as regras na próxima rodada (02 / PUBLICAR). */
(()=>{
 'use strict';
 const PCT=new Set(['excesso_pedido_pct','fat_min_produzido','fat_min_embalado','pintura_tol_pct','fechar_pct_faturado']);
 const NOMES={fila_embalagem_dias_max:'Fila de embalagem: dias máximos sem resposta',fila_embalagem_min_kg:'Fila de embalagem: kg mínimo por item',excesso_pedido_pct:'Excesso de produção aceito no pedido (%)',fat_min_produzido:'Faturar quando faturável ≥ % do pedido',fat_min_embalado:'Faturar quando embalado ≥ % do produzido',pintura_tol_pct:'Tolerância de retorno da pintura (%)',tarugo_horas_min:'Alerta de tarugo abaixo de (horas)',fechar_pct_faturado:'Propor fechar saldo com faturado ≥ (%)',saldo_pos_nf_max_kg:'Sobra depois de NF do pedido que sai do previsto (até kg)'};
 const DIAS=['seg','ter','qua','qui','sex'];
 function render(host,ctx){
  const {esc,num,table}=ctx;let st=null,R=null;
  host.innerHTML='<h2>REGRAS E DECISÕES DO PCP</h2><p class="cv-note">Somente você vê esta aba. Aqui ficam as decisões por pedido, as regras por cliente, os grupos que faturam juntos, as notas canceladas e os parâmetros do robô. A planilha (aba LANCAR) não conta mais. Salvar grava no computador PCP; o robô usa na próxima rodada (02 / PUBLICAR). Cada gravação guarda a versão anterior.</p><p id="rg-status" role="status"></p><div class="cv-tools"><button id="rg-load">CONECTAR / RECARREGAR</button></div><div id="rg-area"></div>';
  const area=host.querySelector('#rg-area'),msg=(t,ok)=>{const e=host.querySelector('#rg-status');e.textContent=t;e.className=ok?'cv-ok':'cv-error'};
  const inp=(name,val,attrs='')=>'<input data-f="'+name+'" value="'+esc(val??'')+'" '+attrs+'>';
  const chk=(name,on)=>'<input type="checkbox" data-f="'+name+'"'+(on?' checked':'')+'>';
  const btn=(act,i,txt)=>'<button type="button" data-act="'+act+'" data-i="'+i+'">'+txt+'</button>';
  function lists(){
   return {ped:Object.entries(R.pedidos||{}).map(([p,v])=>({pedido:p,...v})),cli:Object.entries(R.clientes||{}).map(([n,v])=>({nome:n,...v})),
    gru:Object.entries(R.grupos||{}).map(([n,v])=>({nome:n,membros:(v||[]).join(', ')})),nf:(R.nf_canceladas||[]).map(x=>typeof x==='string'?{nf:x,obs:''}:x)};
  }
  let L=null;
  function harvest(){
   if(!L)return;
   area.querySelectorAll('[data-row]').forEach(tr=>{const [k,i]=tr.dataset.row.split(':'),o=L[k][Number(i)];tr.querySelectorAll('[data-f]').forEach(e=>{const f=e.dataset.f;
    if(f.startsWith('dia'))return;o[f]=e.type==='checkbox'?e.checked:e.value});if(k==='cli')o.dias_semana=[...tr.querySelectorAll('[data-f^="dia"]')].filter(e=>e.checked).map(e=>Number(e.dataset.f.slice(3)))});
   area.querySelectorAll('[data-param]').forEach(e=>{const k=e.dataset.param,v=Number(String(e.value).replace(',','.'));R.parametros[k]=PCT.has(k)?v/100:v});
  }
  function doc(){
   const out={parametros:R.parametros,pedidos:{},clientes:{},grupos:{},nf_canceladas:L.nf.filter(x=>String(x.nf).trim()).map(x=>({nf:String(x.nf).trim(),obs:x.obs||''}))};
   for(const x of L.ped){const p=String(x.pedido).trim();if(!p)continue;if(out.pedidos[p])throw Error('Pedido '+p+' aparece duas vezes.');out.pedidos[p]={decisao:x.decisao,depende:String(x.depende||'').split(/[,; ]+/).filter(Boolean),obs:x.obs||'',em:x.em||'',origem:x.origem||'Central'}}
   for(const x of L.cli){const n=String(x.nome).trim();if(!n)continue;out.clientes[n]={carga_min_kg:x.carga_min_kg,carga_fatura_embalado:!!x.carga_fatura_embalado,aceita_parcial:!!x.aceita_parcial,parcial_min_kg:x.parcial_min_kg,so_100:!!x.so_100,espera_todos_pedidos:!!x.espera_todos_pedidos,fora_da_previsao:!!x.fora_da_previsao,dias_semana:x.dias_semana||[],obs:x.obs||''}}
   for(const x of L.gru){const n=String(x.nome).trim();if(n)out.grupos[n]=String(x.membros||'').split(',').map(s=>s.trim()).filter(Boolean)}
   return out;
  }
  function draw(){
   const t=st.tarugo||{},c=t.calculo||{},b=c.bitolas||{},cont=t.contagem||{};
   const opts=v=>st.decisoes.map(d=>'<option'+(d===v?' selected':'')+'>'+esc(d)+'</option>').join('');
   area.innerHTML='<p>Regras gravadas em: <b>'+esc(st.versao||'sem data')+'</b></p>'
   +'<h3>TARUGO POR BITOLA</h3><p>Contagem de '+esc(cont.data||'?')+' '+esc(cont.hora||'')+' ('+esc(cont.fonte||'')+'). Saldo = contagem + chegadas do SAP − consumo do Acesys. Cálculo de '+esc(c.calculado_em||'?')+'.</p>'
   +table(['Bitola','Contagem kg','Chegou kg','Consumido kg','Saldo kg','Horas de produção','Situação'],Object.values(b).map(x=>[esc(x.bitola),num(x.contagem_kg),num(x.chegou_kg),num(x.consumido_kg),'<b>'+num(x.saldo_kg)+'</b>',num(x.horas),x.saldo_kg<0?'<span class="cv-error">NEGATIVO: chegada sem lançamento no SAP ou contagem antiga</span>':x.alerta?'<span class="cv-error">ABAIXO DE '+num(c.horas_min)+' h</span>':'<span class="cv-ok">OK</span>']))
   +'<form id="rg-tarugo" class="cv-tools"><label>Data<input type="date" name="data" required value="'+new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'})+'"></label><label>Hora<input type="time" name="hora" required></label><label>Tarugo 7" (P7) kg<input name="P7" inputmode="decimal" required></label><label>Tarugo 4" (P4) kg<input name="P4" inputmode="decimal" required></label><button>GRAVAR NOVA CONTAGEM</button></form>'
   +'<h3>DECISÕES POR PEDIDO</h3><p>DEPENDE DE OUTRO PEDIDO = fatura junto com os pedidos informados. Decisão manual vence as regras de cliente.</p>'
   +table(['Pedido','Decisão','Faturar junto com','Observação','Desde',''],L.ped.map((x,i)=>[inp('pedido',x.pedido,'size="7"'),'<select data-f="decisao">'+opts(x.decisao)+'</select>',inp('depende',Array.isArray(x.depende)?x.depende.join(', '):x.depende,'size="14" placeholder="13675, 13679"'),inp('obs',x.obs,'size="40"'),esc(x.em||''),btn('del-ped',i,'Remover')]))
   +'<div class="cv-tools">'+btn('add-ped',0,'+ PEDIDO')+'</div>'
   +'<h3>REGRAS POR CLIENTE</h3><p>O nome é um trecho do nome do cliente (ex.: AELSON). Carga mínima: só prevê quando o embalado do cliente soma esse peso. Marcando "fatura todo o embalado", passou da carga vai todo o embalado em estoque do cliente para o faturamento do dia, mesmo com pedido incompleto. Aceita parcial: fatura o embalado acima do mínimo. Dias: só prevê nesses dias.</p>'
   +table(['Cliente','Carga mín. kg','Carga fatura todo o embalado','Aceita parcial','Mín. parcial kg','Só 100%','Espera todos os pedidos','Fora da previsão','Dias de faturamento','Observação',''],L.cli.map((x,i)=>[inp('nome',x.nome,'size="14"'),inp('carga_min_kg',x.carga_min_kg,'size="7"'),chk('carga_fatura_embalado',x.carga_fatura_embalado),chk('aceita_parcial',x.aceita_parcial),inp('parcial_min_kg',x.parcial_min_kg,'size="7"'),chk('so_100',x.so_100),chk('espera_todos_pedidos',x.espera_todos_pedidos),chk('fora_da_previsao',x.fora_da_previsao),DIAS.map((d,j)=>'<label style="display:inline">'+chk('dia'+j,(x.dias_semana||[]).includes(j))+d+'</label>').join(' '),inp('obs',x.obs,'size="24"'),btn('del-cli',i,'Remover')]))
   +'<div class="cv-tools">'+btn('add-cli',0,'+ CLIENTE')+'</div>'
   +'<h3>GRUPOS DE CLIENTES (FATURAM JUNTOS)</h3>'
   +table(['Grupo','Clientes do grupo (separados por vírgula)',''],L.gru.map((x,i)=>[inp('nome',x.nome,'size="16"'),inp('membros',x.membros,'size="60"'),btn('del-gru',i,'Remover')]))
   +'<div class="cv-tools">'+btn('add-gru',0,'+ GRUPO')+'</div>'
   +'<h3>NOTAS CANCELADAS NO AUREON</h3><p>Nota cancelada não baixa pedido. Use o formato 29361-1.</p>'
   +table(['Nota','Observação',''],L.nf.map((x,i)=>[inp('nf',x.nf,'size="10"'),inp('obs',x.obs,'size="50"'),btn('del-nf',i,'Remover')]))
   +'<div class="cv-tools">'+btn('add-nf',0,'+ NOTA')+'</div>'
   +'<h3>PARÂMETROS DO ROBÔ</h3>'
   +table(['Parâmetro','Valor'],Object.keys(NOMES).map(k=>[esc(NOMES[k]),'<input data-param="'+k+'" size="6" value="'+esc(PCT.has(k)?Math.round((R.parametros[k]??0)*1000)/10:R.parametros[k]??'')+'">']))
   +'<div class="cv-tools"><button type="button" id="rg-save">SALVAR REGRAS</button></div>'
   +(st.historico?.length?'<p>Versões anteriores guardadas: '+esc(st.historico.slice(0,5).join(', '))+'</p>':'');
   const tabs=[...area.querySelectorAll('.cv-table tbody')];[[1,'ped'],[2,'cli'],[3,'gru'],[4,'nf']].forEach(([n,k])=>[...tabs[n].rows].forEach((tr,i)=>tr.dataset.row=k+':'+i));
   area.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{harvest();const [op,k]=b.dataset.act.split('-'),i=Number(b.dataset.i);
    if(op==='del')L[k].splice(i,1);else L[k].push(k==='ped'?{pedido:'',decisao:'FATURAR HOJE',depende:'',obs:'',em:''}:k==='cli'?{nome:'',dias_semana:[]}:k==='gru'?{nome:'',membros:''}:{nf:'',obs:''});draw();msg('Alteração ainda não salva. Clique SALVAR REGRAS.',false)});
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
