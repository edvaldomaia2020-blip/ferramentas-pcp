/* EDITAR PAINEL — quadros por etapa com arrastar e soltar (08/12/2026, pedido do Edvaldo).
   Cada etapa física do perfil vira um quadro com os cards (cliente · kg). Arrastar um card para outro quadro
   (ou tocar no card e escolher "Mover para…", no celular) cria uma alteração pendente. Nada é gravado até
   SALVAR E PUBLICAR, que envia todas as alterações de uma vez (ação ajustes_lote em cloud-views.js).
   Regras preservadas: mover conserva o total físico e junta no mesmo cliente do destino (sem duplicar);
   editar quantidade muda só aquela linha; excluir tira a linha só daquela etapa. Não altera SAP, Acesys, NF nem carteira. */
(()=>{
 'use strict';
 const ORDEM=['FILA DE EMBALAGEM','FILA DE PINTURA','EMBALADO EM ESTOQUE','FATURAMENTO PREVISTO','AGUARDANDO LIBERAÇÃO COMERCIAL','ESTOQUE SEM CLIENTE'];
 const DICA={'FILA DE EMBALAGEM':'Extrudado aguardando apontamento de embalagem','FILA DE PINTURA':'Já embalado na extrusão, aguardando pintar','EMBALADO EM ESTOQUE':'Pronto, aguardando faturar','FATURAMENTO PREVISTO':'Separado para faturar','AGUARDANDO LIBERAÇÃO COMERCIAL':'Pronto, aguardando o comercial','ESTOQUE SEM CLIENTE':'Material sem pedido'};
 const css=document.createElement('style');
 css.textContent=`
 .ep-top{display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:14px 0}
 .ep-top label{display:block;font-size:13px;font-weight:600;color:#33475b}
 .ep-top input{display:block;margin-top:4px;padding:10px;border:1px solid #9fb3c9;border-radius:4px;min-width:240px;font-size:14px}
 .ep-total{margin-left:auto;padding:10px 14px;background:#fff;border:1px solid #ccd8e5;border-radius:6px;font-size:13px;color:#33475b}
 .ep-total b{font-size:18px;color:#1b2430}
 .ep-board{display:grid;grid-template-columns:repeat(6,minmax(190px,1fr));gap:10px;align-items:start}
 @media(max-width:1500px){.ep-board{grid-template-columns:repeat(3,minmax(200px,1fr))}}
 @media(max-width:760px){.ep-board{grid-template-columns:1fr}}
 .ep-col{background:#eef1f4;border:1px solid #cfd7df;border-radius:8px;display:flex;flex-direction:column;min-height:160px;transition:box-shadow .12s,background .12s}
 .ep-col.over{background:#e3f1ee;box-shadow:0 0 0 3px #0F766E inset}
 .ep-col h3{margin:0;padding:10px 12px 4px;font-size:13px;letter-spacing:.3px;color:#1b2430}
 .ep-col .ep-sub{padding:0 12px 6px;font-size:11px;color:#5b6b7b}
 .ep-col .ep-sum{padding:6px 12px 8px;border-bottom:1px solid #cfd7df;font-size:13px;color:#33475b;display:flex;justify-content:space-between;gap:6px}
 .ep-col .ep-sum b{font-size:16px;color:#1b2430}
 .ep-delta{font-size:12px;font-weight:700}.ep-delta.mais{color:#12634b}.ep-delta.menos{color:#9b211c}
 .ep-list{padding:8px;display:flex;flex-direction:column;gap:6px;max-height:62vh;overflow:auto}
 .ep-empty{font-size:12px;color:#7a8794;text-align:center;padding:14px 4px;border:1px dashed #b9c4cf;border-radius:6px}
 .ep-card{background:#fff;border:1px solid #cfd7df;border-left:4px solid #6b7a89;border-radius:6px;padding:8px 9px;cursor:grab;user-select:none;touch-action:manipulation}
 .ep-card:hover{border-color:#0F766E;border-left-color:#0F766E}
 .ep-card.drag{opacity:.45}
 .ep-card.mudou{border-left-color:#c98a12;background:#fffaf0}
 .ep-card.hit{box-shadow:0 0 0 2px #0F766E}
 .ep-card.dim{display:none}
 .ep-card .ep-cli{font-weight:700;font-size:13px;color:#1b2430;display:flex;justify-content:space-between;gap:6px}
 .ep-card .ep-kg{font-size:15px;font-weight:700;color:#1b2430;margin-top:2px}
 .ep-card .ep-antes{font-size:11px;color:#8a6a1c}
 .ep-card .ep-cores{display:flex;flex-wrap:wrap;gap:3px;margin-top:4px}
 .ep-card .ep-cores span{font-size:10px;padding:1px 5px;border-radius:8px;background:#eef1f4;color:#33475b}
 .ep-card button.ep-menu{border:0;background:#eef1f4;color:#1b2430;border-radius:4px;padding:0 8px;font-size:16px;line-height:22px;cursor:pointer}
 .ep-pend{margin:16px 0;background:#fff;border:1px solid #ccd8e5;border-radius:6px;padding:14px}
 .ep-pend h3{margin:0 0 8px;font-size:15px}
 .ep-pend ol{margin:0 0 10px;padding-left:22px;font-size:13px;line-height:1.7}
 .ep-pend ol button{margin-left:8px;font-size:11px;padding:2px 8px;border:1px solid #9fb3c9;background:#fff;border-radius:4px;cursor:pointer}
 .ep-pend .ep-save{display:flex;flex-wrap:wrap;gap:10px;align-items:end}
 .ep-pend .ep-save label{font-size:13px;font-weight:600;color:#33475b}
 .ep-pend .ep-save input{display:block;margin-top:4px;padding:10px;border:1px solid #9fb3c9;border-radius:4px;min-width:320px;max-width:100%}
 .ep-btn{padding:10px 16px;border:0;border-radius:4px;font-weight:700;cursor:pointer}
 .ep-btn.go{background:#0F766E;color:#fff}.ep-btn.go:disabled{background:#9fb3b0;cursor:not-allowed}
 .ep-btn.alt{background:#fff;color:#1b2430;border:1px solid #9fb3c9}
 .ep-btn.del{background:#fff;color:#9b211c;border:1px solid #d9a6a2}
 dialog.ep-dlg{border:0;border-radius:10px;padding:0;max-width:420px;width:calc(100% - 24px);box-shadow:0 12px 40px rgba(0,0,0,.3)}
 dialog.ep-dlg::backdrop{background:rgba(16,32,48,.45)}
 .ep-dlg form{padding:18px}
 .ep-dlg h3{margin:0 0 4px;font-size:16px}
 .ep-dlg p{margin:0 0 12px;font-size:13px;color:#33475b}
 .ep-dlg label{display:block;font-size:13px;font-weight:600;color:#33475b;margin:10px 0 0}
 .ep-dlg input,.ep-dlg select{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:10px;border:1px solid #9fb3c9;border-radius:4px;font-size:14px}
 .ep-dlg .ep-tabs{display:flex;gap:6px;margin:6px 0 4px;flex-wrap:wrap}
 .ep-dlg .ep-tabs button{flex:1;padding:8px;border:1px solid #9fb3c9;background:#fff;border-radius:4px;cursor:pointer;font-weight:600;font-size:12px}
 .ep-dlg .ep-tabs button.on{background:#1b2430;color:#fff;border-color:#1b2430}
 .ep-dlg .ep-acts{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}
 .ep-dlg .ep-err{color:#9b211c;font-weight:600;font-size:13px;min-height:1em;margin-top:8px}
 `;
 document.head.append(css);

 let guardadas=[],motivoGuardado='';/* alterações pendentes sobrevivem a uma nova publicação que chegue enquanto edita */
 function render(host,ctx,h){
  const {esc,num,save,show,stages,applyQuadro,owner}=h,d=ctx.data||{};
  const nomes=new Set(stages.map(s=>s[0])),ordem=[...ORDEM.filter(x=>nomes.has(x)),...stages.map(s=>s[0]).filter(x=>!ORDEM.includes(x))];
  const base=(d.quadros||[]).filter(x=>Number(x.kg)>0&&nomes.has(x.quadro)).map(x=>({...x}));
  const key=(q,c)=>q+'\u0001'+c;
  const original=new Map(base.map(x=>[key(x.quadro,x.cliente),Number(x.kg)]));
  let ops=[],atual=base.map(x=>({...x})),busca='',perdidas=0;
  for(const op of guardadas){try{atual=applyQuadro(atual.map(x=>({...x})),op).quadros;ops.push(op)}catch(e){perdidas++}}
  guardadas=ops;
  const totalFisico=l=>l.reduce((s,x)=>s+Number(x.kg||0),0);

  host.insertAdjacentHTML('beforeend','<h2>EDITAR PAINEL</h2><p class="cv-note">Cada quadro é uma etapa do material. <b>Arraste o card</b> do cliente para o quadro onde ele deve ficar (no celular, toque no card e escolha <b>Mover para…</b>). No card você também pode <b>editar a quantidade</b> ou <b>excluir da análise</b>. As alterações ficam pendentes até clicar <b>SALVAR E PUBLICAR</b>. Mover conserva o total físico e junta no mesmo cliente do destino, sem duplicar. Nada disso altera SAP, Acesys, notas fiscais nem a carteira por pedido. O histórico permite restaurar uma publicação anterior.</p>');
  if(!owner){host.insertAdjacentHTML('beforeend','<p>Somente o acesso pessoal de Edvaldo pode editar. Abaixo, a posição publicada.</p>');}
  host.insertAdjacentHTML('beforeend','<div class="ep-top"><label>Localizar cliente<input id="ep-busca" type="search" placeholder="Digite parte do nome" autocomplete="off"></label><span id="ep-achados" style="font-size:13px;color:#33475b"></span><div class="ep-total">Total físico nos quadros<br><b id="ep-total"></b> <span id="ep-total-d"></span></div></div><div class="ep-board" id="ep-board"></div>'+(owner?'<div class="ep-pend" id="ep-pend"></div>':''));
  const board=host.querySelector('#ep-board');
  const dlg=document.createElement('dialog');dlg.className='ep-dlg';host.append(dlg);

  function recompute(){
   let l=base.map(x=>({...x}));
   for(const op of ops)l=applyQuadro(l,op).quadros;
   atual=l;
  }
  function delta(v){if(Math.abs(v)<.0005)return '';return '<span class="ep-delta '+(v>0?'mais':'menos')+'">'+(v>0?'+':'−')+num(Math.abs(v))+' kg</span>';}
  function draw(){
   guardadas=ops;
   const q=busca.toLocaleUpperCase('pt-BR');let achados=0;
   board.innerHTML=ordem.map(st=>{
    const cards=atual.filter(x=>x.quadro===st).sort((a,b)=>Number(b.kg)-Number(a.kg));
    const tot=totalFisico(cards),tot0=base.filter(x=>x.quadro===st).reduce((s,x)=>s+Number(x.kg),0);
    const html=cards.map(x=>{
     const k=key(x.quadro,x.cliente),antes=original.get(k),mudou=antes===undefined||Math.abs(antes-Number(x.kg))>.0005;
     const hit=q&&x.cliente.toLocaleUpperCase('pt-BR').includes(q);if(hit)achados++;
     const cores=x.cores&&typeof x.cores==='object'?Object.entries(x.cores).filter(([,v])=>Number(v)>0).sort((a,b)=>b[1]-a[1]).slice(0,4):[];
     return '<div class="ep-card'+(mudou?' mudou':'')+(hit?' hit':'')+(q&&!hit?' dim':'')+'" draggable="'+(owner?'true':'false')+'" data-k="'+esc(k)+'" tabindex="0" role="button" aria-label="'+esc(x.cliente+' · '+num(x.kg)+' kg · '+st)+'">'
      +'<div class="ep-cli"><span>'+esc(x.cliente)+'</span>'+(owner?'<button class="ep-menu" type="button" title="Mover, editar ou excluir" aria-label="Opções de '+esc(x.cliente)+'">⋯</button>':'')+'</div>'
      +'<div class="ep-kg">'+num(x.kg)+' kg</div>'
      +(mudou?'<div class="ep-antes">'+(antes===undefined?'novo neste quadro':'antes: '+num(antes)+' kg')+'</div>':'')
      +(cores.length?'<div class="ep-cores">'+cores.map(([c,v])=>'<span>'+esc(c)+' '+num(Math.round(v))+'</span>').join('')+'</div>':'')
      +'</div>';
    }).join('');
    return '<section class="ep-col" data-st="'+esc(st)+'"><h3>'+esc(st)+'</h3><div class="ep-sub">'+esc(DICA[st]||'')+'</div><div class="ep-sum"><span><b>'+num(tot)+' kg</b> · '+cards.length+' cliente'+(cards.length===1?'':'s')+'</span>'+delta(tot-tot0)+'</div><div class="ep-list">'+(html||'<div class="ep-empty">'+(owner?'Solte um card aqui':'Sem material')+'</div>')+'</div></section>';
   }).join('');
   const t=totalFisico(atual),t0=totalFisico(base);
   host.querySelector('#ep-total').textContent=num(t)+' kg';host.querySelector('#ep-total-d').innerHTML=delta(t-t0);
   host.querySelector('#ep-achados').textContent=q?(achados?achados+' card'+(achados>1?'s':'')+' encontrado'+(achados>1?'s':''):'Nenhum cliente encontrado'):'';
   drawPend();bind();
  }
  function opText(op){
   if(op.action==='mover_material')return 'Mover <b>'+esc(op.cliente)+'</b> · '+num(op.kg)+' kg · '+esc(op.origem)+' → '+esc(op.destino);
   if(op.action==='editar_quantidade')return 'Editar <b>'+esc(op.cliente)+'</b> em '+esc(op.origem)+' para '+num(op.kg)+' kg';
   return 'Excluir da análise <b>'+esc(op.cliente)+'</b> · '+esc(op.origem)+' ('+num(op.kg)+' kg)';
  }
  function drawPend(){
   const p=host.querySelector('#ep-pend');if(!p)return;
   const motivo=p.querySelector('#ep-motivo')?.value||'';
   p.innerHTML='<h3>ALTERAÇÕES A SALVAR ('+ops.length+')</h3>'+(ops.length?'<ol>'+ops.map((op,i)=>'<li>'+opText(op)+'<button type="button" data-undo="'+i+'">desfazer</button></li>').join('')+'</ol>':'<p style="font-size:13px;color:#5b6b7b;margin:0 0 10px">Nenhuma alteração ainda. Arraste um card ou use o botão ⋯ do card.</p>')
    +'<div class="ep-save"><label>Motivo (vale para todas)<input id="ep-motivo" maxlength="300" placeholder="Ex.: conferido no chão de fábrica"></label><button type="button" class="ep-btn go" id="ep-salvar"'+(ops.length?'':' disabled')+'>SALVAR E PUBLICAR</button><button type="button" class="ep-btn alt" id="ep-descartar"'+(ops.length?'':' disabled')+'>DESCARTAR ALTERAÇÕES</button></div>';
   p.querySelector('#ep-motivo').value=motivo||motivoGuardado;p.querySelector('#ep-motivo').oninput=e=>{motivoGuardado=e.target.value};
   p.querySelectorAll('[data-undo]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.undo);const resto=ops.filter((_,j)=>j!==i);try{ops=resto;recompute();}catch(e){ops=ops.slice(0,i);recompute();show('As alterações feitas depois desta dependiam dela e também foram desfeitas.');}draw();});
   p.querySelector('#ep-descartar').onclick=()=>{if(!confirm('Descartar as '+ops.length+' alterações não salvas?'))return;ops=[];recompute();draw();};
   p.querySelector('#ep-salvar').onclick=async()=>{
    const obs=p.querySelector('#ep-motivo').value.trim();if(!obs){show('Informe o motivo antes de salvar.');p.querySelector('#ep-motivo').focus();return;}
    const exc=ops.filter(o=>o.action==='excluir_analise');
    if(exc.length&&!confirm('Há '+exc.length+' exclusão(ões) da análise. O total físico será reduzido em '+num(exc.reduce((s,o)=>s+Number(o.kg),0))+' kg. Continuar?'))return;
    const envio=ops.map(({action,origem,cliente,kg,destino})=>({action,origem,cliente,kg,...(destino?{destino}:{})}));
    guardadas=[];motivoGuardado='';/* a tela é redesenhada com a nova publicação já com as alterações aplicadas */
    const ok=await save({action:'ajustes_lote',ops:envio,obs});
    if(!ok){guardadas=envio;motivoGuardado=obs;}
   };
  }
  function addOp(op){
   try{const l=applyQuadro(atual.map(x=>({...x})),op);ops.push(op);atual=l.quadros;show('');draw();return true}catch(e){return e.message}
  }
  function find(k){return atual.find(x=>key(x.quadro,x.cliente)===k)}
  function abrir(k,destino){
   const row=find(k);if(!row)return;
   let modo=destino?'mover':'mover';
   const outros=ordem.filter(s=>s!==row.quadro);
   dlg.innerHTML='<form method="dialog"><h3>'+esc(row.cliente)+'</h3><p>'+esc(row.quadro)+' · saldo '+num(row.kg)+' kg</p>'
    +(destino?'':'<div class="ep-tabs"><button type="button" data-m="mover" class="on">MOVER PARA…</button><button type="button" data-m="editar">EDITAR QUANTIDADE</button><button type="button" data-m="excluir">EXCLUIR DA ANÁLISE</button></div>')
    +'<div data-p="mover"><label>Para o quadro<select name="destino">'+outros.map(s=>'<option'+(s===destino?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label><label>Quantidade a mover (kg)<input name="kgm" type="number" step=".001" min=".001" max="'+row.kg+'" value="'+row.kg+'" inputmode="decimal"></label><p style="margin-top:6px;font-size:12px">Deixe o saldo inteiro para mover tudo, ou informe só uma parte.</p></div>'
    +'<div data-p="editar" hidden><label>Nova quantidade total desta linha (kg)<input name="kge" type="number" step=".001" min="0" value="'+row.kg+'" inputmode="decimal"></label><p style="margin-top:6px;font-size:12px">Pode aumentar, reduzir ou zerar. Muda só esta etapa.</p></div>'
    +'<div data-p="excluir" hidden><p style="margin-top:10px">Retira os '+num(row.kg)+' kg de '+esc(row.cliente)+' só desta etapa. O total físico da análise diminui.</p></div>'
    +'<div class="ep-err" role="alert"></div><div class="ep-acts"><button type="button" class="ep-btn alt" data-x>CANCELAR</button><button type="submit" class="ep-btn go">'+(destino?'MOVER':'CONFIRMAR')+'</button></div></form>';
   const f=dlg.querySelector('form'),err=dlg.querySelector('.ep-err');
   const set=m=>{modo=m;dlg.querySelectorAll('[data-m]').forEach(b=>b.classList.toggle('on',b.dataset.m===m));dlg.querySelectorAll('[data-p]').forEach(p=>p.hidden=p.dataset.p!==m);const sub=f.querySelector('[type=submit]');sub.className='ep-btn '+(m==='excluir'?'del':'go');};
   dlg.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>set(b.dataset.m));
   dlg.querySelector('[data-x]').onclick=()=>dlg.close();
   f.onsubmit=e=>{
    e.preventDefault();let op;
    if(modo==='mover')op={action:'mover_material',origem:row.quadro,cliente:row.cliente,destino:f.elements.destino.value,kg:Number(String(f.elements.kgm.value).replace(',','.'))};
    else if(modo==='editar'){const v=String(f.elements.kge.value).trim();op={action:'editar_quantidade',origem:row.quadro,cliente:row.cliente,kg:v===''?null:Number(v.replace(',','.'))};}
    else op={action:'excluir_analise',origem:row.quadro,cliente:row.cliente,kg:Number(row.kg)};
    const r=addOp(op);if(r===true)dlg.close();else err.textContent=r;
   };
   dlg.showModal();
   const first=f.querySelector(destino?'[name=kgm]':'[data-m=mover]');first?.focus();if(destino)f.elements.kgm.select();
  }
  let arrastando=null;
  function bind(){
   if(!owner)return;
   board.querySelectorAll('.ep-card').forEach(c=>{
    c.addEventListener('dragstart',e=>{arrastando=c.dataset.k;c.classList.add('drag');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',c.dataset.k)}catch(_){}});
    c.addEventListener('dragend',()=>{c.classList.remove('drag');arrastando=null;board.querySelectorAll('.over').forEach(x=>x.classList.remove('over'))});
    c.querySelector('.ep-menu').onclick=e=>{e.stopPropagation();abrir(c.dataset.k)};
    c.addEventListener('click',()=>abrir(c.dataset.k));
    c.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();abrir(c.dataset.k)}});
   });
   board.querySelectorAll('.ep-col').forEach(col=>{
    col.addEventListener('dragover',e=>{if(!arrastando)return;const row=find(arrastando);if(!row||row.quadro===col.dataset.st)return;e.preventDefault();e.dataTransfer.dropEffect='move';col.classList.add('over')});
    col.addEventListener('dragleave',e=>{if(!col.contains(e.relatedTarget))col.classList.remove('over')});
    col.addEventListener('drop',e=>{e.preventDefault();col.classList.remove('over');const k=arrastando;arrastando=null;const row=k&&find(k);if(!row||row.quadro===col.dataset.st)return;abrir(k,col.dataset.st)});
   });
  }
  host.querySelector('#ep-busca').oninput=e=>{busca=e.target.value.trim();draw();const first=board.querySelector('.ep-card.hit');if(first)first.scrollIntoView({block:'nearest',behavior:'smooth'});};
  draw();
  if(perdidas)show(perdidas+' alteração(ões) pendente(s) não cabiam mais na nova publicação e foram descartadas. Confira os quadros.');else if(ops.length)show('Você tem '+ops.length+' alteração(ões) pendente(s), ainda não salvas.',true);
 }
 window.editarPainel={render};
})();
