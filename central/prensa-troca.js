/* TROCA DE PRENSA POR FERRAMENTA na CARGA VS CAPACIDADE (pedido do Edvaldo, 07/12/2026).
   - A lista "5 · Ferramentas da carteira por prensa" (dentro da publicação, iframe sandbox) mostra a cada ferramenta um botão
     "Passar para P4/P7" ou "Desfazer troca", só para o dono. O clique sobe por postMessage {type:'prensa-ferramenta',
     ferramenta, prensa:'P7'|'P4'|''} ('' = desfazer) e esta página valida e publica como ação da Central.
   - Gravado em _gestao.prensaFerramenta: {'FERRAMENTA': {prensa:'P7'|'P4', de:'P7'|'P4'|'', em:'ISO'}}.
   - O PC traz pela sincronização (igual aos ajustes da Prévia) e conciliacao/ppcp_web.py põe essa prensa na carteira antes
     de distribuir a carga: a troca vale na próxima atualização (botão 02 ou PUBLICAR_SEM_COLETA). Até lá a lista mostra
     "entra na próxima atualização".
   - O iframe pergunta {type:'prensa-dono?'} e recebe {type:'prensa-dono',dono}: os botões só aparecem para o dono. */
(()=>{
 'use strict';
 const MAX=120;
 const nome=x=>String(x??'').trim();
 function listaFerramentas(snap){const F=snap?.resumo_diario?.capacidade?.ferramentas||{},m=new Map();
  for(const g of ['P7','P4','SEM'])for(const x of F[g]?.itens||[])m.set(nome(x.ferramenta).toUpperCase(),{ferramenta:nome(x.ferramenta),prensa:g});return m}
 function aplicar(next,body){
  const fe=nome(body.ferramenta),para=String(body.prensa||'');
  if(!fe||fe.length>40)throw Error('Ferramenta inválida.');
  if(!['P7','P4',''].includes(para))throw Error('Prensa inválida.');
  next._gestao??={};const t=next._gestao.prensaFerramenta??={};
  const chave=Object.keys(t).find(k=>k.trim().toUpperCase()===fe.toUpperCase());
  if(para===''){if(!chave)throw Error('Não há troca de prensa para '+fe+'.');const era=t[chave];delete t[chave];return 'Prensa de '+fe+': troca desfeita (estava '+era.prensa+')'}
  const atual=listaFerramentas(next).get(fe.toUpperCase());
  if(!atual&&!chave)throw Error('Ferramenta '+fe+' não está na carteira desta publicação.');
  if(!chave&&Object.keys(t).length>=MAX)throw Error('Limite de '+MAX+' trocas de prensa.');
  const de=chave?t[chave].de:(atual?atual.prensa:'');
  if(chave&&chave!==fe)delete t[chave];
  if(para===de){delete t[fe];return 'Prensa de '+fe+': voltou para '+para+' (troca desfeita)'}
  t[fe]={prensa:para,de:de==='SEM'?'':de,em:new Date().toISOString()};
  return 'Prensa de '+fe+': '+(de||'sem prensa')+' → '+para;
 }
 window.prensaTroca={aplicar};
 const frame=()=>document.getElementById('panel');
 const dono=()=>!!window.centralCloud?.context?.owner;
 function avisarDono(){try{frame()?.contentWindow?.postMessage({type:'prensa-dono',dono:dono()},'*')}catch(e){}}
 window.addEventListener('message',async e=>{const fr=frame();if(!fr||e.source!==fr.contentWindow)return;
  if(e.data?.type==='central-ready'||e.data?.type==='prensa-dono?')return avisarDono();
  if(e.data?.type!=='prensa-ferramenta')return;
  const erro=msg=>{try{fr.contentWindow.postMessage({type:'prensa-ferramenta-erro',msg},'*')}catch(_){}};
  if(!dono())return erro('Somente Edvaldo pode trocar a prensa.');
  try{await window.centralCloud.save({action:'prensa_ferramenta',ferramenta:nome(e.data.ferramenta).slice(0,40),prensa:String(e.data.prensa||''),obs:'Carga vs Capacidade'})}
  catch(err){erro(err.message)}});
})();
