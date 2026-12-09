/* Tela PRÉVIA DE FATURAMENTO da Central (substitui a planilha de prévia).
   Edição fica num rascunho no navegador e recalcula na hora; SALVAR E PUBLICAR grava tudo de uma vez
   em _gestao.previa (somente o acesso do Edvaldo). Visual no padrão da Carga vs Capacidade (.cvx). */
(()=>{
 'use strict';
 const P=window.previaFaturamento;
 const dayNow=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
 /* Nome curto do cliente: 1º nome + 2º nome (completo até 10 letras, senão abreviado); ignora DE/DA/DO/E. */
 const curto=n=>{if(/^NÃO ESTÁ NA CARTEIRA/i.test(String(n||'')))return 'FORA DA CARTEIRA';const w=String(n||'').replace(/[()]/g,' ').trim().toLocaleUpperCase('pt-BR').split(/\s+/).filter(x=>x&&!['DE','DA','DO','DOS','DAS','E','&','-'].includes(x));if(!w.length)return '(sem cliente)';if(w.length===1)return w[0];const b=w[1];return w[0]+' '+(b.length<=10?b:b[0]+'.')};
 const br=d=>d?d.slice(8,10)+'/'+d.slice(5,7):'';
 const wd=d=>d?['dom','seg','ter','qua','qui','sex','sáb'][new Date(d+'T12:00:00Z').getUTCDay()]+' '+br(d):'';
 const css=document.createElement('style');
 css.textContent=`.pvx{--ink:#1B2430;--sub:#4A5565;--line:#D5DBE3;--bg:#F4F6F9;--navy:#1F3864;--ok:#1E7B34;--okbg:#E7F4EA;--bad:#B42318;--badbg:#FDECEA;--warn:#9A5B00;--warnbg:#FFF4E0;--p7:#1F3864;--p4:#2E6B5E;--pt:#8A4B08;--ft:#16786b;
 color:var(--ink);font-family:"Segoe UI",Calibri,Arial,sans-serif;font-size:12px;line-height:1.3;display:flex;flex-direction:column;gap:6px;width:100%;max-width:none;overflow-x:hidden}
.pvx *{box-sizing:border-box}
.pvx .hd{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:4px 13px;border-bottom:2px solid var(--navy);padding-bottom:5px}
.pvx .hd h2{margin:0;font-size:19px;color:var(--navy)}.pvx .hd p{margin:2px 0 0;color:var(--sub);font-size:11px}
.pvx .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.pvx .kpi{background:#fff;border:1px solid var(--line);border-top:4px solid var(--c,var(--navy));border-radius:4px;padding:7px 9px}
.pvx .kpi span{display:block;font-size:10px;color:var(--sub);text-transform:uppercase;letter-spacing:.2px}
.pvx .kpi b{display:block;font-size:22px;font-variant-numeric:tabular-nums;line-height:1.15}.pvx .kpi small{font-size:11px;color:var(--sub)}
.pvx .band{background:var(--navy);color:#fff;font-weight:700;font-size:12px;padding:5px 8px;border-radius:2px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}.pvx .band span{font-weight:400;color:#C9D4E8;font-size:11px}
.pvx .wrap{overflow-x:auto;border:1px solid var(--line);border-radius:4px;background:#fff}
.pvx table{border-collapse:collapse;width:100%;font-size:12px}
.pvx th{background:var(--bg);color:var(--sub);font-size:10px;font-weight:600;text-align:left;padding:5px 7px;border-bottom:1px solid var(--line);white-space:nowrap}
.pvx td{padding:4px 7px;border-bottom:1px solid #E8ECF1;vertical-align:middle;font-variant-numeric:tabular-nums}
.pvx td.n,.pvx th.n{text-align:right}
.pvx tr.dia{cursor:pointer}.pvx tr.dia:hover td{background:#F7F9FC}.pvx tr.depois td{color:#8A94A3}
.pvx tr.det td{background:#FAFBFD;padding:6px 10px 8px 28px;font-size:11px;color:var(--sub)}
.pvx .m{display:flex;align-items:center;gap:6px;min-width:120px}.pvx .m .bar{flex:1;height:7px;background:#E6EAF0;border-radius:4px;overflow:hidden}.pvx .m .bar i{display:block;height:100%;background:var(--c)}.pvx .m .bar.over i{background:var(--bad)}.pvx .m em{font-style:normal;font-size:11px;width:34px;text-align:right}.pvx .m em.over{color:var(--bad);font-weight:700}
.pvx .pill{display:inline-block;font-weight:700;font-size:10px;padding:2px 6px;border-radius:3px;white-space:nowrap}
.pvx .pill.ESTOUROU{background:var(--badbg);color:var(--bad)}.pvx .pill.QUASE{background:var(--warnbg);color:var(--warn)}.pvx .pill.FECHADO{background:var(--okbg);color:var(--ok)}.pvx .pill.ABERTO{background:#E8EDF6;color:var(--navy)}
.pvx .ft{font-weight:700}.pvx .chips{display:flex;flex-wrap:wrap;gap:4px 10px}.pvx .chips span{white-space:nowrap}.pvx .chips b{color:var(--ink)}
.pvx .cv-note{margin:0;padding:3px 8px;font-size:11px;line-height:1.3;border-radius:3px}.pvx .warn{padding:3px 8px!important;font-size:11px!important}.pvx .hd{padding-bottom:3px}.pvx .hd h2{font-size:16px}.pvx .svln{display:flex;align-items:center;gap:8px}.pvx .svln .svst{font-weight:700;font-size:11px;color:var(--ok)}.pvx .svln.sujo .svst{color:var(--warn)}.pvx .svln button{background:var(--ok);border-color:var(--ok);font-size:11px;padding:4px 12px}.pvx .svln.sujo button{background:#C98A00;border-color:#C98A00}.pvx .hd .imp{flex-direction:row;align-items:center;flex-wrap:wrap;gap:4px 10px;justify-content:flex-end}.pvx #pv-add{align-items:center}.pvx #pv-add label{flex-direction:row;align-items:center;gap:4px;font-size:11px;margin:0}.pvx #pv-add input,.pvx #pv-add select{padding:3px 5px;font-size:12px}.pvx #pv-add output.sal{min-width:56px;margin:0;padding:2px 8px;font-size:13px;border-width:1.5px}.pvx #pv-add button{padding:5px 12px}.pvx div#pv-hint.hint{margin:2px 0 0;padding:2px 8px;font-size:11px;border-width:1px 1px 1px 3px}.pvx #pv-add{gap:4px 8px}.pvx #pv-add input[name=pedido]{width:68px!important}.pvx #pv-add input[name=cliente]{width:130px!important}.pvx #pv-add input[type=number]{width:66px}.pvx #pv-add input[type=date]{width:116px}.pvx .clip{margin-top:4px;border:1px solid #D9C46A;border-radius:4px;background:#fff}.pvx .clih{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 10px;padding:3px 8px;background:#FFF4C2;font-size:11px}.pvx .clit{max-height:190px;overflow:auto;border:0}.pvx .clit tr[data-pv-pick]{cursor:pointer}.pvx .clit tr[data-pv-pick]:hover td{background:#FFF8D6}.pvx .note{font-size:10px;color:var(--sub);background:var(--bg);border-radius:4px;padding:5px 8px}
.pvx .warn{font-size:12px;font-weight:600;color:var(--bad);background:var(--badbg);border-left:4px solid var(--bad);padding:6px 10px;border-radius:4px}
.pvx .dirty{font-size:12px;font-weight:600;color:var(--warn);background:var(--warnbg);border-left:4px solid #B28629;padding:6px 10px;border-radius:4px}
.pvx details{background:#fff;border:1px solid var(--line);border-radius:4px}.pvx details>summary{cursor:pointer;padding:7px 10px;font-weight:700;color:var(--navy);font-size:12px}.pvx details>summary span{font-weight:400;color:var(--sub);font-size:11px;margin-left:6px}.pvx details[open]>summary{border-bottom:1px solid var(--line)}
.pvx details .in{padding:8px 10px;display:flex;flex-direction:column;gap:8px}.pvx details .wrap{border:0}
.pvx form.row{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:end}.pvx label{font-size:10px;color:var(--sub);display:flex;flex-direction:column;gap:2px}
.pvx input,.pvx select,.pvx textarea{font:inherit;font-size:12px;padding:4px 6px;border:1px solid #B8C4D3;border-radius:3px;margin:0}.pvx input[type=number]{width:90px}.pvx td input{width:96px}
.pvx button{font:inherit;font-size:11px;font-weight:700;padding:5px 10px;border-radius:3px;border:1px solid var(--navy);background:var(--navy);color:#fff;cursor:pointer}.pvx button.lnk{background:#fff;color:var(--bad);border-color:#E3B4AF;padding:2px 7px}.pvx button.sec{background:#fff;color:var(--navy)}
.pvx .al{color:var(--bad);font-size:11px}.pvx .ok{color:var(--ok);font-size:11px}
.pvx .cfg{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}.pvx .cfg textarea{min-height:90px;width:100%}
.pvx .board{display:grid;grid-template-columns:repeat(5,minmax(175px,1fr));gap:7px;overflow-x:auto}
.pvx .col{background:#fff;border:1px solid var(--line);border-top:5px solid #7F93B5;border-radius:4px;padding:0 0 6px;display:flex;flex-direction:column;gap:4px;min-width:175px;box-shadow:0 1px 2px rgba(20,40,80,.06)}
.pvx .col>*:not(.ch):not(table){margin:0 7px}.pvx .col table{width:calc(100% - 8px);margin:2px 4px 0}
.pvx .col.hoje{border-top-color:#2F5597;box-shadow:0 0 0 2px #2F5597}.pvx .col.ok{border-top-color:var(--ok)}.pvx .col.bad{border-top-color:var(--bad)}.pvx .col.fut{border-top-color:var(--navy)}.pvx .col.feriado{opacity:.6}
.pvx .col .ch{display:flex;justify-content:space-between;align-items:center;gap:4px;background:#E8EDF6;padding:5px 7px;border-bottom:1px solid var(--line)}.pvx .col.ok .ch{background:var(--okbg)}.pvx .col.bad .ch{background:var(--badbg)}.pvx .col.hoje .ch{background:#DCE6F7}
.pvx .col .ch b{font-size:13px;color:var(--navy);text-transform:uppercase;letter-spacing:.3px}
.pvx .tag{font-size:9px;font-weight:700;background:#2F5597;color:#fff;padding:2px 6px;border-radius:3px;white-space:nowrap}.pvx .tag.off{background:#8A94A3}.pvx .tag.tok{background:var(--ok)}.pvx .tag.tbad{background:var(--bad)}
.pvx .blk{border-radius:4px;padding:5px 8px;display:flex;flex-direction:column;gap:1px}.pvx .blk span{font-size:9px;font-weight:700;letter-spacing:.4px}.pvx .blk b{font-size:22px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.1}.pvx .blk b small{font-size:11px;font-weight:600}
.pvx .blk.prev{background:linear-gradient(135deg,#1F3864,#2F5597);color:#fff}.pvx .blk.prev span{color:#C9D4E8}
.pvx .blk.real{background:var(--okbg);border-left:5px solid var(--ok);color:var(--ink)}.pvx .col.bad .blk.real{background:var(--badbg);border-left-color:var(--bad)}.pvx .blk.real span{color:var(--ok)}.pvx .col.bad .blk.real span{color:var(--bad)}.pvx .col.hoje .blk.real{background:#fff;border:1px solid var(--line);border-left:5px solid #2F5597}.pvx .col.hoje .blk.real span{color:#2F5597}
.pvx .blk em{font-style:normal;font-size:11px;font-weight:700;align-self:flex-start;padding:1px 6px;border-radius:3px}.pvx .blk em.pos{background:var(--ok);color:#fff}.pvx .blk em.neg{background:var(--bad);color:#fff}
.pvx .pbar{height:7px;background:#E6EAF0;border-radius:4px;overflow:hidden}.pvx .pbar i{display:block;height:100%;background:var(--bad)}.pvx .pbar.cheio i{background:var(--ok)}.pvx .col.hoje .pbar i{background:#2F5597}
.pvx .acc{font-size:10px;color:var(--sub)}.pvx .acc b{color:var(--ink)}
.pvx .occ{display:flex;gap:4px;flex-wrap:wrap;font-size:10px;color:var(--sub)}.pvx .oc{font-weight:700;font-size:10px;padding:1px 5px;border-radius:3px;color:#fff}.pvx .oc.p7{background:var(--p7)}.pvx .oc.p4{background:var(--p4)}.pvx .oc.pt{background:var(--pt)}.pvx .oc.over{background:var(--bad)}
.pvx .col table{font-size:11px;border-collapse:collapse}.pvx .col td{padding:3px 4px;border-bottom:1px solid #EEF1F5}.pvx .col tr:nth-child(even) td{background:#F6F8FB}.pvx .col td.n{font-weight:700;color:var(--navy)}.pvx .col td.vz{color:#8A94A3;text-align:center;font-weight:400}
.pvx .col .rl{font-size:9px;font-weight:700;color:#fff;background:var(--ok);padding:2px 6px;border-radius:3px;margin-top:5px;align-self:flex-start}.pvx .col table.r td{color:#185E2A}.pvx .col table.r td.n{color:var(--ok)}
.pvx .band{background:linear-gradient(90deg,#1F3864,#2F5597)}
.pvx .imp{display:flex;flex-direction:column;align-items:flex-end;gap:4px;font-size:11px;color:var(--sub)}.pvx .btnf{flex-direction:row;font-size:11px;font-weight:700;padding:5px 10px;border-radius:3px;background:var(--ok);color:#fff;cursor:pointer}
.pvx label.aprog{font-size:11px;font-weight:700;color:#5a6b80}.pvx output.sal{display:block;min-width:84px;margin-top:2px;padding:6px 10px;border-radius:6px;background:#fff;border:2px solid #b9c6d6;font-size:16px;font-weight:800;color:#19344f;text-align:right}.pvx output.sal.p7{border-color:var(--p7,#1f3f7a);background:#e9effa;color:#1f3f7a}.pvx output.sal.p4{border-color:var(--p4,#2f7d5a);background:#e6f4ec;color:#1f6a48}.pvx output.sal.zero{opacity:.55;background:#f1f3f6;border-color:#d6dfea;color:#5a6b80}.pvx .hint{margin-top:6px;font-size:13px;color:#19344f;background:#fff;border:1px solid #d6dfea;border-left:4px solid #2a5aa8;border-radius:6px;padding:6px 10px}.pvx .hint .hs{color:#5a6b80;font-size:12px}
.pvx .tabs{display:flex;gap:5px;overflow-x:auto;padding-bottom:4px}.pvx .tab{all:unset;cursor:pointer;flex:0 0 auto;min-width:128px;background:#fff;border:1px solid var(--line);border-top:4px solid #7F93B5;border-radius:4px;padding:5px 8px;display:flex;flex-direction:column;gap:1px;font-size:10px;color:var(--sub)}.pvx .tab b{font-size:12px;color:var(--navy);text-transform:uppercase}.pvx .tab small{font-size:10px}.pvx .tab.ESTOUROU{border-top-color:var(--bad)}.pvx .tab.CHEIO{border-top-color:#C98A00}.pvx .tab.FECHADO{border-top-color:var(--ok)}.pvx .tab.ABERTO{border-top-color:#2F5597}.pvx .tab.sel{background:var(--navy);border-color:var(--navy)}.pvx .tab.sel b,.pvx .tab.sel span,.pvx .tab.sel small{color:#fff}
.pvx .dayp{display:flex;flex-direction:column;gap:8px;background:#fff;border:1px solid var(--line);border-top:4px solid var(--navy);border-radius:4px;padding:8px}
.pvx .gauges{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px}.pvx .gauge{border:1px solid var(--line);border-left:5px solid var(--c);border-radius:4px;padding:6px 8px;display:flex;flex-direction:column;gap:4px;background:#FBFCFE}.pvx .gauge .gh{display:flex;justify-content:space-between;align-items:baseline}.pvx .gauge .gh b{color:var(--c);font-size:13px}.pvx .gauge .gh span{font-size:11px;color:var(--sub)}.pvx .gauge .bar{height:9px;background:#E6EAF0;border-radius:4px;overflow:hidden}.pvx .gauge .bar i{display:block;height:100%;background:var(--c)}.pvx .gauge .bar.over i{background:var(--bad)}.pvx .gauge .gf{display:flex;justify-content:space-between;align-items:center;font-size:11px}.pvx .gauge em{font-style:normal;font-weight:700;font-size:11px;padding:1px 6px;border-radius:3px}.pvx .gauge em.okk{background:var(--okbg);color:var(--ok)}.pvx .gauge em.warn{background:var(--warnbg);color:var(--warn)}.pvx .gauge em.over{background:var(--bad);color:#fff}.pvx .gauge b.neg{color:var(--bad)}.pvx .gauge .gx{font-size:10px;color:var(--sub)}.pvx .gauge.fat{--c:var(--ft)}.pvx .gauge .fv{font-size:22px;font-weight:700;color:var(--ft)}.pvx .gauge .fv small{font-size:11px}
.pvx table.prog{table-layout:auto}.pvx table.prog th{white-space:normal;font-size:9.5px;padding:4px 4px}.pvx table.prog td{white-space:nowrap;padding:3px 4px;font-size:11px}.pvx table.prog td:nth-child(12){white-space:normal;min-width:110px}.pvx table.prog td input{width:66px;padding:3px 4px;font-size:11px}.pvx table.prog td input[type=date]{width:112px}.pvx table.prog td select{font-size:11px;padding:2px}.pvx .turno{display:flex;flex-direction:column;gap:6px}.pvx .turno>.th{font-weight:700;font-size:12px;color:#fff;padding:4px 8px;border-radius:3px;background:#2F5597}.pvx .turno.noite>.th{background:#3B3F7A}@media(max-width:1000px){.pvx table.prog th:nth-child(1),.pvx table.prog td:nth-child(1),.pvx table.prog th:nth-child(9),.pvx table.prog td:nth-child(9){display:none}}.pvx input.yl{background:#FFF8D6;border-color:#D9C46A}.pvx tr.novo td{background:#FFFDF0}.pvx .ac{font-size:10px;font-weight:700;padding:1px 5px;border-radius:3px;background:#E8EDF6;color:var(--navy)}.pvx .ac.PINTADO{background:#FBF0E3;color:var(--pt)}.pvx .ac.MISTO{background:var(--warnbg);color:var(--warn)}
.pvx .sugs{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:8px}.pvx .sug{border:1px solid var(--line);border-top:4px solid var(--c);border-radius:4px}.pvx .sug .sh{font-weight:700;font-size:11px;color:var(--c);padding:5px 8px;background:#F6F8FB;display:flex;justify-content:space-between}.pvx .sug .sh span{color:var(--sub);font-weight:400}.pvx .sug td{padding:3px 6px;font-size:11px}.pvx button.plus{background:#fff;color:var(--ok);border-color:#9CD3AA;padding:1px 7px;font-size:10px}
.pvx table.dtab .ordw{display:flex;align-items:center;gap:2px;flex-wrap:nowrap}.pvx table.dtab .ordw input{width:46px;text-align:center;font-weight:700;padding:1px 2px}.pvx table.dtab button.mv{padding:0 3px;font-size:11px;line-height:16px}.pvx table.dtab button.mv:disabled{opacity:.3;cursor:default}.pvx .tab .fpd{display:block;margin-top:3px;background:var(--maq-pint,#fff);color:var(--maq-pint-txt,#1B2430);border:1px solid var(--maq-pint-borda,#9AA5B1);border-radius:3px;padding:2px 4px;font-size:11px;font-weight:700}.pvx .tab .fpd em{font-style:normal;font-size:9px;color:#5A6472;margin-right:2px}.pvx .tab .fpd small{display:block;font-size:9px;font-weight:400;color:#5A6472}.pvx .tab.sel .fpd small,.pvx .tab.sel .fpd em{color:#5A6472}.pvx details.dist{border-top:4px solid #6B7785}.pvx details.dist>summary{color:#3A4552}.pvx .dchk{display:block;margin:6px 0;font-size:12px;font-weight:600}.pvx .dav{margin:0;padding-left:18px;font-size:11px;line-height:1.5}.pvx .dnote{font-size:11px;color:#5A6472;margin-left:8px}.pvx tr.vz td{color:#9AA5B1}.pvx details.pint>summary{color:var(--pt)}.pvx details.pint{border-top:4px solid var(--pt)}
.pvx .ptools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:11px;color:var(--sub)}
.pvx table.pg{width:auto;min-width:100%}.pvx table.pg th,.pvx table.pg td{padding:3px 5px;white-space:nowrap}.pvx table.pg th.d{text-align:center;border-left:1px solid #E8ECF1;font-size:10px;line-height:1.15}.pvx table.pg th.d.par{color:#9AA3B0}
.pvx table.pg td.pc{border-left:1px solid #EEF1F5;padding:2px;text-align:center}.pvx table.pg td.pc input{width:60px;padding:3px 4px;font-size:11px;text-align:right;border:1px solid transparent;background:transparent;font-variant-numeric:tabular-nums}
.pvx table.pg td.pc input:hover,.pvx table.pg td.pc input:focus{border-color:#B8C4D3;background:#fff}.pvx table.pg td.pc input::placeholder{color:#9AA3B0;font-style:italic;font-size:10px}
.pvx table.pg td.sug{background:#F6ECE0}.pvx table.pg td.sug input{color:#5D3208;font-weight:600}
.pvx table.pg td.man{background:#FFF1B8;position:relative}.pvx table.pg td.man input{color:#6B5200;font-weight:700;border-color:#E0C34D;padding-left:13px}.pvx table.pg td.man::before{content:"🔒";position:absolute;left:2px;top:50%;transform:translateY(-50%);font-size:9px}
.pvx table.pg td.sug.tp,.pvx table.pg td.pc.tp:not(.man){background:#E3EBF8}.pvx table.pg td.sug.tp input{color:#1F3864;font-style:italic}
.pvx table.pg td.sug.tm{background:linear-gradient(135deg,#F6ECE0 50%,#E3EBF8 50%)}.pvx table.pg td.man.tp input,.pvx table.pg td.man.tm input{border-style:dashed;border-color:#2F5597}
.pvx table.pg td.prod .emb{font-size:10px;color:var(--pt);font-weight:600}.pvx table.pg .pgx{font-size:10px;color:#2F5597}.pvx table.pg td.ord{white-space:nowrap;padding:1px 4px}.pvx table.pg .ordw{display:flex;align-items:center;gap:2px;flex-wrap:nowrap}.pvx table.pg td.ord input{width:38px;min-width:38px;flex:0 0 38px;display:inline-block;text-align:center;padding:1px 2px;font-size:11px;height:20px;box-sizing:border-box}.pvx table.pg tbody td{padding-top:1px;padding-bottom:1px}.pvx table.pg td.pc input{padding:1px 4px}.pvx table.pg button.mv{padding:0 3px;font-size:10px;line-height:16px}.pvx table.pg button.mv:disabled{opacity:.3;cursor:default}.pvx table.pg button.rm{padding:0 5px;font-size:11px;line-height:16px}
.pvx .pleg{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:11px;color:var(--sub)}.pvx .pleg .lg{display:inline-block;width:14px;height:11px;border-radius:2px;vertical-align:-1px;margin-right:4px;border:1px solid #D5DBE3}.pvx .pleg .lg.lsug{background:#F6ECE0}.pvx .pleg .lg.ltp{background:#E3EBF8}.pvx .pleg .lg.ltm{background:linear-gradient(135deg,#F6ECE0 50%,#E3EBF8 50%)}.pvx .pleg .lg.lman{background:#FFF1B8;border-color:#E0C34D}
.pvx table.pg td.acima{background:var(--badbg)}.pvx table.pg td.acima input{color:var(--bad)}.pvx table.pg td.par{background:#F1F3F6}
.pvx table.pg .cor{display:inline-block;background:#F6EFE7;color:var(--pt);font-weight:700;font-size:10px;padding:1px 6px;border-radius:3px}
.pvx table.pg .ch2{font-size:10px;color:#2F5597;line-height:1.2}.pvx table.pg .ch2 small{color:var(--sub)}
.pvx table.pg tfoot td{background:var(--bg);font-size:11px;text-align:center;border-left:1px solid #E8ECF1}.pvx table.pg tfoot td.lb{text-align:right;font-weight:700;color:var(--sub);border-left:0}
.pvx table.pg tfoot .okp{color:var(--ok);font-weight:700}.pvx table.pg tfoot .mdp{color:var(--warn);font-weight:700}.pvx table.pg tfoot .bdp{color:var(--bad);font-weight:700}
.pvx .save{display:flex;flex-wrap:wrap;gap:8px;align-items:end;justify-content:flex-end}
/* TEMA "Carga vs Capacidade" (27/11/2026): azul-marinho, cartões brancos com borda azul fina, cor só para estado */
.pvx{--navy:#1B2F5B;--navy2:#2B4A86;--line:#C5D3EA;--bg:#F1F5FB;--soft:#E9F0FA;--ink:#17233A;--sub:#53627A}
.pvx .hd{background:var(--navy);color:#fff;border:0;border-radius:6px;padding:8px 12px;align-items:center}.pvx .hd h2{color:#fff;font-size:17px;letter-spacing:.3px}.pvx .hd p{color:#C9D6EE}.pvx .hd .imp,.pvx .hd .imp span{color:#C9D6EE}.pvx .svln .svst{color:#8FE3A4}.pvx .svln.sujo .svst{color:#FFD27A}.pvx .hd button.sec{background:transparent;color:#fff;border-color:#8FA8D3}
.pvx .kpi{border:1px solid var(--line);border-left:4px solid var(--c,var(--navy2));border-radius:6px;box-shadow:none}.pvx .kpi b{color:var(--navy)}
.pvx .band{background:var(--navy);border-radius:6px;padding:6px 10px;letter-spacing:.3px;text-transform:uppercase;font-size:11px}.pvx .band span{text-transform:none}
.pvx .wrap{border-color:var(--line);border-radius:6px}.pvx th{background:var(--soft);color:var(--sub);text-transform:uppercase;letter-spacing:.2px;border-bottom:1px solid var(--line)}.pvx tbody tr:hover td{background:#F6F9FE}
.pvx .turno>.th{background:var(--navy2);border-radius:6px;letter-spacing:.3px;text-transform:uppercase;font-size:11px}.pvx .turno.noite>.th{background:var(--navy)}
.pvx input.yl{background:#fff;border:1px solid #8FA8D3}.pvx input.yl:focus,.pvx input:focus,.pvx select:focus{outline:2px solid #9DB8E8;border-color:var(--navy2)}.pvx tr.novo td{background:var(--soft)}
.pvx #pv-add output.sal{border-color:#9DB8E8}.pvx div#pv-hint.hint{background:#fff;border-color:var(--line);border-left:3px solid var(--navy2);color:var(--sub)}
.pvx .clip{border-color:var(--line);border-radius:6px}.pvx .clih{background:var(--soft);color:var(--navy)}.pvx .clit tr[data-pv-pick]:hover td{background:var(--soft)}
.pvx details{border-color:var(--line);border-radius:6px;overflow:hidden}.pvx details>summary{background:var(--soft);padding:7px 12px;text-transform:uppercase;letter-spacing:.3px;font-size:11px}.pvx details>summary span{text-transform:none;letter-spacing:0}.pvx details[open]>summary{background:var(--navy);color:#fff;border-bottom:0}.pvx details[open]>summary span{color:#C9D6EE}.pvx details.pint,.pvx details.pint>summary{color:var(--navy)}.pvx details.pint{border-top:1px solid var(--line)}.pvx details.pint[open]>summary{color:#fff}
.pvx .tab{border:1px solid var(--line);border-top:3px solid var(--line);border-radius:6px}.pvx .tab.ESTOUROU{border-top-color:var(--bad)}.pvx .tab.CHEIO{border-top-color:#C98A00}.pvx .tab.FECHADO{border-top-color:var(--ok)}.pvx .tab.ABERTO{border-top-color:#9DB8E8}.pvx .tab.sel{background:var(--navy);border-color:var(--navy)}
.pvx .dayp{border:1px solid var(--line);border-radius:6px;background:var(--bg)}.pvx .gauge{border-color:var(--line);border-radius:6px;background:#fff}
.pvx .col{border-top-width:3px;border-radius:6px;box-shadow:none}.pvx .sug{border:1px solid var(--line);border-left:4px solid var(--c);border-radius:6px}.pvx .sug .sh{background:var(--soft)}
.pvx button.lnk{background:transparent;border-color:transparent;color:var(--sub)}.pvx button.lnk:hover{color:var(--bad);background:var(--badbg)}.pvx button.plus{color:var(--navy2);border-color:#9DB8E8}.pvx button.sec{border-color:#9DB8E8}
.pvx .warn{border-radius:6px;border-left-width:3px}.pvx .dirty{border-radius:6px;border-left-width:3px}.pvx .note{background:var(--bg);border:1px solid var(--line)}
/* turnos com cor própria: DIA = azul, NOITE = índigo (27/11/2026) */
.pvx .turno{--tc:#1D63C4;--tt:#E6F0FC;--tl:#BBD3F3}.pvx .turno.noite{--tc:#4A2FA0;--tt:#EEE9FB;--tl:#CBBFEF}
.pvx .turno>.th{background:var(--tc);font-size:12px;padding:6px 12px;border-radius:6px 6px 0 0}
.pvx .turno>.th::before{content:"\\2600";margin-right:8px}.pvx .turno.noite>.th::before{content:"\\263E"}.pvx .turno.noite>.th{background:var(--tc)}
.pvx .turno .wrap{border:2px solid var(--tc);border-top:0;border-radius:0 0 6px 6px;background:#fff}.pvx .turno th{background:var(--tt);color:var(--tc);border-bottom:1px solid var(--tl)}.pvx .turno td{border-bottom-color:var(--tl)}.pvx .turno tbody tr:hover td{background:var(--tt)}
.pvx .turno td select{background:var(--tt);color:var(--tc);border-color:var(--tc);font-weight:700}.pvx .turno input.yl{border-color:var(--tc)}.pvx .turno td:first-child{border-left:4px solid var(--tc);color:var(--tc);font-weight:700}
.pvx .gauge.gdia{--tc:#1D63C4}.pvx .gauge.gnoite{--tc:#4A2FA0}.pvx .gauge.gdia,.pvx .gauge.gnoite{border-left-color:var(--tc);background:#fff}.pvx .gauge.gdia .gh b,.pvx .gauge.gnoite .gh b{color:var(--tc)}.pvx .gauge.gdia .bar i,.pvx .gauge.gnoite .bar i{background:var(--tc)}.pvx .gauge.gdia .bar.over i,.pvx .gauge.gnoite .bar.over i{background:var(--bad)}
/* v3 contraste forte: Dia = laranja-sol, Noite = índigo; cabeçalhos sólidos, zebra tingida */
.pvx .turno{--tc:#E8710A;--td:#B85600;--tt:#FFF1E0;--tl:#F6C58F}.pvx .turno.noite{--tc:#3730A3;--td:#262072;--tt:#E9E8FB;--tl:#B9B5EE}
.pvx .turno>.th,.pvx .turno.noite>.th{background:var(--tc);font-size:14px;font-weight:800;padding:9px 14px;letter-spacing:.5px;color:#fff}.pvx .turno>.th::before{font-size:17px;margin-right:10px}
.pvx .turno .wrap{border:3px solid var(--tc);border-top:0}.pvx .turno th{background:var(--td);color:#fff;border-bottom:0;font-size:10px}
.pvx .turno tbody tr:nth-child(odd) td{background:var(--tt)}.pvx .turno tbody tr:nth-child(even) td{background:#fff}.pvx .turno tbody tr:hover td{background:var(--tl)}.pvx .turno td{border-bottom-color:var(--tl)}
.pvx .turno td:first-child{border-left:7px solid var(--tc);font-size:14px;font-weight:800;color:var(--td)}.pvx .turno td select{background:var(--tc);color:#fff;border-color:var(--td);font-weight:800}.pvx .turno input.yl{border:2px solid var(--tc);font-weight:700}
.pvx .gauge.gdia{--tc:#E8710A;--tt:#FFF1E0}.pvx .gauge.gnoite{--tc:#3730A3;--tt:#E9E8FB}.pvx .gauge.gdia,.pvx .gauge.gnoite{border:1px solid var(--tc);border-left:7px solid var(--tc);background:var(--tt)}.pvx .gauge.gdia .gh b,.pvx .gauge.gnoite .gh b{font-size:15px;font-weight:800}.pvx .gauge .bar{height:12px}.pvx .gauge .gf em{font-size:17px;font-weight:800;padding:1px 8px}.pvx .gauge .gf b{font-size:15px}.pvx .gauge .gh span{font-weight:700;color:var(--ink)}
.pvx .gauge:not(.gdia):not(.gnoite):not(.fat){border-left:7px solid var(--c)}
.pvx .kpi{background:var(--soft);border-left-width:7px}.pvx .kpi b{font-size:28px;font-weight:800}.pvx .kpi span{font-weight:700;color:var(--navy)}
.pvx details>summary,.pvx details.pint>summary{background:var(--navy2);color:#fff;font-size:12px;font-weight:800;padding:9px 14px}.pvx details>summary span{color:#D5E0F5}.pvx details[open]>summary{background:var(--navy);color:#fff}.pvx details.pint>summary{background:#8A4B08}.pvx details.pint[open]>summary{background:#6B3905}.pvx details.pint>summary span{color:#FBE3C6}.pvx details{border:2px solid var(--navy2)}.pvx details.pint{border:2px solid #8A4B08}
.pvx .sug .sh{background:var(--c);color:#fff;font-size:12px;padding:7px 10px}.pvx .sug .sh span{color:#fff;opacity:.9}.pvx .sug{border-left-width:1px}
.pvx .band{background:var(--navy);font-size:12px;font-weight:800;padding:8px 14px}.pvx .tab{border-top-width:5px}.pvx .tab b{font-size:13px}
.pvx tr.novo td{background:#DCE7F8;border-top:3px solid var(--navy2)}
/* v4 cores suaves (02/12/2026): tons claros, texto escuro; DIA = areia, NOITE = lilás, P7 = azul, P4 = verde, pintura = bege */
.pvx{--navy:#3F5878;--navy2:#6E8CB0;--line:#DCE4EE;--bg:#F8FAFC;--soft:#EFF4F9;--ink:#2A3646;--sub:#64748A;--p7:#4F759F;--p4:#4C8573;--pt:#93704A;--ft:#4A8578;--ok:#3B7F57;--okbg:#EAF5EE;--bad:#B25550;--badbg:#FBEFEE;--warn:#8F6B24;--warnbg:#FCF5E4}
.pvx .hd{background:#E6EEF7;color:var(--ink);border:1px solid #CFDCEB}.pvx .hd h2{color:#34506F}.pvx .hd p,.pvx .hd .imp,.pvx .hd .imp span{color:var(--sub)}.pvx .svln .svst,.pvx .hd .svln .svst{color:var(--ok)}.pvx .svln.sujo .svst,.pvx .hd .svln.sujo .svst{color:var(--warn)}.pvx .hd button.sec{color:var(--navy);border-color:#B4C6DB}.pvx .svln button{background:#4D8C68;border-color:#4D8C68}.pvx .svln.sujo button{background:#A87F2E;border-color:#A87F2E}.pvx .btnf{background:#fff;color:var(--ok);border:1px solid #B5D6C2}
.pvx .band{background:#E6EEF7;color:#34506F;border:1px solid #CFDCEB;font-weight:700}.pvx .band span{color:var(--sub)}
.pvx .kpi{background:#fff;border-left:4px solid var(--navy2)}.pvx .kpi b{font-size:24px;font-weight:700;color:#34506F}.pvx .kpi span{font-weight:600;color:var(--sub)}
.pvx details,.pvx details.pint{border:1px solid var(--line)}.pvx details>summary,.pvx details[open]>summary{background:#EFF4F9;color:#34506F;font-weight:700}.pvx details>summary span,.pvx details[open]>summary span{color:var(--sub)}.pvx details[open]>summary{border-bottom:1px solid var(--line)}.pvx details.pint>summary,.pvx details.pint[open]>summary{background:#F7F1E9;color:#7C5C39}.pvx details.pint>summary span{color:#8B7358}
.pvx .tab{border-top-width:4px}.pvx .tab.ESTOUROU{border-top-color:#D99994}.pvx .tab.CHEIO{border-top-color:#E0BF78}.pvx .tab.FECHADO{border-top-color:#92C3A6}.pvx .tab.ABERTO{border-top-color:#A9C2DD}.pvx .tab.extra{background:#F6F2FA}.pvx .tab.sel{background:#DCE8F5;border-color:#6E8CB0}.pvx .tab.sel b,.pvx .tab.sel span,.pvx .tab.sel small{color:#2F4A69}.pvx .tab i.ex{font-style:normal;font-size:9px;font-weight:700;color:#6B5590;background:#E9E1F3;border-radius:3px;padding:1px 5px;margin-left:5px}
.pvx .dayp{border-top:1px solid var(--line)}
.pvx .turno{--tc:#D9BC8C;--td:#79592A;--tt:#FDF9F1;--tl:#EFE2CB}.pvx .turno.noite{--tc:#B3AFD6;--td:#524D82;--tt:#F8F7FC;--tl:#DFDCEF}
.pvx .turno>.th{background:#F7EBD6;color:var(--td);font-size:13px;font-weight:700;padding:7px 12px;letter-spacing:.3px;border:1px solid var(--tc);border-bottom:0}.pvx .turno.noite>.th{background:#E9E7F5;color:var(--td)}
.pvx .turno .wrap{border:1px solid var(--tc)}.pvx .turno th{background:var(--tt);color:var(--td);border-bottom:1px solid var(--tl)}
.pvx .turno td:first-child{border-left:4px solid var(--tc);font-size:12px;font-weight:700;color:var(--td)}.pvx .turno td select{background:#fff;color:var(--td);border-color:var(--tc);font-weight:600}.pvx .turno input.yl{border:1px solid var(--tc);font-weight:600}
.pvx .gauge.gdia{--tc:#D3AC6C;--td:#79592A;--tt:#FDF9F1}.pvx .gauge.gnoite{--tc:#9C97CB;--td:#524D82;--tt:#F8F7FC}.pvx .gauge.gdia,.pvx .gauge.gnoite{border:1px solid var(--line);border-left:4px solid var(--tc)}.pvx .gauge.gdia .gh b,.pvx .gauge.gnoite .gh b{color:var(--td);font-size:13px;font-weight:700}.pvx .gauge:not(.gdia):not(.gnoite):not(.fat){border-left:4px solid var(--c)}.pvx .gauge .bar{height:9px}.pvx .gauge .bar i{opacity:.75}.pvx .gauge .gf em{font-size:14px;font-weight:700}.pvx .gauge em.over{background:var(--badbg);color:var(--bad)}.pvx .gauge .gf b{font-size:13px}.pvx .gauge .gh span{font-weight:600}
.pvx .sug .sh{background:#EEF3F8;color:var(--c)}.pvx .sug .sh span{color:var(--sub);opacity:1}
.pvx tr.novo td{background:#F1F6FB;border-top:1px solid #CFDCEB}
/* ===== PADRÃO VISUAL DAS MÁQUINAS (03/12/2026): P7 azul forte · P4 azul claro · pintura branco. Tokens em padrao-maquinas.css ===== */
.pvx{--p7:var(--maq-p7,#0B3D91);--p4:var(--maq-p4,#8EC5F2);--pt:var(--maq-pint-borda,#9AA5B1);--p7t:var(--maq-p7-txt,#fff);--p4t:var(--maq-p4-txt,#0B2E55);--p7l:var(--maq-p7-tint,#E1E9F7);--p4l:var(--maq-p4-tint,#EEF6FD)}
.pvx .oc.p7{background:var(--p7);color:var(--p7t)}.pvx .oc.p4{background:var(--p4);color:var(--p4t)}.pvx .oc.pt{background:#fff;color:var(--ink);border:1px solid var(--pt)}
.pvx .tab .mq{font-style:normal;font-weight:800;border-radius:3px;padding:0 4px;margin-right:3px}.pvx .tab .mq.p7{background:var(--p7);color:var(--p7t)}.pvx .tab .mq.p4{background:var(--p4);color:var(--p4t)}
/* medidores: card inteiro com a cor da máquina */
.pvx .gauge.g7,.pvx .gauge.g4,.pvx .gauge.gpt{border:2px solid var(--gc);border-left:2px solid var(--gc);border-radius:6px;padding:0;overflow:hidden;background:#fff;gap:0}
.pvx .gauge.g7{--gc:var(--p7);--gt:var(--p7t)}.pvx .gauge.g4{--gc:var(--p4);--gt:var(--p4t)}.pvx .gauge.gpt{--gc:var(--pt);--gt:var(--ink)}
.pvx .gauge.g7 .gh,.pvx .gauge.g4 .gh,.pvx .gauge.gpt .gh{background:var(--gc);padding:6px 10px}.pvx .gauge.gpt .gh{background:#fff;border-bottom:1px solid var(--pt)}
.pvx .gauge.g7 .gh b,.pvx .gauge.g4 .gh b,.pvx .gauge.gpt .gh b,.pvx .gauge.g7 .gh span,.pvx .gauge.g4 .gh span,.pvx .gauge.gpt .gh span{color:var(--gt)!important;font-size:13px;font-weight:800}
.pvx .gauge.g7 .bar,.pvx .gauge.g4 .bar,.pvx .gauge.gpt .bar{margin:8px 10px 2px;height:9px;background:#EEF1F5;border-radius:5px}.pvx .gauge.g7 .bar i{background:var(--p7)!important}.pvx .gauge.g4 .bar i{background:var(--p4)!important}.pvx .gauge.gpt .bar i{background:#6B7684!important}
.pvx .gauge.g7 .bar.over i,.pvx .gauge.g4 .bar.over i,.pvx .gauge.gpt .bar.over i{background:var(--bad)!important}
.pvx .gauge.g7 .gf,.pvx .gauge.g4 .gf,.pvx .gauge.gpt .gf,.pvx .gauge.gpt .gx{padding:2px 10px 7px}.pvx .gauge.gpt .gx{padding-top:0}
.pvx .gauge.g7 .gf em,.pvx .gauge.g4 .gf em,.pvx .gauge.gpt .gf em{border-left:0}
/* turnos: neutros (azul é só máquina) */
.pvx .turno,.pvx .turno.noite{--tc:#5B6573;--td:#2A3340;--tt:#F6F7F9;--tl:#E3E7EC}.pvx .turno.noite{--tc:#2A3340;--td:#1B2430}
.pvx .turno>.th,.pvx .turno.noite>.th{background:var(--tc);color:#fff;border:0;font-size:13px;font-weight:800}
.pvx .turno .wrap{border:1px solid var(--tc)}.pvx .turno th{background:#EEF1F5;color:var(--td)}
.pvx .turno tbody tr td{background:#fff}.pvx .turno tbody tr:hover td{background:#F6F7F9}
.pvx .turno td:first-child{border-left:6px solid #C3CAD3;color:var(--td)}
.pvx .turno td select{background:#fff;color:var(--td);border-color:#9AA5B1}.pvx .turno input.yl{border:1px solid #9AA5B1}
/* colunas e linhas por máquina */
.pvx table.prog th.c7{background:var(--p7)!important;color:var(--p7t)!important}.pvx table.prog th.c4{background:var(--p4)!important;color:var(--p4t)!important}
.pvx .turno tr.r7 td:first-child{border-left-color:var(--p7);color:var(--p7)}.pvx .turno tr.r4 td:first-child{border-left-color:var(--p4);color:#2B6CA8}.pvx .turno tr.rx td:first-child{border-left:6px solid;border-image:linear-gradient(var(--p7) 50%,var(--p4) 50%) 1}
.pvx .turno td.c7{background:var(--p7l)!important}.pvx .turno td.c4{background:var(--p4l)!important}
.pvx .turno td input.on7{background:var(--p7);color:var(--p7t);border:1px solid var(--p7);font-weight:800}.pvx .turno td input.on4{background:var(--p4);color:var(--p4t);border:1px solid #5FA6E0;font-weight:800}
.pvx .sug.s7{--c:var(--p7)}.pvx .sug.s4{--c:var(--p4)}.pvx .sug{border:1px solid var(--c);border-left:1px solid var(--c)}.pvx .sug.s7 .sh{background:var(--p7);color:var(--p7t)}.pvx .sug.s4 .sh{background:var(--p4);color:var(--p4t)}.pvx .sug.s7 .sh span,.pvx .sug.s4 .sh span{color:inherit;opacity:.9}
/* pintura: branco */
.pvx details.pint{border:1px solid var(--pt);background:#fff}.pvx details.pint>summary,.pvx details.pint[open]>summary{background:#fff;color:var(--ink);border-bottom:1px solid var(--pt)}.pvx details.pint>summary span{color:var(--sub)}
.pvx details.pint .in{background:#fff}.pvx table.pg .cor{background:#fff;color:var(--ink);border:1px solid var(--pt)}.pvx table.pg td.prod .emb{color:var(--sub)}
.pvx table.pg td.sug{background:#ECEFF3}.pvx table.pg td.sug input{color:var(--ink)}.pvx table.pg td.sug.tp,.pvx table.pg td.pc.tp:not(.man){background:#fff;box-shadow:inset 0 0 0 1px #B8C0CA}.pvx table.pg td.sug.tp input{color:var(--sub)}.pvx table.pg td.sug.tm{background:linear-gradient(135deg,#ECEFF3 50%,#fff 50%)}
.pvx details.pint.fixo>summary{pointer-events:none;list-style:none;cursor:default}.pvx details.pint.fixo>summary::-webkit-details-marker{display:none}.pvx details.pint.fixo>summary::before,.pvx details.pint.fixo>summary::marker{content:none;display:none}
/* quadro CONSULTAR E PROGRAMAR PEDIDO (topo do dia, 03/12/2026): verde-petróleo, fora das cores de máquina */
.pvx .lanc{border:2px solid #0F766E;border-radius:8px;background:#fff;overflow:hidden;margin-bottom:10px;box-shadow:0 2px 8px #0f766e22}.pvx .lanc .lh{background:#0F766E;color:#fff;font-weight:800;font-size:14px;letter-spacing:.3px;padding:8px 14px;display:flex;gap:12px;align-items:baseline}.pvx .lanc .lh span{font-weight:500;font-size:12px;opacity:.9}
.pvx .lanc .lb{padding:10px 14px;background:#F0FAF8}.pvx .lanc form.row{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}.pvx .lanc label{display:flex;flex-direction:column;gap:3px;font-size:11px;font-weight:700;color:#134E4A}
.pvx .lanc input,.pvx .lanc select{font-size:14px;padding:6px 8px;border:1px solid #8FBFB8;border-radius:6px;background:#fff}.pvx .lanc input:focus,.pvx .lanc select:focus{outline:2px solid #0F766E;border-color:#0F766E}
.pvx .lanc button{background:#0F766E;color:#fff;font-weight:800;font-size:14px;padding:8px 20px;border-radius:6px;border:0}.pvx .lanc button:hover{background:#115E59}
.pvx .lanc output.sal{font-size:17px;min-width:90px}.pvx .lanc output.sal.s7{border:2px solid var(--p7);color:var(--p7)}.pvx .lanc output.sal.s4{border:2px solid var(--p4);color:#2B6CA8}
.pvx .lanc div#pv-hint.hint{margin-top:8px;background:#fff;border:1px solid #CDE6E2;border-left:4px solid #0F766E;color:#134E4A}
/* limpeza 03/12/2026: cards em destaque, origem discreta, título do dia em destaque */
.pvx .kpis.kpm{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.pvx .kpm .kpi{background:#fff;border:1px solid var(--line);border-left:8px solid var(--kc);border-radius:10px;padding:12px 16px;box-shadow:0 2px 10px #1b243014}
.pvx .kpm .kpi span{font-size:12px;font-weight:800;color:var(--kc);letter-spacing:.4px}.pvx .kpm .kpi b{font-size:34px;font-weight:800;color:var(--ink);margin:2px 0}.pvx .kpm .kpi small{display:block;font-size:11px;color:var(--sub)}
.pvx .kpm .kf{--kc:#1E7B34}.pvx .kpm .ka{--kc:#B7791F}.pvx .kpm .kp{--kc:#4A5565}
@media(max-width:700px){.pvx .kpis.kpm{grid-template-columns:1fr}}
.pvx details#pv-orig{border:0;background:transparent}.pvx details#pv-orig>summary,.pvx details#pv-orig[open]>summary{background:transparent;color:var(--sub);font-size:11px;font-weight:600;padding:2px 4px;border:0;text-transform:none;letter-spacing:0}.pvx details#pv-orig>summary span{color:#8A94A3}
.pvx .band.bigband{background:#1B2430;color:#fff;font-size:18px;font-weight:800;letter-spacing:.6px;padding:12px 18px;border-radius:8px;margin-top:6px}.pvx .band.bigband span{color:#C9D1DB;font-size:12px;font-weight:500;letter-spacing:0}
.pvx .split{display:grid;grid-template-columns:360px minmax(0,1fr);gap:12px;align-items:start;margin-top:10px}.pvx .split .scol{position:sticky;top:8px}.pvx .split .tcol{display:flex;flex-direction:column;gap:10px;min-width:0}.pvx .split .tcol .turno{margin:0}
.pvx .split .lanc{margin:0}.pvx .split .lanc .lh{flex-direction:column;gap:2px}.pvx .split .lanc form.row{display:grid;grid-template-columns:1fr 1fr;gap:8px 10px}.pvx .split .lanc form.row>label:nth-of-type(1),.pvx .split .lanc form.row>label:nth-of-type(2),.pvx .split .lanc form.row>button{grid-column:1/-1}
.pvx .split .lanc input,.pvx .split .lanc select,.pvx .split .lanc output.sal,.pvx .split #pv-add input[name=pedido],.pvx .split #pv-add input[name=cliente],.pvx .split #pv-add input[type=number],.pvx .split #pv-add input[type=date]{width:100%!important;font-size:14px;padding:6px 8px;box-sizing:border-box;min-width:0}.pvx .split .lanc label.aprog{color:#134E4A}.pvx .split .lanc form.row>label{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:3px!important;margin:0!important}
.pvx .split .clit th:nth-child(2),.pvx .split .clit td:nth-child(2),.pvx .split .clit th:nth-child(7),.pvx .split .clit td:nth-child(7){display:none}.pvx .split .clit{max-height:320px;overflow:auto}.pvx .split .clih{font-size:11px}
.pvx .split table.prog td{padding:3px 3px}.pvx .split table.prog td input{width:58px}.pvx .split table.prog td input[type=date]{width:118px}.pvx .split table.prog td:nth-child(12){min-width:90px;white-space:normal}
@media(max-width:1250px){.pvx .split{grid-template-columns:1fr}.pvx .split .scol{position:static}}
.pvx .turno table.prog{table-layout:fixed;width:100%}.pvx .turno table.prog th,.pvx .turno table.prog td{overflow:hidden;text-overflow:ellipsis}.pvx .turno table.prog td:nth-child(12){white-space:normal}.pvx .turno table.prog td input{width:100%!important;box-sizing:border-box}.pvx .turno table.prog td select{width:100%;box-sizing:border-box}
.pvx .pleg .lg.lsug{background:#ECEFF3}.pvx .pleg .lg.ltp{background:#fff;border-color:#B8C0CA}.pvx .pleg .lg.ltm{background:linear-gradient(135deg,#ECEFF3 50%,#fff 50%)}.pvx table.pg .pgx{color:var(--sub)}
/* 04/12/2026 (Edvaldo): abas de dias mais largas e limpas, sem aumentar a altura */
.pvx .tabs{gap:8px;padding-bottom:6px;scroll-snap-type:x proximity}
.pvx .tab.tabx{min-width:236px;max-width:236px;padding:7px 10px 6px;display:grid;grid-template-columns:86px 1fr;grid-template-rows:auto auto;gap:4px 10px;align-items:center;scroll-snap-align:start;color:#4A5565}
.pvx .tab.tabx .tt{display:flex;flex-direction:column;gap:2px;min-width:0}.pvx .tab.tabx .tt b{font-size:14px;font-weight:800;letter-spacing:.2px;color:#1B2430;white-space:nowrap}
.pvx .tab.tabx .tt small{font-size:11px;color:#4A5565}.pvx .tab.tabx .tt i.ex{align-self:flex-start;margin:0}
.pvx .tab.tabx .tm{display:flex;flex-direction:column;gap:4px}.pvx .tab.tabx .tr{display:grid;grid-template-columns:24px 1fr 32px;align-items:center;gap:5px}
.pvx .tab.tabx .tr .mq{font-size:9px;text-align:center;padding:1px 0;margin:0}.pvx .tab.tabx .tr b{font-size:11px;font-weight:800;text-align:right;color:#1B2430}
.pvx .tab.tabx .tb{display:block;height:6px;background:#E6EAF0;border-radius:3px;overflow:hidden}.pvx .tab.tabx .tb em{display:block;height:100%;background:#7F8C9C}
.pvx .tab.tabx .tb em.md{background:#C98A00}.pvx .tab.tabx .tb em.bd{background:#B42318}.pvx .tab.tabx .tb em.ok{background:#1E7B34}.pvx .tab.tabx .tz{font-size:10px;color:#8A94A3;grid-column:2/4}
.pvx .tab.tabx .tf{grid-column:1/-1;display:flex;justify-content:space-between;gap:8px;border-top:1px solid #E3E7EC;padding-top:4px;font-size:10.5px;color:#4A5565;white-space:nowrap}
.pvx .tab.tabx .tf b{color:#1B2430;font-size:11.5px;text-transform:none}.pvx .tab.tabx .tf small{font-size:10px;color:#6B7684}.pvx .tab.tabx .tf .tk{color:#6B7684}
.pvx .tab.tabx.sel{background:#fff;border-color:#2A3340;box-shadow:0 0 0 2px #2A3340}.pvx .tab.tabx.sel b{color:#1B2430}.pvx .tab.tabx.sel span,.pvx .tab.tabx.sel small{color:#4A5565}
.pvx .tab.tabx.passado{background:#F6F7F9}.pvx .tab.tabx.passado .pend{color:#9A5B00;font-weight:700}.pvx .tab.tabx.passado .okc{color:#1E7B34;font-weight:700}
/* 04/12/2026 (Edvaldo): CONSULTAR E PROGRAMAR PEDIDO em meia coluna, campos um abaixo do outro */
.pvx .split{grid-template-columns:200px minmax(0,1fr)}
.pvx .split .lanc .lh{font-size:12px;padding:6px 9px;gap:1px}.pvx .split .lanc .lh span{font-size:10.5px}
.pvx .split .lanc .lb{padding:7px 8px}
.pvx .split .lanc form.row{grid-template-columns:1fr 1fr;gap:5px 6px}
.pvx .split .lanc form.row>label{font-size:10px;gap:2px}
.pvx .split .lanc form.row>label:has(input[name=faturarEm]){grid-column:1/-1}
.pvx .split .lanc input,.pvx .split .lanc select,.pvx .split .lanc output.sal,.pvx .split #pv-add input[name=pedido],.pvx .split #pv-add input[name=cliente],.pvx .split #pv-add input[type=number],.pvx .split #pv-add input[type=date]{font-size:12px;padding:4px 6px;border-radius:4px}
.pvx .split .lanc output.sal{font-size:13px;min-width:0;padding:3px 6px}
.pvx .split .lanc button{font-size:12px;padding:6px 10px}
.pvx .split .lanc div#pv-hint.hint{font-size:10px;line-height:1.3;margin-top:6px;padding:4px 6px}
.pvx .split .clih{font-size:10px}.pvx .split .clit table{font-size:10.5px}.pvx .split .clit th,.pvx .split .clit td{padding:2px 4px}
/* 09/12/2026 (Edvaldo, AÇO FORTE): a coluna 4 é A PROG. P7 e não pode sumir da lista do cliente */
@media(max-width:1250px){.pvx .split{grid-template-columns:1fr}}`;
 document.head.append(css);
 const anoOk=v=>/^20[2-9]\d-\d{2}-\d{2}$/.test(String(v||''));
 let draft=null,draftBase=null,draftOf=null,dirty=false,savedAt=null,novaPubAviso=false,recuperadoEm=null,selDia=null,exeAbertos=new Set(),exeDestino=null,abertoOrig=false,abertoPint=false,abertoSug=false,abertoDist=false,distAnt=true,abertoS1=true;
 const LS_KEY='pcp.pvdraft.v1';
 const guardar=()=>{try{localStorage.setItem(LS_KEY,JSON.stringify({draft,base:draftBase||null,dirty:true,at:Date.now()}))}catch(e){}};
 const limparGuardado=()=>{try{localStorage.removeItem(LS_KEY)}catch(e){}};
 const lerGuardado=()=>{try{const x=JSON.parse(localStorage.getItem(LS_KEY)||'null');return x&&x.draft&&x.dirty?x:null}catch(e){return null}};
 const hhmm=t=>new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});

 /* Importa a planilha "PRÉVIA DE FATURAMENTO" (abas PROGRAMAÇÃO, FILAS, BASE_CALC) para o rascunho:
    programação com datas, regras e o previsto que a própria planilha calculou (para os dias já passados). */
 let xlsxLib=null;
 function carregarXlsx(){if(window.XLSX)return Promise.resolve(window.XLSX);xlsxLib??=new Promise((ok,ko)=>{const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';sc.onload=()=>ok(window.XLSX);sc.onerror=()=>{xlsxLib=null;ko(Error('não foi possível carregar o leitor de Excel'))};document.head.append(sc)});return xlsxLib}
 function porPedido(itens){const m=new Map();for(const i of itens){const key=(i.pedido||'')+'|'+i.cliente;const o=m.get(key)||{pedido:String(i.pedido||''),cliente:i.cliente,kg:0,origem:i.origem};o.kg+=Number(i.kg||0);m.set(key,o)}return [...m.values()].filter(i=>i.kg>=0.5).map(i=>({...i,kg:Math.round(i.kg*10)/10})).sort((a,b)=>b.kg-a.kg)}
 async function importarPlanilha(file,pub){
  const X=await carregarXlsx(),wb=X.read(await file.arrayBuffer(),{cellDates:true});
  const sh=n=>{const w=wb.Sheets[n];if(!w)throw Error('aba '+n+' não encontrada');return w};
  const pr=sh('PROGRAMAÇÃO'),fi=sh('FILAS'),bc=sh('BASE_CALC');
  const v=(w,a)=>w[a]?.v,ds=x=>x instanceof Date?new Date(Date.UTC(x.getFullYear(),x.getMonth(),x.getDate(),12)).toISOString().slice(0,10):typeof x==='number'&&x>40000&&x<60000?new Date(Date.UTC(1899,11,30+Math.floor(x),12)).toISOString().slice(0,10):null;
  const ini=ds(v(pr,'C10'));if(!ini)throw Error('INÍCIO PRODUÇÃO (C10) vazio');
  const util=i=>{const t=new Date(ini+'T12:00:00Z');let n=1;while(n<i){t.setUTCDate(t.getUTCDate()+1);if(t.getUTCDay()%6)n++}return t.toISOString().slice(0,10)};
  const programacao=[];
  for(let r=18;r<=160;r++){const b=v(pr,'B'+r),y=Number(v(pr,'Y'+r));if(typeof b!=='number'||!(y>0))continue;const p7=Number(v(pr,'G'+r))||0,p4=Number(v(pr,'H'+r))||0;if(p7+p4<=0)continue;
   const m=ds(v(pr,'N'+r));programacao.push({dia:util(y),pedido:String(b),p7,p4,...(m?{faturarEm:m}:{})})}
  const col=(c,a,b)=>{const o=[];for(let r=a;r<=b;r++){const x=v(pr,c+r);if(x!==undefined&&x!==null&&String(x).trim())o.push(String(x).trim())}return o};
  const fora={};for(let r=8;r<=15;r++){const a=v(pr,'AD'+r),c=v(pr,'AE'+r);if(a&&c)fora[String(a)]=String(c)}
  const carteira=[];for(let r=6;r<=1005;r++){const a=v(bc,'A'+r);if(a===undefined||a===''||a===null)continue;carteira.push({pedido:String(a),cliente:v(bc,'C'+r),entrega:ds(v(bc,'F'+r)),kg:Number(v(bc,'G'+r))||0,prensa:v(bc,'H'+r)||'',natural:v(bc,'I'+r)==='NATURAL'})}
  const filas=[];for(let r=6;r<=55;r++){const b=v(fi,'B'+r);if(!b)continue;filas.push({fila:b,cliente:v(fi,'C'+r),pedido:String(v(fi,'D'+r)??''),kg:Number(v(fi,'E'+r))||0,prioridade:v(fi,'F'+r),faturarEm:ds(v(fi,'Q'+r))})}
  const ult=ds(v(pr,'C11'));
  const r=P.calcular({parametros:{inicio:ini,ultimoDiaFaturamento:ult,diasMin:6,dNatural:Number(v(pr,'C12'))||1,capP7:Number(v(pr,'E6'))||0,capP4:Number(v(pr,'E7'))||0,capPintura:Number(v(pr,'E8'))||9000},
   carteira,feriados:[],filas,programacao:programacao.map(x=>({...x})),agrupados:col('Y',8,15),foraCarteira:fora,prioridadePintura:col('AG',8,15)});
  const previsto={};for(const d of r.dias){const m=new Map();d.faturamentoItens.forEach(i=>{const k=curto(i.cliente);m.set(k,(m.get(k)||0)+i.kg)});if(m.size)previsto[d.data]=[...m].map(([cliente,kg])=>({cliente,kg:Math.round(kg)})).sort((a,b)=>b.kg-a.kg)}
  const pedidosDia={};for(const d of r.dias){const a=porPedido(d.faturamentoItens);if(a.length)pedidosDia[d.data]=a}
  // data manual e prioridade das FILAS da planilha passam para as filas da Visão Geral (mesmo cliente)
  const mapa={'FILA DE EMBALAGEM':'EMBALAGEM','FILA DE PINTURA':'PINTURA','EMBALADO EM ESTOQUE':'EMBALADO','FATURAMENTO PREVISTO':'FATURAMENTO HOJE'};
  const nm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
  const quadros=(pub?.quadros||[]).filter(q=>mapa[q.quadro]&&Number(q.kg)>0);
  const faturarEmFila={},prioridadeFila={},semPar=[],hojeImp=dayNow();
  for(const f of filas){const a=nm(f.cliente);if(!a)continue;
   const qs=quadros.filter(q=>mapa[q.quadro]===f.fila&&(nm(q.cliente)===a||nm(q.cliente).startsWith(a+' ')||a.startsWith(nm(q.cliente)+' ')));
   if(!qs.length){if(f.faturarEm&&f.faturarEm>=hojeImp){semPar.push(f.fila+' '+f.cliente);faturarEmFila[f.fila+'|'+f.cliente]=f.faturarEm}continue}
   for(const q of qs){if(f.faturarEm&&f.faturarEm>=hojeImp)faturarEmFila[f.fila+'|'+q.cliente]=f.faturarEm;if(f.fila==='PINTURA'&&Number(f.prioridade)>0){const k=q.cliente;prioridadeFila[k]=Math.min(prioridadeFila[k]||99,Number(f.prioridade))}}}
  return {manual:{programacao,agrupados:col('Y',8,15),prioridadePintura:col('AG',8,15),foraCarteira:fora,faturarEmFila,prioridadeFila,...(ult?{ultimoDiaFaturamento:ult}:{})},previsto,pedidosDia,semPar,total:r.resumo.previstoKg};
 }
 function render(host,ctx,u,modo){
  const montar=modo==='montar';
  const {esc,num,save}=u,d=ctx.data,owner=ctx.owner;
  if(!P){host.insertAdjacentHTML('beforeend','<p class="cv-error">Motor da prévia não carregou. Recarregue a página.</p>');return}
  const pub=ctx.meta?.publicacao||'';
  if(montar&&!owner){host.insertAdjacentHTML('beforeend','<h2>MONTAR PROGRAMAÇÃO</h2><p class="cv-note">Somente o acesso pessoal de Edvaldo monta a programação. A consulta fica em FATURAMENTO › PRÉVIA DE FATURAMENTO.</p>');return}
  if(montar&&owner&&!draft){const g=lerGuardado();if(g){draft=g.draft;draftBase=g.base||false;dirty=true;draftOf=pub;recuperadoEm=g.at}}
  if(!draft||(draftOf!==pub&&!dirty)){draft=structuredClone(d._gestao?.previa||{});draftBase=null;draftOf=pub;dirty=false}
  else if(draftOf!==pub){draftOf=pub;novaPubAviso=true}
  const D=montar?draft:structuredClone(d._gestao?.previa||{});
  D.programacao??=[];D.retirados??=[];D.pinturaManual??={};D.pinturaRemovidas??=[];D.pinturaOrdem??=[];D.agrupados??=P.AGRUPADOS_PADRAO.slice();D.prioridadePintura??=[];D.foraCarteira??={};D.prioridadeFila??={};D.faturarEmFila??={};
  // 09/12/2026: retrato da publicação no momento em que esta tela começou a editar; o salvar manda só o que mudou desde ele
  if(montar&&draftBase===null)draftBase=structuredClone(D);
  const planoLista=()=>(D.planoDez?.lista||(window.distribuirDezembro?.PLANO||[])).map(x=>x.slice());
  const planoTirados=()=>(D.planoDez?.removidos||[]).map(String);
  const hoje=dayNow(),ini=D.inicio&&D.inicio>hoje?D.inicio:hoje;
  const manual={...D,inicio:ini,programacao:D.programacao.filter(x=>x.dia>=ini),programacaoAnterior:D.programacao.filter(x=>x.dia<ini)};
  const passadas=D.programacao.length-manual.programacao.length;
  let input,r,gruposOrig=[],dist=null;
  try{input=P.daPublicacao(d,manual);r=P.calcular(input)}catch(e){host.insertAdjacentHTML('beforeend','<p class="cv-error">Não foi possível calcular a prévia: '+esc(e.message)+'</p>');return}
  // FILA DA PINTURA (27/11/2026): distribui a pintura dia a dia (com os ajustes manuais) e recalcula a prévia com o fim real da pintura
  let pf=null;
  if(window.pinturaFila){try{pf=window.pinturaFila.montar(d,input,r,manual);input.pintura={fim:pf.fim,porDia:pf.porDia};
   // linha removida da fila da pintura: o material já produzido dela sai da prévia (não pinta nem fatura)
   const tf=pf.tirar||{fila:{},embalagem:{}};input.filas=input.filas.map(f=>{const t=f.fila==='PINTURA'?tf.fila[f.cliente]:f.fila==='EMBALAGEM'&&f.pintado?tf.embalagem[f.cliente]:0;return t?{...f,kg:f.kg-t}:f}).filter(f=>f.kg>=1);
   r=P.calcular(input)}catch(e){pf={erro:e.message}}}
  const ci=input.carteiraInfo||{};const semAcab=input.carteira.length&&ci.fonte==='carteira_atual'&&!(d.resumo_diario?.carteira_atual?.itens||[]).some(x=>x.pintura!==undefined||x.cor||x.beneficiamento);
  const cap=r.parametros.cap,ult=r.ultimoDiaFaturamento,res=r.resumo;
  const t=kg=>(Math.round((kg||0)/100)/10).toLocaleString('pt-BR',{minimumFractionDigits:1})+' t',kg=x=>num(Math.round(x||0));
  const meter=(o,c)=>{const p=Math.round(100*o),w=Math.min(100,p);return '<div class="m" style="--c:'+c+'"><div class="bar'+(p>100?' over':'')+'"><i style="width:'+w+'%"></i></div><em'+(p>100?' class="over"':'')+'>'+p+'%</em></div>'};
  const sitTxt={ESTOUROU:'ESTOUROU','QUASE CHEIO':'QUASE CHEIO','DIA FECHADO':'FECHADO',ABERTO:'ABERTO'};
  const ultimoUtil=Math.max(15,...r.dias.map((x,i)=>x.faturamento>0||x.p7||x.p4||x.pintura?i+1:0));
  const dias=r.dias.slice(0,ultimoUtil);
  let h='<div class="pvx">';
  if(montar&&novaPubAviso){h+='<div class="warn">Chegou uma publicação nova (atualização do robô). Suas alterações ainda não salvas foram mantidas; clique em SALVAR ALTERAÇÕES.</div>';novaPubAviso=false}
  if(montar&&recuperadoEm){h+='<div class="warn">Alterações não salvas de '+hhmm(recuperadoEm)+' recuperadas deste navegador. Clique em SALVAR ALTERAÇÕES para gravar.</div>';recuperadoEm=null}
  h+=montar?'<div class="hd"><div><h2>MONTAR PROGRAMAÇÃO</h2><p>Filas atuais da Visão Geral + programação P7/P4 · capacidade P7 '+t(cap.P7)+'/dia · P4 '+t(cap.P4)+'/dia (bruta × 85%) · pintura '+t(cap.Pintura)+'/dia</p></div><div class="imp"><div class="svln'+(dirty?' sujo':'')+'"><span class="svst">'+(dirty?'● NÃO SALVAS':(savedAt?'✔ salvo às '+hhmm(savedAt):'sem alterações'))+'</span>'+(owner?'<button type="button" id="pv-save-top">SALVAR ALTERAÇÕES</button>':'')+'</div><span>Período até <b>'+esc(br(ult))+'</b></span></div></div>':'<div class="hd"><div><h2>PRÉVIA DE FATURAMENTO</h2><p>Filas atuais da Visão Geral + programação P7/P4 · capacidade P7 '+t(cap.P7)+'/dia · P4 '+t(cap.P4)+'/dia (bruta × 85%) · pintura '+t(cap.Pintura)+'/dia</p></div><div class="imp"><span>Período até <b>'+esc(br(ult))+'</b></span></div></div>';
  if(!montar&&!D.programacao.length&&!Object.keys(D.previsto||{}).length)h+='<div class="dirty">Ainda não há programação gravada no site. A programação ainda não foi montada. Ela é lançada em FATURAMENTO › MONTAR PROGRAMAÇÃO.</div>';
  if(ci.fonte==='carteira_atual')h+='<div class="warn">A publicação não traz a carteira a produzir atualizada. A lista de pedidos usa a carteira antiga ('+esc(d.resumo_diario?.carteira_atual?.atualizado_em||'sem data')+') e pode mostrar pedidos já programados ou faturados.</div>';
  else if(ci.em&&montar)h+='<div class="cv-note">Carteira a produzir de '+esc(String(ci.texto||ci.em).replace('T',' ').slice(0,16))+' · '+esc(ci.rotulo||'')+' · '+ci.itens+' itens. Pedidos programados em dias posteriores já estão descontados.</div>';
  if(semAcab)h+='<div class="warn">A carteira publicada não informa natural/pintado: tudo está sendo tratado como natural.</div>';
  if(montar&&dirty)h+='<div class="dirty">Alterações ainda não publicadas. '+(owner?'Use SALVAR E PUBLICAR no fim da página.':'Somente o acesso do Edvaldo grava.')+'</div>';
  // quadro semanal (formato da planilha): previsto por cliente; dias passados = previsto gravado × realizado (NF Aureon)
  const fmt=x=>num(Math.round(x||0));
  const porCliente=itens=>{const m=new Map();for(const i of itens){const k=curto(i.cliente);m.set(k,(m.get(k)||0)+Number(i.kg||0))}return [...m].map(([cliente,kg])=>({cliente,kg})).sort((a,b)=>b.kg-a.kg)};
  const calc=new Map(r.dias.map(x=>[x.data,x]));
  const prevGravado=D.previsto||{};
  const ign=new Set((d.materiais?.excluir_nf||[]).map(String));
  const realDe=dt=>porCliente((d.materiais?.linhas||[]).filter(n=>String(n.data||'').slice(0,10)===dt&&!ign.has(String(n.nota))&&Number(n.kg)>0));
  const off=new Set(input.feriados||[]);
  const seg=s=>{const t=new Date(s+'T12:00:00Z');t.setUTCDate(t.getUTCDate()-((t.getUTCDay()+6)%7));return t.toISOString().slice(0,10)};
  const soma=(s,n)=>{const t=new Date(s+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
  // dias que vieram da planilha importada ficam com o previsto da planilha (referência) até o fim do período dela
  const daPlanilha=new Set(D.previstoPlanilha||[]);
  // 03/12/2026: hoje só fica congelado se o previsto gravado tem algo; gravado vazio volta a mostrar o cálculo (FATURAMENTO PREVISTO da conciliação + programação)
  // conciliação de hoje publicada: hoje sempre mostra o previsto do dia dela (nunca o gravado antes)
  const concHoje=!!input.hojeConciliacao;
  const congelado=dt=>dt<hoje||(dt===hoje&&!concHoje&&Array.isArray(prevGravado[dt])&&prevGravado[dt].length>0)||(daPlanilha.has(dt)&&Array.isArray(prevGravado[dt])&&!(dt===hoje&&concHoje));
  const prevDe=dt=>congelado(dt)?porCliente(prevGravado[dt]||[]):porCliente(calc.get(dt)?.faturamentoItens||[]);
  const semana=(ini,titulo)=>{
   const ds=[0,1,2,3,4].map(i=>soma(ini,i));
   let accP=0,accR=0;
   const cols=ds.map(dt=>{
    const p=prevDe(dt),tp=p.reduce((s,x)=>s+x.kg,0),passou=dt<=hoje,rr=passou?realDe(dt):[],tr=rr.reduce((s,x)=>s+x.kg,0),c=calc.get(dt);
    accP+=tp;accR+=tr;
    const st=dt<hoje?(tr>=tp-1?'ok':'bad'):dt===hoje?'hoje':'fut';
    let o='<div class="col '+st+(off.has(dt)?' feriado':'')+'"><div class="ch"><b>'+esc(wd(dt))+'</b>'+(dt===hoje?'<span class="tag">HOJE</span>':'')+(daPlanilha.has(dt)&&dt>=hoje&&prevGravado[dt]?'<span class="tag" title="Previsto da planilha importada">PLANILHA</span>':'')+(off.has(dt)?'<span class="tag off">SEM EXPEDIENTE</span>':'')+(dt<hoje&&(tp||tr)?'<span class="tag '+(tr>=tp-1?'tok':'tbad')+'">'+(tr>=tp-1?'✓ BATEU':'✕ FALTOU')+'</span>':'')+'</div>';
    o+='<div class="blk prev"><span>PREVISTO</span><b>'+fmt(tp)+' <small>kg</small></b></div>';
    if(passou)o+='<div class="blk real"><span>REALIZADO'+(dt===hoje?' ATÉ AGORA':'')+'</span><b>'+fmt(tr)+' <small>kg</small></b>'+(dt<hoje&&(tp||tr)?'<em class="'+(tr>=tp?'pos':'neg')+'">'+(tr>=tp?'+':'')+fmt(tr-tp)+' kg'+(tp?' · '+Math.round(100*tr/tp)+'%':'')+'</em>':'')+'</div>';
    if(passou&&tp>0)o+='<div class="pbar'+(tr>=tp?' cheio':'')+'"><i style="width:'+Math.min(100,Math.round(100*tr/tp))+'%"></i></div>';
    o+='<div class="acc">Acumulado <b>'+fmt(accP)+'</b>'+(passou?' · real <b>'+fmt(accR)+'</b>':'')+'</div>';
    if(c&&dt>=hoje)o+='<div class="occ">'+[['P7','p7',c.ocupacao.P7],['P4','p4',c.ocupacao.P4],['PINT','pt',c.ocupacao.Pintura]].map(([n,k,v])=>'<span class="oc '+k+(v>1?' over':'')+'">'+n+' '+Math.round(100*v)+'%</span>').join('')+'</div>';
    if(dt<hoje&&!prevGravado[dt])o+='<div class="occ">previsto não gravado neste dia</div>';
    o+='<table><tbody>'+p.map(x=>'<tr><td>'+esc(x.cliente)+'</td><td class="n">'+fmt(x.kg)+'</td></tr>').join('')+(p.length?'':'<tr><td colspan="2" class="vz">—</td></tr>')+'</tbody></table>';
    if(passou&&rr.length)o+='<div class="rl">Realizado (NF)</div><table class="r"><tbody>'+rr.map(x=>'<tr><td>'+esc(x.cliente)+'</td><td class="n">'+fmt(x.kg)+'</td></tr>').join('')+'</tbody></table>';
    return o+'</div>'});
   return '<div class="band">'+titulo+'<span>previsto '+fmt(accP)+' kg'+(accR?' · realizado '+fmt(accR)+' kg':'')+'</span></div><div class="board">'+cols.join('')+'</div>';
  };
  const s1=seg(hoje),s2=soma(s1,7),s3=soma(s1,14);
  if(!montar)h+='<details id="pv-s1"'+(abertoS1?' open':'')+'><summary>SEMANA '+br(s1)+' A '+br(soma(s1,4))+'<span>semana atual · clique para recolher</span></summary><div class="in">'+semana(s1,'SEMANA '+br(s1)+' A '+br(soma(s1,4)))+'</div></details>';
  if(!montar)h+='<details><summary>SEMANA '+br(s2)+' A '+br(soma(s2,4))+'<span>abrir segunda semana</span></summary><div class="in">'+semana(s2,'SEMANA '+br(s2)+' A '+br(soma(s2,4)))+'</div></details>';
  if(!montar)h+='<details><summary>SEMANA '+br(s3)+' A '+br(soma(s3,4))+'<span>abrir terceira semana</span></summary><div class="in">'+semana(s3,'SEMANA '+br(s3)+' A '+br(soma(s3,4)))+'</div></details>';
  h+=montar?'<div class="kpis kpm">'+[['FATURAMENTO PREVISTO','de hoje até '+br(ult),fmt(res.previstoKg)+' kg','kf'],['AGUARDANDO FECHAR 100%','produzido/programado de pedido ainda incompleto',fmt(res.aguardando100Kg)+' kg','ka'],['PEDIDOS · CLIENTES','na programação até '+br(ult),res.pedidos+' · '+res.clientes,'kp']].map(([l,sub,v,c])=>'<div class="kpi '+c+'"><span>'+esc(l)+'</span><b>'+esc(v)+'</b><small>'+esc(sub)+'</small></div>').join('')+'</div>'
  :'<div class="kpis">'+[['Faturamento previsto até '+br(ult),fmt(res.previstoKg)+' kg'],['Aguardando fechar 100%',fmt(res.aguardando100Kg)+' kg'],['Fatura depois de '+br(ult),fmt(res.depoisDoPeriodoKg)+' kg'],['Pedidos · clientes (programação)',res.pedidos+' · '+res.clientes]].map(([l,v])=>'<div class="kpi"><span>'+esc(l)+'</span><b>'+esc(v)+'</b></div>').join('')+'</div>';
  {const itens=[];for(const x of r.dias)if(!ult||x.data<=ult)for(const it of x.faturamentoItens)itens.push({data:x.data,...it});
   const tot=new Map();itens.forEach(it=>tot.set(it.origem,(tot.get(it.origem)||0)+it.kg));
   const exp={'PROGRAMAÇÃO':'ainda vai ser produzido: linhas lançadas na programação','FATURAMENTO HOJE':'já pronto, quadro faturamento previsto','EMBALADO':'já embalado em estoque','EMBALAGEM':'já extrudado, falta embalar','PINTURA':'na fila de pintura'};
   const total=itens.reduce((s,x)=>s+x.kg,0),ret=new Map();for(const x of r.dias)if(!ult||x.data<=ult)for(const it of x.excluidos||[])ret.set(it.cliente,(ret.get(it.cliente)||0)+it.kg);
   for(const c of D.retirados)if(!ret.has(c)&&![...ret.keys()].some(k=>k.toUpperCase().includes(c.toUpperCase())))ret.set(c,0);
   const gm=new Map();for(const it of itens){const k=it.data+'|'+it.cliente,o=gm.get(k)||{data:it.data,cliente:it.cliente,kg:0,o:new Set(),p:new Set(),r:new Set(),itens:[]};o.itens.push(it);o.kg+=it.kg;o.o.add(it.origem);if(it.pedido)o.p.add(it.pedido);if(it.regra)o.r.add(it.regra);gm.set(k,o)}
   const grupos=[...gm.values()].map(o=>({data:o.data,cliente:o.cliente,kg:o.kg,origem:[...o.o].join(' + '),pedido:[...o.p].join(', '),regra:[...o.r].join(' · '),itens:o.itens,editada:o.itens.some(x=>x.regra==='DATA MANUAL')})).sort((a,b)=>a.data.localeCompare(b.data)||b.kg-a.kg);
   gruposOrig=grupos;
   h+='<details id="pv-orig"'+(abertoOrig?' open':'')+'><summary>DE ONDE VEM O PREVISTO<span>'+fmt(total)+' kg até '+esc(br(ult))+' · '+itens.length+' itens · '+grupos.length+' linhas por cliente/dia · abra para conferir</span></summary><div class="in"><div class="chips">'+[...tot].sort((a,b)=>b[1]-a[1]).map(([o,v])=>'<span><b>'+esc(o)+'</b> '+fmt(v)+' kg <em>('+esc(exp[o]||'fila')+')</em></span>').join('')+'</div>'+(D.retirados.length?'<div class="warn">RETIRADOS DO PREVISTO (não contam nos números acima): '+D.retirados.map(c=>{const kgR=[...ret].filter(([k])=>k.toUpperCase().includes(c.toUpperCase())).reduce((s,[,v])=>s+v,0);return '<b>'+esc(c)+'</b> '+fmt(kgR)+' kg'+(montar?' <button type="button" class="lnk" data-pv-volta="'+esc(c)+'">voltar</button>':'')}).join(' · ')+'</div>':'')+'<div class="wrap"><table><thead><tr><th>Fatura em</th><th>Origem</th><th>Pedido</th><th>Cliente</th><th class="n">kg</th><th>Regra</th>'+(montar?'<th>Mudar data de faturamento</th><th></th>':'')+'</tr></thead><tbody>'+grupos.map((it,gi)=>'<tr><td>'+esc(wd(it.data))+'</td><td>'+esc(it.origem)+'</td><td>'+esc(it.pedido||'—')+'</td><td>'+esc(curto(it.cliente))+'</td><td class="n">'+fmt(it.kg)+'</td><td>'+esc(it.regra||'—')+(it.editada?' <span class="ac MISTO">editada</span>':'')+'</td>'+(montar?'<td><input class="yl" type="date" data-pv-g="'+gi+'" value="'+esc(it.data)+'" title="Muda a data em que este cliente fatura (vale como data manual)">'+(it.editada?' <button type="button" class="lnk" data-pv-gundo="'+gi+'">desfazer</button>':'')+'</td><td><button type="button" class="lnk" data-pv-ret="'+esc(it.cliente)+'" title="Tira este cliente do previsto">tirar do previsto</button></td>':'')+'</tr>').join('')+'</tbody></table></div></div></details>'}
  // ===== FILA DA PINTURA — DIA A DIA (cliente + cor × dias úteis) =====
  // fila da pintura vai para BAIXO do painel das prensas (regra de layout 03/12/2026): monta à parte e encaixa depois
  const hAntesPint=h;h='';
  if(montar&&pf){
   if(pf.erro)h+='<div class="warn">Fila da pintura não calculada: '+esc(pf.erro)+'</div>';
   else{
    const N=pf.dias.length,capP=pf.capRef||cap.Pintura;
    const ultAloc=pf.rows.reduce((m,x)=>Math.max(m,x.ultimo||0),0);
    const nd=Math.min(N,Math.max(10,ultAloc+2,15));
    const ds=pf.dias.slice(0,nd);
    const lin=pf.rows.reduce((s,x)=>s+x.lotes.filter(l=>l.origem==='FILA').reduce((a,l)=>a+l.kg,0),0);
    const chg=pf.rows.reduce((s,x)=>s+x.lotes.filter(l=>l.origem!=='FILA').reduce((a,l)=>a+l.kg,0),0);
    const parados=ds.map((dt,i)=>({dt,i})).filter(o=>pf.capDia[o.i]>0&&pf.sobra[o.i]>0.05*capP);
    const nMan=Object.values(D.pinturaManual).reduce((s,o)=>s+Object.keys(o||{}).length,0);
    const fatRow=x=>{let best=null,aguarda=false;
     for(const l of x.lotes){let fe=null,reg='';
      if(l.origem==='PROGRAMAÇÃO'){const ln=r.linhas.find(k=>k.ordem===l.ref);fe=ln?.faturaEm;reg=ln?.regra}
      else{const f=r.filas.find(k=>k.cliente===x.cliente&&(l.origem==='FILA'?k.fila==='PINTURA':k.fila==='EMBALAGEM'&&k.pintado));fe=f?.faturaEm;reg=f?.regra}
      if(!fe&&reg==='AGUARDA 100%')aguarda=true;if(fe&&(!best||fe>best))best=fe}
     return best?wd(best)+(aguarda?' *':''):aguarda?'aguarda 100%':'—'};
    h+='<details class="pint fixo" id="pv-pint" open><summary>FILA DA PINTURA — DIA A DIA<span>'+fmt(lin)+' kg liberado na fila · '+fmt(chg)+' kg chegando (embalagem + extrusão) · capacidade '+fmt(capP)+' kg/dia'+(parados.length?' · <b style="color:var(--bad)">pintura com sobra em '+parados.length+' dia(s)</b>':'')+(nMan?' · '+nMan+' ajuste(s) manual(is)':'')+'</span></summary><div class="in">';
    for(const a of pf.aviso||[])h+='<div class="cv-note">'+esc(a)+'</div>';
    h+='<div class="ptools">'+(nMan?'<button type="button" class="sec" id="pv-pint-reset">VOLTAR TUDO PARA SUGESTÃO</button>':'')+(pf.ordemManual?'<button type="button" class="sec" id="pv-pint-oreset">VOLTAR ORDEM AUTOMÁTICA</button>':'')+'<span>A ordem das linhas é a sequência da pintura: use ▲▼ ou digite a posição para trazer para frente ou mandar para trás. Digite o kg na célula para travar o dia (🔒). Apagar a célula devolve para a sugestão. A sugestão recalcula a cada mudança na programação da extrusão, sempre em volta das células travadas.</span></div>';
    h+='<div class="wrap"><table class="pg"><thead><tr><th>Ordem</th><th>Cliente</th><th>Cor</th><th>Entrega</th><th class="n">Já produzido</th><th>Programado extrusão</th><th class="n">Total</th>'+ds.map((dt,i)=>'<th class="d'+(pf.capDia[i]?'':' par')+'">'+esc(wd(dt)).replace(' ','<br>')+(pf.capDia[i]?'':'<br>parada')+'</th>').join('')+'<th class="n">Depois</th><th>Fatura</th></tr></thead><tbody>';
    const nR=pf.rows.length;
    for(const [ri,x] of pf.rows.entries()){
     const fila=x.lotes.filter(l=>l.origem==='FILA').reduce((s,l)=>s+l.kg,0);
     const agrupa=orig=>{const m=new Map();x.lotes.filter(l=>l.origem===orig).forEach(l=>{const k=Math.min(l.libera,N);m.set(k,(m.get(k)||0)+l.kg)});return [...m].sort((a,b)=>a[0]-b[0])};
     const embTxt=agrupa('EMBALAGEM').map(([k,v])=>' <span class="emb" title="Já extrudado, aguardando apontamento de embalagem">📦 +'+fmt(v)+' <small>'+esc(br(pf.dias[k-1]||''))+'</small></span>').join('');
     const prgTxt=agrupa('PROGRAMAÇÃO').map(([k,v])=>'⚙ +'+fmt(v)+' <small>'+esc(br(pf.dias[k-1]||''))+'</small>').join(' · ');
     const cells=ds.map((dt,i)=>{const v=x.aloc[i],pg=x.aprog[i]||0,tipo=v>0.5?(pg>=v-0.5?' tp':pg>0.5?' tm':''):'';
      const cls=(x.acima[i]?'pc man acima':x.man[i]?'pc man':v>0.5?'pc sug':pf.capDia[i]?'pc':'pc par')+tipo;
      const chega=x.lotes.some(l=>l.origem!=='FILA'&&l.libera===i+1);
      const tit=x.acima[i]?'Mais do que o liberado até este dia':v>0.5?'já produzido '+fmt(v-pg)+' kg · programado na extrusão '+fmt(pg)+' kg':'';
      return '<td class="'+cls+'"'+(tit?' title="'+esc(tit)+'"':'')+'><input type="number" min="0" step="1" data-pv-pint="'+esc(x.key+'|'+dt)+'" value="'+(x.man[i]||v>0.5?Math.round(v):'')+'"'+(chega&&!(v>0.5)?' placeholder="chega"':'')+'></td>'}).join('');
     const depois=x.total-x.aloc.slice(0,nd).reduce((s,v)=>s+v,0);
     h+='<tr><td class="ord"><div class="ordw"><input type="number" min="1" max="'+nR+'" step="1" data-pv-ppos="'+ri+'" value="'+(ri+1)+'" title="Posição na fila da pintura (digite para mover)"><button type="button" class="lnk mv" data-pv-pmov="'+ri+'|-1"'+(ri?'':' disabled')+' title="Pintar antes">▲</button><button type="button" class="lnk mv" data-pv-pmov="'+ri+'|1"'+(ri<nR-1?'':' disabled')+' title="Pintar depois">▼</button><button type="button" class="lnk rm" data-pv-prem="'+esc(x.key)+'" title="Remover esta linha da fila da pintura">✕</button></div></td><td><b>'+esc(curto(x.cliente))+'</b></td><td><span class="cor">'+esc(x.cor)+'</span></td><td>'+esc(br(x.entrega))+(x.entrega&&x.entrega<hoje?' <span class="al">atras.</span>':'')+(x.prio<99?' <span class="ac PINTADO" title="Prioridade na pintura">P'+(x.prio||'!')+'</span>':'')+'</td><td class="n prod">'+(fila>=0.5?fmt(fila):'')+embTxt+'</td><td class="ch2">'+prgTxt+'</td><td class="n"><b>'+fmt(x.total)+'</b></td>'+cells+'<td class="n">'+(depois>=0.5?'<b class="al">'+fmt(depois)+'</b>':'')+'</td><td><b>'+esc(fatRow(x))+'</b></td></tr>';
    }
    if(!pf.rows.length)h+='<tr><td colspan="'+(9+nd)+'" class="vz">Nada na fila de pintura nem pintado na programação.</td></tr>';
    const pc=i=>{const c=pf.capDia[i];if(!c)return '';const p=pf.usado[i]/c;return p>=0.98?'okp':p>=0.6?'mdp':'bdp'};
    h+='</tbody><tfoot><tr><td class="lb" colspan="7">Liberado entrando no dia</td>'+ds.map((dt,i)=>{const pg=pf.entradaProg?.[i]||0,pr=pf.entrada[i]-pg;return '<td>'+(pr>=0.5?fmt(pr):'')+(pg>=0.5?(pr>=0.5?'<br>':'')+'<span class="pgx">⚙ '+fmt(pg)+'</span>':'')+'</td>'}).join('')+'<td></td><td></td></tr>';
    h+='<tr><td class="lb" colspan="7">Pintando no dia / '+fmt(capP)+'</td>'+ds.map((dt,i)=>'<td class="'+pc(i)+'">'+fmt(pf.usado[i])+(pf.capDia[i]?'<br><small>'+Math.round(100*pf.usado[i]/pf.capDia[i])+'%</small>':'')+'</td>').join('')+'<td></td><td></td></tr>';
    h+='<tr><td class="lb" colspan="7">Sobra (pintura parada)</td>'+ds.map((dt,i)=>'<td class="'+(pf.capDia[i]&&pf.sobra[i]>0.05*capP?'bdp':'')+'">'+(pf.capDia[i]?(pf.sobra[i]>=1?fmt(pf.sobra[i]):'—'):'')+'</td>').join('')+'<td></td><td></td></tr></tfoot></table></div>';
    h+='<div class="pleg"><span><b class="lg lsug"></b>já produzido (fila de pintura / embalagem)</span><span><b class="lg ltp"></b>programado na extrusão (ainda vai ser produzido)</span><span><b class="lg ltm"></b>parte produzido, parte programado</span><span><b class="lg lman"></b>🔒 ajuste manual</span><span>▲▼ / nº muda a sequência da pintura</span><span>✕ remove a linha</span>'+(pf.ordemManual?'<span><b>ordem manual</b> (linhas novas entram no fim)</span>':'')+'</div>';
    if(pf.removidas?.length)h+='<div class="cv-note">LINHAS REMOVIDAS (o material já produzido delas não entra na pintura nem no faturamento): '+pf.removidas.map(x=>'<b>'+esc(curto(x.cliente))+' '+esc(x.cor)+'</b> '+fmt(x.kg)+' kg <button type="button" class="lnk" data-pv-pvolta="'+esc(x.key)+'">voltar</button>').join(' · ')+'</div>';
    if(parados.length){const sug=[...r.sugestoes.P7.map(x=>({...x,pr:'P7'})),...r.sugestoes.P4.map(x=>({...x,pr:'P4'}))].filter(x=>x.acabamento!=='NATURAL').sort((a,b)=>(a.entrega||'9').localeCompare(b.entrega||'9')).slice(0,5);
     h+='<div class="warn">Pintura com capacidade sobrando em '+parados.slice(0,6).map(o=>esc(wd(o.dt))+' ('+fmt(pf.sobra[o.i])+' kg)').join(', ')+(parados.length>6?' e mais '+(parados.length-6)+' dia(s)':'')+'. Para ocupar, programe perfil pintado na extrusão do dia útil anterior'+(sug.length?': '+sug.map(x=>esc(x.pedido)+' '+esc(curto(x.cliente))+' '+x.pr+' '+fmt(x.falta)+' kg').join(' · '):'')+'.</div>'}
    h+='<div class="note">Cada linha é cliente + cor. Já produzido = fila de pintura (passou pelo apontamento de embalagem) + 📦 perfil pintado na fila de embalagem (libera no dia útil seguinte). Programado extrusão = ⚙ parte pintada da programação P7/P4 do dia D (libera em D+1). Remover (✕) tira o já produzido da linha; o que está programado continua até sair da programação. Por dia, primeiro entram as células travadas 🔒; o resto da capacidade vai na ordem das linhas (a ordem que você definir com ▲▼; sem ordem manual, prioridade › entrega mais antiga), só com o que já está liberado. Fatura = data da prévia de faturamento, que usa o dia em que a pintura termina nesta grade (* = parte aguarda o pedido fechar 100%). Pintura parada no recesso (até 16/12; volta 04/01).</div>';
    h+='</div></details>';
   }
  }
  const hPint=h;h=hAntesPint;
  // ===== MONTAR PROGRAMAÇÃO (substitui a aba PROGRAMAÇÃO da planilha) =====
  if(montar){
  const carteira=new Map();input.carteira.forEach(c=>{const p=String(c.pedido);if(!carteira.has(p))carteira.set(p,c.cliente)});
  const diasProg=r.dias.slice(0,Math.max(15,ultimoUtil)).filter(x=>x.data>=hoje);
  // 04/12/2026: dias que já passaram (executado × programado) entram nas abas antes de hoje
  const PM=window.producaoMontar;if(PM)PM.css();
  const nv=x=>{const n=Number(x);return Number.isFinite(n)?n:0};
  const diasPass=PM?PM.diasPassados(d,D,hoje,3):[];
  if(!diasProg.some(x=>x.data===selDia)&&!diasPass.includes(selDia))selDia=diasProg[0]?.data;
  const selPassado=diasPass.includes(selDia);
  const dSel=selPassado?null:(r.dias.find(x=>x.data===selDia)||diasProg[0]);
  // linhas de um dia com o turno final (sem turno: Dia até encher a capacidade do turno, depois Noite — igual à tela)
  const comTurno=(ls,capD)=>{const capT={P7:capD.P7/2,P4:capD.P4/2},u={Dia:{p7:0,p4:0},Noite:{p7:0,p4:0}};
   ls.forEach(l=>{if(l.turno==='Dia'||l.turno==='Noite'){u[l.turno].p7+=nv(l.p7);u[l.turno].p4+=nv(l.p4)}});
   return ls.map(l=>{if(l.turno==='Dia'||l.turno==='Noite')return {...l,tf:l.turno};const x=u.Dia,t=x.p7+nv(l.p7)<=capT.P7+1&&x.p4+nv(l.p4)<=capT.P4+1?'Dia':'Noite';u[t].p7+=nv(l.p7);u[t].p4+=nv(l.p4);return {...l,tf:t,auto:true}})};
  const linhasPassado=dia=>comTurno(D.programacao.map((l,i)=>({...l,ordem:'a'+i,idx:i})).filter(l=>l.dia===dia),cap);
  const cartKey=new Map();(d.programacao_origem?.itens||[]).forEach(i=>{const k=String(i.pedido)+'|'+i.prensa;cartKey.set(k,(cartKey.get(k)||0)+nv(i.kg))});
  const adiKey=new Map();D.programacao.filter(l=>l.dia>=hoje).forEach(l=>['P7','P4'].forEach(pr=>{const v=nv(l[pr.toLowerCase()]);if(v>0){const k=String(l.pedido)+'|'+pr;adiKey.set(k,(adiKey.get(k)||0)+v)}}));
  const exePct=(dia)=>{const ls=linhasPassado(dia),ex=PM.executar(dia,ls,d,D),o={};['P7','P4'].forEach(pr=>{const k=pr.toLowerCase();const prog=ls.reduce((s,l)=>s+nv(l[k]),0),fe=ls.reduce((s,l)=>s+Math.min(nv(l[k]),ex.exec.get(l.ordem+'|'+pr)||0),0);o[pr]={prog,exec:fe,fora:ex.extras.filter(x=>x.prensa===pr).reduce((s,x)=>s+x.kg,0)}});return o};
  const comAlerta=r.linhas.filter(l=>l.alertas.length).length;
  // DISTRIBUIÇÃO AUTOMÁTICA DE DEZEMBRO (03/12/2026): prioridades do comercial distribuídas dia a dia na capacidade da Carga vs Capacidade
  // lista de prioridades editável (03/12/2026): começa com a da reunião; trocas ficam na programação (D.planoDez) e só gravam com SALVAR
  if(window.distribuirDezembro){try{
   const capData=d.resumo_diario?.capacidade?.cap_data;
   const filaPint=input.filas.filter(f=>f.fila==='PINTURA'||(f.fila==='EMBALAGEM'&&f.pintado)).reduce((s,f)=>s+f.kg,0);
   dist=window.distribuirDezembro.distribuir({capData,hoje,antecipar:distAnt,carteira:input.carteira,filaPintura:filaPint,existentes:D.programacao,plano:planoLista(),substituir:planoTirados()});dist.filaPint=filaPint;
  }catch(e){dist={erro:e.message}}}
  const hAntesDist=h;h='';
  if(dist){
   const T=dist.totais||{},pc=(a,b)=>b?Math.round(100*a/b)+'%':'—';
   h+='<details id="pv-dist" class="dist"'+(abertoDist?' open':'')+'><summary>DISTRIBUIR PRIORIDADES DE DEZEMBRO (AUTOMÁTICO)<span>'+(dist.erro?esc(dist.erro):planoLista().length+' pedidos na lista de prioridades'+(D.planoDez?' (editada)':' (reunião com o comercial)')+' · P7 '+t(T.P7)+' de '+t(T.capP7)+' · P4 '+t(T.P4)+' de '+t(T.capP4)+' · pintura '+t(T.Pintura)+' de '+t(T.capPintura)+' · janeiro '+t(dist.janeiro.reduce((s,x)=>s+x.kg,0)))+'</span></summary><div class="in">';
   if(!dist.erro){
    h+='<div class="note">Capacidade por dia igual à CARGA VS CAPACIDADE publicada (03 a 16/12: 2 turnos de 12 h, segunda a sábado, domingo parado; P7 727, P4 337 e pintura 405 kg/h). Ordem: semana combinada e depois a ordem da lista. Turno Dia primeiro, depois Noite; o que não cabe passa para o dia seguinte. Fila de pintura atual ('+fmt(dist.filaPint)+' kg) pinta primeiro; o pintado que não pinta até 16/12 vai para janeiro e sai da prensa. As barras do dia mostram cerca de 90% porque a Montar programação mede pela capacidade cheia (sem os 90%).</div>';
    h+='<label class="dchk"><input type="checkbox" id="pv-dist-ant"'+(distAnt?' checked':'')+'> antecipar pedido quando sobrar capacidade antes da semana combinada (sem passar ninguém na frente)</label>';
    h+='<div class="wrap"><table><thead><tr><th>Dia</th><th class="n">P7 kg</th><th class="n">P7 %</th><th class="n">P4 kg</th><th class="n">P4 %</th><th class="n">Pintura kg</th><th class="n">Pintura %</th></tr></thead><tbody>'+dist.porDia.map(x=>'<tr'+(x.capP7+x.capP4+x.capPintura?'':' class="vz"')+'><td>'+esc(wd(x.dia))+(x.capP7+x.capP4+x.capPintura?'':' <small>parado</small>')+'</td><td class="n">'+fmt(x.P7)+'</td><td class="n">'+pc(x.P7,x.capP7)+'</td><td class="n">'+fmt(x.P4)+'</td><td class="n">'+pc(x.P4,x.capP4)+'</td><td class="n">'+fmt(x.Pintura)+'</td><td class="n">'+pc(x.Pintura,x.capPintura)+'</td></tr>').join('')+'</tbody></table></div>';
    const semSel=(v,attr)=>'<select '+attr+'>'+Object.entries(window.distribuirDezembro.SEMANAS).map(([k,n])=>'<option value="'+k+'"'+(k===v?' selected':'')+'>'+n+'</option>').join('')+'</select>';
    h+='<div class="dnote" style="margin:6px 0 4px">TROCAR PEDIDO: digite o novo pedido em <b>trocar por</b> e tecle Enter. Ele entra na mesma posição, com o saldo atual da carteira, e o pedido tirado volta para os pendentes. Para mudar a ordem: digite a posição no número (Enter), ou use ⤒ subir tudo · ▲ subir uma · ▼ descer uma · ⤓ descer tudo e o campo semana para mudar a semana. Depois clique em LANÇAR NOS DIAS DA PROGRAMAÇÃO e SALVAR ALTERAÇÕES. Linhas de pedidos que não estão nesta lista não são mexidas.</div>';
    h+='<div class="wrap"><table class="dtab"><thead><tr><th>Ordem</th><th>Pedido</th><th>Cliente</th><th>Semana combinada</th><th class="n">P7 kg</th><th class="n">P4 kg</th><th>Produz de</th><th>até</th><th class="n">Janeiro kg</th><th>Trocar por</th><th></th></tr></thead><tbody>'+dist.resumo.map((x,i)=>'<tr'+(x.semSaldo?' class="vz"':'')+'><td class="ord"><div class="ordw"><input type="number" min="1" max="'+dist.resumo.length+'" step="1" data-pd-pos="'+i+'" value="'+(i+1)+'" title="Posição na lista (digite e tecle Enter para mover)"><button type="button" class="lnk mv" data-pd-ir="'+i+'|0"'+(i?'':' disabled')+' title="Subir tudo (1º da lista)">⤒</button><button type="button" class="lnk mv" data-pd-mov="'+i+'|-1"'+(i?'':' disabled')+' title="Subir uma">▲</button><button type="button" class="lnk mv" data-pd-mov="'+i+'|1"'+(i<dist.resumo.length-1?'':' disabled')+' title="Descer uma">▼</button><button type="button" class="lnk mv" data-pd-ir="'+i+'|'+(dist.resumo.length-1)+'"'+(i<dist.resumo.length-1?'':' disabled')+' title="Descer tudo (último da lista)">⤓</button></div></td><td><b>'+esc(x.pedido)+'</b></td><td>'+esc(curto(x.cliente))+'</td><td>'+semSel(x.semana,'data-pd-sem="'+x.ordem+'"')+'</td><td class="n">'+fmt(x.P7)+'</td><td class="n">'+fmt(x.P4)+'</td><td>'+esc(x.ini?wd(x.ini):x.semSaldo?'sem saldo':'—')+'</td><td>'+esc(x.fim?wd(x.fim):'—')+'</td><td class="n">'+(x.janeiro>=1?'<b class="neg">'+fmt(x.janeiro)+'</b>':'')+'</td><td><input class="yl" style="width:80px" inputmode="numeric" list="pv-ped" data-pd-troca="'+x.ordem+'" placeholder="pedido"></td><td><button type="button" class="lnk" data-pd-tira="'+x.ordem+'">tirar</button></td></tr>').join('')+'</tbody></table></div>';
    h+='<form class="row" id="pd-inc" style="margin:6px 0"><label>Incluir pedido<input class="yl" name="pedido" required pattern="[0-9]+" list="pv-ped" autocomplete="off" style="width:90px"></label><label>Semana '+semSel(Object.keys(window.distribuirDezembro.SEMANAS)[0],'name="semana"')+'</label><label>Posição<input class="yl" name="pos" type="number" min="1" step="1" style="width:60px" placeholder="fim"></label><button type="submit">INCLUIR NA LISTA</button></form>';
    {const tir=planoTirados();if(tir.length)h+='<div class="dnote">Tirados da lista (saldo de volta aos pendentes): '+tir.map(p=>'<b>'+esc(p)+'</b> <button type="button" class="lnk" data-pd-volta="'+esc(p)+'">voltar</button>').join(' · ')+'</div>'}
    if(D.planoDez)h+='<div class="dnote"><button type="button" class="lnk" id="pd-reset">voltar à lista original da reunião</button></div>';
    if(dist.janeiro.length)h+='<div class="warn">VAI PARA JANEIRO: '+dist.janeiro.map(x=>'<b>'+esc(x.pedido)+'</b> '+esc(curto(x.cliente))+' '+x.prensa+' '+fmt(x.kg)+' kg ('+esc(x.motivo)+')').join(' · ')+'</div>';
    if(dist.avisos.length)h+='<details><summary>AJUSTES PELO SALDO ATUAL DA CARTEIRA<span>'+dist.avisos.length+' pedido(s)</span></summary><div class="in"><ul class="dav">'+dist.avisos.map(a=>'<li>'+esc(a)+'</li>').join('')+'</ul></div></details>';
    h+='<div class="save"><button type="button" id="pv-dist-ok">LANÇAR NOS DIAS DA PROGRAMAÇÃO</button><span class="dnote">Troca as linhas de hoje em diante dos '+new Set([...planoLista().map(x=>String(x[0])),...planoTirados()]).size+' pedidos da lista (e dos tirados) ('+dist.removidas.length+' linha(s) hoje) por '+dist.linhas.length+' linhas novas; mantém '+dist.mantidas.length+' linha(s) de outros pedidos. Só grava depois de SALVAR ALTERAÇÕES.</span></div>';
   }
   h+='</div></details>';
  }
  const hDist=h;h=hAntesDist;
  h+='<div class="band bigband">MONTAR PROGRAMAÇÃO — DIA A DIA<span>escolha o dia, lance pedido e kg na P7/P4; a prévia recalcula na hora'+(passadas?' · '+passadas+' linha(s) de dias passados ficam fora da conta (já estão nas filas)':'')+'</span></div>';
  // 03/12/2026 (Edvaldo): fila de pintura no fim de cada dia, se a extrusão sair como programada
  // = já extrudado (fila + embalagem pintada + pintado programado até o dia, que entra na pintura no dia seguinte) − pintado até o dia
  const filaFim={};
  if(pf&&!pf.erro){let pint=0;pf.dias.forEach((dt,i)=>{const j=i+1;pint+=pf.usado[i]||0;let ent=0,entDia=0;
   for(const x of pf.rows)for(const l of x.lotes){const ext=l.origem==='PROGRAMAÇÃO'?l.libera-1:Math.min(l.libera,1);if(ext<=j)ent+=l.kg;if(l.origem==='PROGRAMAÇÃO'&&ext===j)entDia+=l.kg}
   filaFim[dt]={kg:Math.max(0,ent-pint),entra:entDia,pinta:pf.usado[i]||0,cap:pf.capDia[i]||0}})}
  // 04/12/2026 (Edvaldo: "muito espremido"): abas mais largas, mesma altura — dia + pedidos à esquerda, barras P7/P4 à direita, fila de pintura numa linha
  const tn=x=>(Math.round(nv(x)/100)/10).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});
  const barra=(pr,pct,dir)=>'<div class="tr"><i class="mq '+pr.toLowerCase()+'">'+pr+'</i><span class="tb"><em class="'+(dir==='exe'?(pct>=0.9?'ok':pct>=0.6?'md':'bd'):(pct>1.005?'bd':''))+'" style="width:'+Math.min(100,Math.round(100*pct))+'%"></em></span><b>'+Math.round(100*pct)+'%</b></div>';
  h+='<div class="tabs">'+diasPass.map(dt=>{const e=exePct(dt),c=D.producaoConf?.[dt]?.conferido,pg=e.P7.prog+e.P4.prog,ex=e.P7.exec+e.P4.exec,fo=e.P7.fora+e.P4.fora;
   return '<button type="button" class="tab tabx passado'+(c?' conf':'')+(dt===selDia?' sel':'')+'" data-pv-tab="'+dt+'"><div class="tt"><b>'+esc(wd(dt))+'</b><small class="'+(c?'okc':'pend')+'">'+(c?'✔ conferido':'a conferir')+'</small></div><div class="tm">'+['P7','P4'].map(pr=>e[pr].prog?barra(pr,e[pr].exec/e[pr].prog,'exe'):'<div class="tr"><i class="mq '+pr.toLowerCase()+'">'+pr+'</i><span class="tz">sem programa</span></div>').join('')+'</div><div class="tf"><span>executado <b>'+tn(ex)+'</b> de '+tn(pg)+' t</span>'+(fo>=100?'<span class="tk">fora da prog. '+tn(fo)+' t</span>':'')+'</div></button>'}).join('')+(diasPass.length?'<span class="tabsep" title="dias anteriores: executado × programado"></span>':'')+diasProg.map(x=>{const n=r.linhas.filter(l=>l.data===x.data).length,ex=(P.DIAS_EXTRA||[]).includes(x.data),ff=filaFim[x.data];
   return '<button type="button" class="tab tabx '+x.situacao.split(' ').pop()+(ex?' extra':'')+(x.data===selDia?' sel':'')+'" data-pv-tab="'+x.data+'"><div class="tt"><b>'+esc(wd(x.data))+'</b><small>'+(ex?'<i class="ex">EXTRA</i> ':'')+n+' ped.'+'</small></div><div class="tm">'+barra('P7',x.ocupacao.P7)+barra('P4',x.ocupacao.P4)+'</div><div class="tf">'+(ff?'<span title="Fila de pintura no fim do dia (já extrudado aguardando pintura), se a extrusão sair como programada: entra '+fmt(ff.entra)+' kg pintado da extrusão do dia · pinta '+fmt(ff.pinta)+' de '+fmt(ff.cap)+' kg">fila pint. <b>'+tn(ff.kg)+' t</b> <small>+'+tn(ff.entra)+' · −'+tn(ff.pinta)+'</small></span>':'')+'<span class="tk">P7 '+tn(x.p7)+' · P4 '+tn(x.p4)+' t</span></div></button>'}).join('')+'</div>';
  let hSug='';
  if(dSel){
   const gauge=(nome,cor,usado,capd,extra)=>{const o=capd?usado/capd:0,p=Math.round(100*o);return '<div class="gauge'+(/^P7/.test(nome)?' g7':/^P4/.test(nome)?' g4':/^PINTURA/.test(nome)?' gpt':'')+'" style="--c:'+cor+'"><div class="gh"><b>'+nome+'</b><span>'+fmt(usado)+' / '+fmt(capd)+' kg</span></div><div class="bar'+(o>1?' over':'')+'"><i style="width:'+Math.min(100,p)+'%"></i></div><div class="gf"><em class="'+(o>1?'over':o>=0.9?'warn':'okk')+'">'+p+'%</em><span>'+(capd-usado>=0?'sobra <b>'+fmt(capd-usado)+'</b> kg':'<b class="neg">estourou '+fmt(usado-capd)+' kg</b>')+'</span></div>'+(extra||'')+'</div>'};
   const capT={P7:cap.P7/2,P4:cap.P4/2},usoT={Dia:{p7:0,p4:0},Noite:{p7:0,p4:0}};
   const doDia=r.linhas.filter(l=>l.data===dSel.data);
   doDia.forEach(l=>{if(l.turno==='Dia'||l.turno==='Noite'){usoT[l.turno].p7+=l.p7;usoT[l.turno].p4+=l.p4}});
   doDia.forEach(l=>{if(l.turno==='Dia'||l.turno==='Noite'){l.tf=l.turno;return}
    const d=usoT.Dia,cabe=d.p7+l.p7<=capT.P7+1&&d.p4+l.p4<=capT.P4+1,t=cabe?'Dia':'Noite';l.tf=t;l.auto=true;usoT[t].p7+=l.p7;usoT[t].p4+=l.p4});
   const sobraT={Dia:{P7:capT.P7-usoT.Dia.p7,P4:capT.P4-usoT.Dia.p4},Noite:{P7:capT.P7-usoT.Noite.p7,P4:capT.P4-usoT.Noite.p4}};
   const hForm='<div class="lanc"><div class="lh">CONSULTAR E PROGRAMAR PEDIDO<span>'+esc(wd(dSel.data))+' · digite o pedido ou o cliente</span></div><div class="lb"><form class="row" id="pv-add"><input type="hidden" name="dia" value="'+dSel.data+'"><label>Cliente<input class="yl" name="cliente" list="pv-cli" autocomplete="off" placeholder="consultar por cliente" style="width:150px"></label><datalist id="pv-cli">'+[...new Set(r.saldos.map(x=>x.cliente))].sort().map(c=>'<option value="'+esc(c)+'">').join('')+'</datalist><label>Pedido<input class="yl" name="pedido" required pattern="[0-9]+" list="pv-ped" autocomplete="off" style="width:90px"></label><datalist id="pv-ped">'+r.saldos.map(x=>'<option value="'+esc(x.pedido)+'" label="'+esc(curto(x.cliente)+' · P7 '+fmt(x.faltaP7)+' · P4 '+fmt(x.faltaP4)+' · total '+fmt(x.falta))+'">'+esc(curto(x.cliente)+' · P7 '+fmt(x.faltaP7)+' · P4 '+fmt(x.faltaP4)+' · total '+fmt(x.falta))+'</option>').join('')+'</datalist><label class="aprog">A prog. P7<output id="pv-f7" class="sal s7">—</output></label><label>Prog. P7<input class="yl" name="p7" type="number" min="0" step="1"></label><label class="aprog">A prog. P4<output id="pv-f4" class="sal s4">—</output></label><label>Prog. P4<input class="yl" name="p4" type="number" min="0" step="1"></label><label>Turno<select name="turno"><option>Dia</option><option>Noite</option></select></label><label>Faturar em<input class="yl" name="faturarEm" type="date"></label><button title="Lançar em '+esc(wd(dSel.data))+'">LANÇAR</button></form><div id="pv-hint" class="hint">Digite o pedido, ou o cliente para ver os pedidos dele: o que falta programar aparece em A PROG. P7 e P4.</div><div id="pv-clipanel"></div></div></div>';
   h+='<div class="dayp"><div class="gauges">'+gauge('P7 · DIA','var(--p7)',usoT.Dia.p7,capT.P7)+gauge('P7 · NOITE','var(--p7)',usoT.Noite.p7,capT.P7)+gauge('P4 · DIA','var(--p4)',usoT.Dia.p4,capT.P4)+gauge('P4 · NOITE','var(--p4)',usoT.Noite.p4,capT.P4)+gauge('PINTURA','var(--pt)',dSel.pintura,(pf&&!pf.erro&&pf.dias.includes(dSel.data))?pf.capDia[pf.dias.indexOf(dSel.data)]:cap.Pintura,'<div class="gx">fila '+fmt(dSel.pinturaFila)+' · novo '+fmt(dSel.pinturaNovo)+'</div>')+'<div class="gauge fat"><div class="gh"><b>FATURA NO DIA</b></div><div class="fv">'+fmt(dSel.faturamento)+' <small>kg</small></div><div class="gx">'+dSel.faturamentoItens.length+' pedido(s)/fila(s)</div></div></div>';
   const cab='<colgroup><col style="width:28px"><col style="width:64px"><col class="cflex"><col style="width:58px"><col style="width:66px"><col style="width:74px"><col style="width:66px"><col style="width:74px"><col style="width:50px"><col style="width:72px"><col style="width:130px"><col class="cflex"><col style="width:78px"><col style="width:74px"></colgroup><thead><tr><th>#</th><th>Pedido</th><th>Cliente</th><th>Entrega</th><th class="n c7">Cart. P7</th><th class="c7">Prog. P7</th><th class="n c4">Cart. P4</th><th class="c4">Prog. P4</th><th>Acab.</th><th>Fatura em</th><th>Faturar em (manual)</th><th>Status / alertas</th><th>Turno</th><th></th></tr></thead>';
   const linhaHtml=(l,i)=>'<tr class="'+(l.p7&&l.p4?'rx':l.p4?'r4':'r7')+'"><td>'+(i+1)+'</td><td><b>'+esc(l.pedido)+'</b></td><td>'+esc(curto(l.cliente))+'</td><td>'+esc(br(l.entrega))+'</td><td class="n c7">'+fmt(l.carteiraP7)+'</td><td class="c7"><input class="yl'+(l.p7?' on7':'')+'" type="number" min="0" step="1" data-pv-ed="'+l.ordem+'|p7" value="'+(l.p7||'')+'"></td><td class="n c4">'+fmt(l.carteiraP4)+'</td><td class="c4"><input class="yl'+(l.p4?' on4':'')+'" type="number" min="0" step="1" data-pv-ed="'+l.ordem+'|p4" value="'+(l.p4||'')+'"></td><td><span class="ac '+l.acabamento+'">'+esc(l.acabamento.slice(0,3))+'</span></td><td><b>'+esc(l.faturaEm?br(l.faturaEm):l.regra)+'</b></td><td><input class="yl" type="date" data-pv-ed="'+l.ordem+'|faturarEm" value="'+esc(l.faturarEm||'')+'"></td><td>'+exeHoje(l)+(l.alertas.length?'<span class="al">'+l.alertas.map(esc).join(' · ')+'</span>':'<span class="ok">✔ OK</span>')+'</td><td><select data-pv-ed="'+l.ordem+'|turno"><option value="Dia"'+(l.tf==='Dia'?' selected':'')+'>Dia</option><option value="Noite"'+(l.tf==='Noite'?' selected':'')+'>Noite</option></select></td><td><button type="button" class="lnk" data-pv-del="'+l.ordem+'">remover</button></td></tr>';
   // 04/12/2026: o que já foi apontado no AceManager neste dia (normalmente só hoje, até a hora da coleta)
   const exD=PM&&PM.producao(d)?PM.executar(dSel.data,doDia.map(l=>({ordem:l.ordem,pedido:l.pedido,tf:l.tf,p7:l.p7,p4:l.p4})),d,D):null;
   const temExD=exD&&(exD.exec.size||exD.extras.length);
   function exeHoje(l){if(!temExD)return '';return ['P7','P4'].filter(pr=>l[pr.toLowerCase()]>0).map(pr=>{const kg=exD.exec.get(l.ordem+'|'+pr)||0,st=PM.status(l[pr.toLowerCase()],kg);if(kg<=0.5)return '';return '<span class="exe '+st.cls+'" title="'+pr+': apontado '+fmt(kg)+' de '+fmt(l[pr.toLowerCase()])+' kg (AceManager até '+esc(PM.emTxt(d))+')">'+(l.p7&&l.p4?pr+' ':'')+esc(st.txt)+'</span> '}).join('')}
   const dispLinha=(xs,cols)=>xs.length?'<tr class="disp"><td colspan="'+cols+'">Limpo da tela (produzido fora da programação): '+xs.map(x=>'<b>'+esc(x.pedido)+'</b> '+x.prensa+' '+fmt(x.kg)+' kg <button type="button" class="lnk" data-ex-undisp="'+esc(x.pedido+'|'+x.prensa+'|'+x.turno)+'">voltar</button>').join(' · ')+'</td></tr>':'';
   const extraHoje=t=>temExD?exD.extras.filter(x=>x.turno===t).map(x=>'<tr class="extra"><td>+</td><td><b>'+esc(x.pedido)+'</b></td><td>'+esc(curto(x.cliente||carteira.get(x.pedido)||''))+'</td><td colspan="8"><span class="maq '+x.prensa.toLowerCase()+'">'+x.prensa+'</span> produzido sem estar programado neste dia: <b>'+fmt(x.kg)+' kg</b></td><td><span class="exe fo">fora da programação</span></td><td>'+t+'</td><td><button type="button" class="plimp" data-ex-disp="'+esc(x.pedido+'|'+x.prensa+'|'+t)+'" title="Tirar esta linha da tela (o produzido continua valendo para o pedido)">limpar</button></td></tr>').join('')+dispLinha(exD.dispensados.filter(x=>x.turno===t),14):'';
   h+='<div class="split"><div class="scol">'+hForm+'</div><div class="tcol">';
   ['Dia','Noite'].forEach(t=>{const ls=doDia.filter(l=>l.tf===t);h+='<div class="turno '+t.toLowerCase()+'"><div class="th">TURNO '+t.toUpperCase()+' · P7 '+fmt(usoT[t].p7)+' / '+fmt(capT.P7)+' kg · P4 '+fmt(usoT[t].p4)+' / '+fmt(capT.P4)+' kg</div><div class="wrap"><table class="prog">'+cab+'<tbody>'+(ls.length?ls.map(linhaHtml).join(''):'<tr><td colspan="14" class="vz">nenhum pedido neste turno</td></tr>')+extraHoje(t)+'</tbody></table></div></div>'});
   h+='</div></div>';
   // sugestões ao lado: o que falta programar, entrega mais antiga primeiro
   hSug='<details id="pv-sug"'+(abertoSug?' open':'')+'><summary>SUGESTÕES<span>P7 '+r.sugestoes.P7.length+' · P4 '+r.sugestoes.P4.length+' pedidos para lançar</span></summary><div class="in"><div class="sugs">'+['P7','P4'].map(pr=>{const s=r.sugestoes[pr].slice(0,12),tt=sobraT.Dia[pr]>1?'Dia':'Noite',sobra=Math.max(0,sobraT[tt][pr]);return '<div class="sug s'+pr.slice(1)+'"><div class="sh">SUGESTÕES '+pr+' <span>sobra Dia '+fmt(Math.max(0,sobraT.Dia[pr]))+' · Noite '+fmt(Math.max(0,sobraT.Noite[pr]))+' kg</span></div><table><tbody>'+s.map(x=>'<tr><td><b>'+esc(x.pedido)+'</b> '+esc(curto(x.cliente))+'</td><td>'+esc(br(x.entrega))+(x.entrega&&x.entrega<hoje?' <span class="al">atras.</span>':'')+'</td><td><span class="ac '+x.acabamento+'">'+esc(x.acabamento.slice(0,3))+'</span></td><td class="n">'+fmt(x.falta)+'</td><td><button type="button" class="plus" data-pv-sug="'+esc(pr+'|'+x.pedido+'|'+Math.round(Math.min(x.falta,sobra||x.falta))+'|'+tt)+'">+ lançar</button></td></tr>').join('')+'</tbody></table></div>'}).join('')+'</div></div></details>';
   h+='</div>';
  }
  // ===== DIA QUE JÁ PASSOU: EXECUTADO × PROGRAMADO na própria linha (04/12/2026) =====
  if(selPassado&&PM){
   const dia=selDia,ls=linhasPassado(dia),ex=PM.executar(dia,ls,d,D),conf=ex.conf,lev=conf.levado||{},bx=conf.baixa||{},prod=PM.producao(d);
   if(!diasProg.some(x=>x.data===exeDestino))exeDestino=diasProg[0]?.data||null;
   // saldo por pedido+prensa no dia e quanto ainda cabe levar (carteira atual − já programado de hoje em diante)
   const saldoKey=new Map();ls.forEach(l=>['P7','P4'].forEach(pr=>{const v=nv(l[pr.toLowerCase()]);if(v>0){const k=String(l.pedido)+'|'+pr;saldoKey.set(k,(saldoKey.get(k)||0)+Math.max(0,v-(ex.exec.get(l.ordem+'|'+pr)||0)))}}));
   const sugere=k=>Math.round(Math.min(saldoKey.get(k)||0,Math.max(0,(cartKey.get(k)||0)-(adiKey.get(k)||0))));
   const e=exePct(dia),pc=pr=>e[pr].prog?Math.round(100*e[pr].exec/e[pr].prog)+'%':'—';
   h+='<div class="exhd"><h3>EXECUTADO × PROGRAMADO · '+esc(wd(dia).toUpperCase())+'</h3>'+['P7','P4'].map(pr=>'<span><span class="maq '+pr.toLowerCase()+'">'+pr+'</span> programado <b>'+fmt(e[pr].prog)+'</b> · executado <b>'+fmt(e[pr].exec)+'</b> ('+pc(pr)+')'+(e[pr].fora>=1?' · fora da programação <b>'+fmt(e[pr].fora)+'</b>':'')+' kg</span>').join('')
    +'<span class="nt">saldo vai para <select id="ex-dest">'+diasProg.map(x=>'<option value="'+x.data+'"'+(x.data===exeDestino?' selected':'')+'>'+esc(wd(x.data))+'</option>').join('')+'</select></span>'
    +(conf.conferido?'<span class="okc">✔ conferido'+(conf.em?' em '+esc(br(conf.em.slice(0,10)))+' '+esc(new Date(conf.em).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})):'')+'</span><button type="button" class="des" id="ex-desconf">desfazer</button>':'<button type="button" class="cf" id="ex-conf">MARCAR DIA COMO CONFERIDO</button>')+'</div>';
   if(!prod)h+='<div class="exaviso">A produção por pedido do AceManager ainda não chegou na publicação (o robô passa a enviar na próxima rodada). Por enquanto todas as linhas aparecem como não produzidas; dá para lançar o produzido à mão em Corrigir.</div>';
   else h+='<div class="note">Produção do AceManager até '+esc(PM.emTxt(d))+'. Executado = produzido do pedido nesta prensa, primeiro no mesmo turno da linha, depois no outro turno do dia. ✔ = 95% ou faltam menos de 50 kg. Saldo na carteira = carteira do Acesys da última coleta (já sem o produzido). Clique na linha para ver os itens. Tudo grava com SALVAR ALTERAÇÕES.</div>';
   const cabX='<thead><tr><th>#</th><th>Pedido</th><th>Cliente</th><th>Máq.</th><th class="n">Programado</th><th>Executado</th><th class="n">Produzido</th><th class="n">Saldo</th><th class="n">Na carteira</th><th class="n">Prog. adiante</th><th>Corrigir produzido</th><th>O que segue</th></tr></thead>';
   const detalhe=k=>{const [ped,pr]=k.split('|'),it=ex.itens.get(k)||[],ic=(d.programacao_origem?.itens||[]).filter(i=>String(i.pedido)===ped&&i.prensa===pr&&nv(i.kg)>0.5);
    return '<tr class="det"><td colspan="12"><b>Itens produzidos em '+esc(br(dia))+' ('+pr+')</b>'+(it.length?'<table><thead><tr><th>Item</th><th>Perfil</th><th>Cor</th><th>Turno</th><th class="n">Peças</th><th class="n">kg</th></tr></thead><tbody>'+it.slice().sort((a,b)=>nv(a.item)-nv(b.item)).map(i=>'<tr><td>'+esc(i.item)+'</td><td>'+esc(i.perfil||'')+'</td><td>'+esc(i.cor||'')+'</td><td>'+esc(i.turno||'')+'</td><td class="n">'+fmt(i.pecas)+'</td><td class="n">'+fmt(i.kg)+'</td></tr>').join('')+'</tbody></table>':' <span class="nt">nenhum apontamento.</span><br>')
     +'<b>Itens com saldo na carteira ('+pr+')</b>'+(ic.length?'<table><thead><tr><th>Item</th><th>Perfil</th><th>Cor</th><th>Entrega</th><th class="n">Saldo kg</th></tr></thead><tbody>'+ic.slice().sort((a,b)=>nv(a.item)-nv(b.item)).map(i=>'<tr><td>'+esc(i.item)+'</td><td>'+esc(i.perfil||'')+'</td><td>'+esc(i.cor||'')+'</td><td>'+esc(br(i.entrega||''))+'</td><td class="n">'+fmt(i.kg)+'</td></tr>').join('')+'</tbody></table>':' <span class="nt">nenhum: terminou nesta prensa.</span>')+'</td></tr>'};
   const dispLinhaP=xs=>xs.length?'<tr class="disp"><td colspan="12">Limpo da tela (produzido fora da programação): '+xs.map(x=>'<b>'+esc(x.pedido)+'</b> '+x.prensa+' '+fmt(x.kg)+' kg <button type="button" class="lnk" data-ex-undisp="'+esc(x.pedido+'|'+x.prensa+'|'+x.turno)+'">voltar</button>').join(' · ')+'</td></tr>':'';
   const usados=new Set();
   const linhaX=(l,pr,i)=>{const k=String(l.pedido)+'|'+pr,prog=nv(l[pr.toLowerCase()]),kg=ex.exec.get(l.ordem+'|'+pr)||0,st=PM.status(prog,kg),saldo=Math.max(0,prog-kg),aj=Object.prototype.hasOwnProperty.call(ex.ajustes,k);
    let segue='—';
    if(!usados.has(k)){usados.add(k);const sg=sugere(k);
     segue=lev[k]?'<span class="levok">✔ '+fmt(lev[k].kg)+' kg levados para '+esc(wd(lev[k].dia))+'</span>':bx[k]?'<span class="bxok">baixa: saldo fica na carteira</span> <button type="button" class="lnk" data-ex-unbx="'+esc(k)+'">desfazer</button>'
      :st.cls==='ok'?'—':sg>=1&&exeDestino?'<button type="button" class="plev" data-ex-lev="'+esc(k)+'|'+sg+'">levar '+fmt(sg)+' kg → '+esc(wd(exeDestino))+'</button> <button type="button" class="pbx" data-ex-bx="'+esc(k)+'" title="Não reprogramar agora; o saldo continua na carteira">baixa</button>'
      :(saldoKey.get(k)||0)>=1?((cartKey.get(k)||0)<1?'<span class="nt">sem saldo na carteira</span>':'<span class="nt">saldo já programado adiante</span>'):'—'}
    return '<tr class="lin r'+pr.slice(1)+'" data-ex-abre="'+esc(k)+'"><td>'+(i+1)+'</td><td><b>'+esc(l.pedido)+'</b></td><td>'+esc(curto(carteira.get(String(l.pedido))||PM.clienteDe(d,D,l.pedido)))+'</td><td><span class="maq '+pr.toLowerCase()+'">'+pr+'</span></td><td class="n">'+fmt(prog)+'</td><td><span class="exe '+st.cls+'">'+esc(st.txt)+'</span></td><td class="n'+(aj?' aj':'')+'"><b>'+fmt(kg)+'</b>'+(aj?' ✎':'')+'</td><td class="n'+(saldo>=PM.TOL_KG?' neg':'')+'">'+fmt(saldo)+'</td><td class="n">'+fmt(cartKey.get(k)||0)+'</td><td class="n">'+fmt(adiKey.get(k)||0)+'</td><td><input class="paj" type="number" min="0" step="1" data-ex-aj="'+esc(k)+'" value="'+(aj?Math.round(nv(ex.ajustes[k])):'')+'" placeholder="'+fmt(ex.aceTot.get(k)||0)+'" title="Produzido do dia neste pedido/prensa. Vazio = usa o AceManager"></td><td>'+segue+'</td></tr>'+(exeAbertos.has(dia+'|'+k)?detalhe(k):'')};
   h+='<div class="tcol" style="margin-top:8px">';
   ['Dia','Noite'].forEach(t=>{const lt=ls.filter(l=>l.tf===t),rows=[];lt.forEach(l=>['P7','P4'].forEach(pr=>{if(nv(l[pr.toLowerCase()])>0)rows.push([l,pr])}));
    rows.sort((a,b)=>(a[1]<b[1]?1:-1));
    const pT=pr=>lt.reduce((s,l)=>s+nv(l[pr.toLowerCase()]),0),eT=pr=>lt.reduce((s,l)=>s+Math.min(nv(l[pr.toLowerCase()]),ex.exec.get(l.ordem+'|'+pr)||0),0),fT=pr=>ex.extras.filter(x=>x.turno===t&&x.prensa===pr).reduce((s,x)=>s+x.kg,0);
    const ext=ex.extras.filter(x=>x.turno===t).sort((a,b)=>b.kg-a.kg);
    h+='<div class="turno '+t.toLowerCase()+'"><div class="th">TURNO '+t.toUpperCase()+' · '+['P7','P4'].map(pr=>pr+' executado '+fmt(eT(pr))+' de '+fmt(pT(pr))+' kg'+(fT(pr)>=1?' (+'+fmt(fT(pr))+' fora)':'')).join(' · ')+'</div><div class="wrap"><table class="exe-t">'+cabX+'<tbody>'
     +(rows.length?rows.map(([l,pr],i)=>linhaX(l,pr,i)).join(''):'<tr><td colspan="12" class="vz">nada programado neste turno</td></tr>')
     +ext.map(x=>{const k=x.pedido+'|'+x.prensa;return '<tr class="extra lin" data-ex-abre="'+esc(k)+'"><td>+</td><td><b>'+esc(x.pedido)+'</b></td><td>'+esc(curto(x.cliente||carteira.get(x.pedido)||PM.clienteDe(d,D,x.pedido)))+'</td><td><span class="maq '+x.prensa.toLowerCase()+'">'+x.prensa+'</span></td><td class="n">—</td><td><span class="exe fo">fora da programação</span></td><td class="n"><b>'+fmt(x.kg)+'</b></td><td class="n">—</td><td class="n">'+fmt(cartKey.get(k)||0)+'</td><td class="n">'+fmt(adiKey.get(k)||0)+'</td><td><input class="paj" type="number" min="0" step="1" data-ex-aj="'+esc(k)+'" value="'+(Object.prototype.hasOwnProperty.call(ex.ajustes,k)?Math.round(nv(ex.ajustes[k])):'')+'" placeholder="'+fmt(ex.aceTot.get(k)||0)+'"></td><td><button type="button" class="plimp" data-ex-disp="'+esc(k+'|'+t)+'" title="Tirar esta linha da tela (o produzido continua valendo para o pedido)">limpar</button></td></tr>'+(exeAbertos.has(dia+'|'+k)?detalhe(k):'')}).join('')
     +dispLinhaP(ex.dispensados.filter(x=>x.turno===t))
     +'</tbody></table></div></div>'});
   h+='</div>';
  }
  h+=hPint;
  h+=hSug;
  h+=hDist;
  h+='<div class="save">'+(owner?'<label>Motivo (opcional)<input id="pv-obs" placeholder="opcional" style="width:240px"></label><button id="pv-save">SALVAR ALTERAÇÕES</button>':'')+'<button id="pv-reset" type="button" class="sec">DESCARTAR ALTERAÇÕES</button></div>';
  }else h+='<div class="note">Consulta. A programação e os controles são montados em FATURAMENTO › MONTAR PROGRAMAÇÃO (acesso do Edvaldo).</div>';
  h+='</div>';
  host.insertAdjacentHTML('beforeend',h);
  host.querySelector('#pv-orig')?.addEventListener('toggle',e=>{abertoOrig=e.target.open});host.querySelector('#pv-sug')?.addEventListener('toggle',e=>{abertoSug=e.target.open});
  host.querySelector('#pv-pint')?.addEventListener('toggle',e=>{abertoPint=e.target.open});
  host.querySelector('#pv-s1')?.addEventListener('toggle',e=>{abertoS1=e.target.open});
  if(!montar)return;
  const again=()=>{dirty=true;guardar();host.innerHTML='<p id="cv-status" role="status"></p>';render(host,ctx,u,modo)};
  host.querySelector('#pv-dist')?.addEventListener('toggle',e=>{abertoDist=e.target.open});
  host.querySelector('#pv-dist-ant')?.addEventListener('change',e=>{distAnt=e.target.checked;abertoDist=true;host.innerHTML='<p id="cv-status" role="status"></p>';render(host,ctx,u,modo)});
  {const editar=fn=>{const pd={lista:planoLista(),removidos:planoTirados()};fn(pd);D.planoDez=pd;abertoDist=true;again()};
   const saldoDe=p=>{const c=input.carteira.filter(x=>String(x.pedido)===p);if(!c.length)return null;const k=pr=>c.filter(x=>x.prensa===pr).reduce((s,x)=>s+Number(x.kg||0),0);return {P7:k('P7'),P4:k('P4'),cliente:c[0].cliente||''}};
   const novo=(p,sem)=>{const x=saldoDe(p);if(!x||x.P7+x.P4<1){u.show('Pedido '+p+' sem saldo a produzir em P7/P4 na carteira de hoje.');return null}return [p,sem,Math.round(x.P7),Math.round(x.P4),x.cliente]};
   const tira=(pd,o)=>{const p=String(pd.lista[o][0]);pd.lista.splice(o,1);if(!pd.lista.some(x=>String(x[0])===p)&&!pd.removidos.includes(p))pd.removidos.push(p)};
   host.querySelectorAll('[data-pd-tira]').forEach(b=>b.onclick=()=>editar(pd=>tira(pd,Number(b.dataset.pdTira))));
   host.querySelectorAll('[data-pd-troca]').forEach(i=>i.onchange=()=>{const p=i.value.trim();if(!/^\d+$/.test(p))return;const o=Number(i.dataset.pdTroca);const lst=planoLista();
    if(lst.some((x,k)=>k!==o&&String(x[0])===p)&&!confirm('O pedido '+p+' já está na lista. Colocar de novo nesta posição?'))return;
    const n=novo(p,lst[o][1]);if(!n)return;editar(pd=>{const v=String(pd.lista[o][0]);pd.lista[o]=n;if(!pd.lista.some(x=>String(x[0])===v)&&!pd.removidos.includes(v))pd.removidos.push(v);pd.removidos=pd.removidos.filter(x=>x!==p)});
    u.show('Pedido '+p+' entrou no lugar. Clique em LANÇAR NOS DIAS DA PROGRAMAÇÃO para redistribuir.',true)});
   host.querySelectorAll('[data-pd-sem]').forEach(s=>s.onchange=()=>editar(pd=>{pd.lista[Number(s.dataset.pdSem)][1]=s.value}));
   // move a linha da posição de para a posição para (ordem da tela); ao mudar de semana, assume a semana de quem estava no lugar
   const moverPd=(de,para)=>{const R=dist.resumo;para=Math.max(0,Math.min(R.length-1,para));if(de===para||!R[de])return;
    editar(pd=>{const seq=R.map(x=>x.ordem),[o]=seq.splice(de,1);seq.splice(para,0,o);const item=pd.lista[o].slice();item[1]=R[para].semana;
     pd.lista=seq.map(k=>k===o?item:pd.lista[k]);
     // mantém a ordem da tela também quando a lista é reordenada por semana
     const sm=pd.lista.map((x,k)=>[x,k]).sort((a,b)=>a[0][1]<b[0][1]?-1:a[0][1]>b[0][1]?1:a[1]-b[1]);pd.lista=sm.map(x=>x[0])})};
   host.querySelectorAll('[data-pd-mov]').forEach(b=>b.onclick=()=>{const [i,dl]=b.dataset.pdMov.split('|').map(Number);moverPd(i,i+dl)});
   host.querySelectorAll('[data-pd-ir]').forEach(b=>b.onclick=()=>{const [i,p]=b.dataset.pdIr.split('|').map(Number);moverPd(i,p)});
   host.querySelectorAll('[data-pd-pos]').forEach(inp=>inp.onchange=()=>{if(inp.dataset.feito)return;const n=Math.round(Number(inp.value)),i=Number(inp.dataset.pdPos);if(!(n>=1)){inp.value=i+1;return}inp.dataset.feito='1';moverPd(i,n-1)});
   host.querySelectorAll('[data-pd-volta]').forEach(b=>b.onclick=()=>{const p=b.dataset.pdVolta,n=novo(p,Object.keys(window.distribuirDezembro.SEMANAS).pop());if(!n){editar(pd=>{pd.removidos=pd.removidos.filter(x=>x!==p)});return}editar(pd=>{pd.removidos=pd.removidos.filter(x=>x!==p);pd.lista.push(n)})});
   host.querySelector('#pd-inc')?.addEventListener('submit',e=>{e.preventDefault();const f=e.target.elements,p=f.pedido.value.trim(),n=novo(p,f.semana.value);if(!n)return;
    editar(pd=>{const pos=Number(f.pos.value);pd.removidos=pd.removidos.filter(x=>x!==p);if(pos>=1){const S=dist.resumo.map(x=>x.ordem),alvo=S[pos-1];if(alvo!==undefined){pd.lista.splice(alvo,0,n);return}}pd.lista.push(n)})});
   host.querySelector('#pd-reset')?.addEventListener('click',()=>{const tir=[...new Set([...planoLista().map(x=>String(x[0])),...planoTirados()])].filter(p=>!window.distribuirDezembro.PLANO.some(x=>x[0]===p));delete D.planoDez;if(tir.length)D.planoDez={lista:window.distribuirDezembro.PLANO.map(x=>x.slice()),removidos:tir};abertoDist=true;again()})}
  host.querySelector('#pv-dist-ok')?.addEventListener('click',()=>{if(!dist||dist.erro)return;
   const doPlano=new Set([...planoLista().map(x=>String(x[0])),...planoTirados()]);
   D.programacao=D.programacao.filter(l=>l.dia<hoje||!doPlano.has(String(l.pedido))).concat(dist.linhas.map(l=>({...l})));
   // 03/12/2026: a prévia de faturamento passa a seguir a programação distribuída; dias futuros congelados pela planilha antiga deixam de valer
   if(Array.isArray(D.previstoPlanilha))D.previstoPlanilha=D.previstoPlanilha.filter(k=>k<=hoje);
   abertoDist=false;selDia=dist.linhas.map(l=>l.dia).sort()[0]||selDia;again();
   u.show('Distribuição lançada: '+dist.linhas.length+' linhas de '+doPlano.size+' pedidos. Confira os dias e use SALVAR ALTERAÇÕES.',true)});
  if(host.querySelector('#pv-add')){const f=host.querySelector('#pv-add').elements,hint=host.querySelector('#pv-hint'),o7=host.querySelector('#pv-f7'),o4=host.querySelector('#pv-f4'),mapa=new Map(r.saldos.map(x=>[String(x.pedido),x]));
   const mostrar=()=>{const x=mapa.get(f.pedido.value.trim());
    if(!f.pedido.value.trim()){hint.textContent='Digite o pedido, ou o cliente para ver os pedidos dele: o que falta programar aparece em A PROG. P7 e P4.';f.p7.placeholder='';f.p4.placeholder='';o7.textContent='—';o4.textContent='—';o7.className='sal s7';o4.className='sal s4';return}
    if(!x){hint.innerHTML='<b>'+esc(f.pedido.value.trim())+'</b>: sem saldo a programar na carteira (já programado, atendido ou fora da carteira).';f.p7.placeholder='';f.p4.placeholder='';o7.textContent='0';o4.textContent='0';o7.className='sal s7 zero';o4.className='sal s4 zero';return}
    f.p7.placeholder='';f.p4.placeholder='';o7.textContent=fmt(x.faltaP7);o4.textContent=fmt(x.faltaP4);o7.className='sal s7 p7'+(x.faltaP7<1?' zero':'');o4.className='sal s4 p4'+(x.faltaP4<1?' zero':'');
    hint.innerHTML='<b>'+esc(x.pedido)+'</b> · '+esc(curto(x.cliente))+' · entrega '+esc(x.entrega?br(x.entrega):'—')+' — a programar: <b>total '+fmt(x.falta)+' kg</b>'+(x.progP7+x.progP4>0?' <span class="hs">(carteira P7 '+fmt(x.carteiraP7)+' · P4 '+fmt(x.carteiraP4)+'; já lançado P7 '+fmt(x.progP7)+' · P4 '+fmt(x.progP4)+')</span>':'')};
   const optPed=l=>l.map(x=>'<option value="'+esc(x.pedido)+'" label="'+esc(curto(x.cliente)+' · P7 '+fmt(x.faltaP7)+' · P4 '+fmt(x.faltaP4)+' · total '+fmt(x.falta))+'">').join('');
   const painel=host.querySelector('#pv-clipanel'),dl=host.querySelector('#pv-ped'),norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleUpperCase('pt-BR').replace(/[^A-Z0-9]+/g,' ').trim();
   // 09/12/2026: sem acento e palavra a palavra: cada palavra digitada precisa bater com o começo de uma palavra do cliente (ou o contrário: FORTE × FORT); texto contido no nome também vale
   const casa=(cli,v)=>{const c=norm(cli);if(c.includes(v))return true;const pc=c.split(' ');return v.split(' ').every(w=>pc.some(p=>p.startsWith(w)||(p.length>=3&&w.startsWith(p))))};
   const porCli=()=>{const v=norm(f.cliente.value);
    if(!v){dl.innerHTML=optPed(r.saldos);painel.innerHTML='';if(!f.pedido.value.trim())mostrar();return}
    const lista=r.saldos.filter(x=>casa(x.cliente,v));dl.innerHTML=optPed(lista);
    // trocou de cliente: o pedido de outro cliente sai do campo
    if(f.pedido.value.trim()&&!lista.some(x=>String(x.pedido)===f.pedido.value.trim())){f.pedido.value='';mostrar()}
    // 09/12/2026 (Edvaldo, RODOBERG): ao puxar o cliente, A PROG. P7/P4 já mostram a soma do cliente
    const caixas=(p7,p4,txt)=>{if(f.pedido.value.trim())return;o7.textContent=fmt(p7);o4.textContent=fmt(p4);o7.className='sal s7 p7'+(p7<1?' zero':'');o4.className='sal s4 p4'+(p4<1?' zero':'');hint.innerHTML=txt};
    if(!lista.length){
     const cart=input.carteira.filter(x=>casa(x.cliente,v)),peds=new Set(cart.map(x=>String(x.pedido)));
     const ck=pr=>cart.filter(x=>x.prensa===pr).reduce((s,x)=>s+Number(x.kg||0),0),lk=k=>manual.programacao.filter(l=>peds.has(String(l.pedido))).reduce((s,l)=>s+(Number(l[k])||0),0);
     const dias=[...new Set(manual.programacao.filter(l=>peds.has(String(l.pedido))).map(l=>br(l.dia)))].sort();
     const txt=cart.length?'<b>'+esc(curto(cart[0].cliente))+'</b>: carteira P7 '+fmt(ck('P7'))+' · P4 '+fmt(ck('P4'))+' kg — <b>tudo já lançado</b> na programação (P7 '+fmt(lk('p7'))+' · P4 '+fmt(lk('p4'))+(dias.length?' · dias '+esc(dias.join(', ')):'')+'). Para mudar, ajuste as linhas nos dias.':'Cliente não encontrado na carteira a produzir de hoje (já atendido ou fora da carteira).';
     painel.innerHTML='<div class="hint">'+txt+'</div>';caixas(0,0,txt);return}
    const tot=lista.reduce((o,x)=>({p7:o.p7+x.faltaP7,p4:o.p4+x.faltaP4,t:o.t+x.falta}),{p7:0,p4:0,t:0});
    const filasCli=r.filas.filter(x=>casa(x.cliente,v)).reduce((m,x)=>m.set(x.fila,(m.get(x.fila)||0)+x.kg),new Map());
    painel.innerHTML='<div class="clip"><div class="clih"><b>'+lista.length+' pedido(s) com saldo · A programar P7 '+fmt(tot.p7)+' · P4 '+fmt(tot.p4)+' · total '+fmt(tot.t)+' kg</b>'+(filasCli.size?'<span>já produzido: '+[...filasCli].map(([k,q])=>esc(k)+' '+fmt(q)).join(' · ')+'</span>':'')+'</div><div class="wrap clit"><table><thead><tr><th>Pedido</th><th>Cliente</th><th>Entrega</th><th class="n">A prog. P7</th><th class="n">A prog. P4</th><th class="n">Total</th><th>Já lançado</th></tr></thead><tbody>'+lista.map(x=>'<tr data-pv-pick="'+esc(x.pedido)+'"><td><b>'+esc(x.pedido)+'</b></td><td>'+esc(curto(x.cliente))+'</td><td>'+esc(br(x.entrega))+(x.entrega&&x.entrega<hoje?' <span class="al">atras.</span>':'')+'</td><td class="n">'+fmt(x.faltaP7)+'</td><td class="n">'+fmt(x.faltaP4)+'</td><td class="n">'+fmt(x.falta)+'</td><td>'+(x.progP7+x.progP4>0?'P7 '+fmt(x.progP7)+' · P4 '+fmt(x.progP4):'—')+'</td></tr>').join('')+'</tbody></table></div><div class="cv-note">Clique em um pedido para preencher o lançamento.</div></div>';
    painel.querySelectorAll('[data-pv-pick]').forEach(tr=>tr.onclick=()=>{f.pedido.value=tr.dataset.pvPick;mostrar();f.p7.focus()});
    // cliente com um pedido só: já preenche o pedido e mostra A PROG. P7/P4
    if(lista.length===1&&!f.pedido.value.trim()){f.pedido.value=lista[0].pedido;mostrar()}
    else caixas(tot.p7,tot.p4,'<b>'+esc(curto(lista[0].cliente))+'</b>: '+lista.length+' pedidos — a programar P7 <b>'+fmt(tot.p7)+'</b> · P4 <b>'+fmt(tot.p4)+'</b> kg (soma do cliente). Clique no pedido abaixo para lançar.')};
   let ultCli=null;f.cliente.addEventListener('input',()=>{if(f.cliente.value===ultCli)return;ultCli=f.cliente.value;porCli()});
   f.pedido.addEventListener('input',mostrar);f.pedido.addEventListener('change',mostrar)}
  if(host.querySelector('#pv-add'))host.querySelector('#pv-add').onsubmit=e=>{e.preventDefault();const f=e.target.elements,p7=Number(f.p7.value||0),p4=Number(f.p4.value||0);
   if(p7<0||p4<0||p7+p4<=0){u.show('Informe o kg em P7 e/ou P4.');return}
   if(f.faturarEm.value&&!anoOk(f.faturarEm.value)){u.show('Ano da data "Faturar em" inválido ('+f.faturarEm.value.slice(0,4)+'). Digite o ano completo, ex.: 2026.');return}
   D.programacao.push({dia:f.dia.value,pedido:f.pedido.value.trim(),p7,p4,turno:f.turno.value,...(f.faturarEm.value?{faturarEm:f.faturarEm.value}:{})});again()};
  host.querySelectorAll('[data-pv-pint]').forEach(i=>i.onchange=()=>{if(i.dataset.feito)return;i.dataset.feito='1';const v=i.value.trim(),k=i.dataset.pvPint,c=k.lastIndexOf('|'),key=k.slice(0,c),dt=k.slice(c+1);
   if(v===''){if(D.pinturaManual[key]){delete D.pinturaManual[key][dt];if(!Object.keys(D.pinturaManual[key]).length)delete D.pinturaManual[key]}}
   else{const n=Number(v);if(!(n>=0)||n>100000){delete i.dataset.feito;u.show('Informe um kg entre 0 e 100.000.');return}(D.pinturaManual[key]??={})[dt]=Math.round(n)}
   abertoPint=true;again()});
  host.querySelectorAll('[data-pv-prem]').forEach(b=>b.onclick=()=>{const k=b.dataset.pvPrem;if(!D.pinturaRemovidas.includes(k))D.pinturaRemovidas.push(k);delete D.pinturaManual[k];abertoPint=true;again()});
  host.querySelectorAll('[data-pv-pvolta]').forEach(b=>b.onclick=()=>{D.pinturaRemovidas=D.pinturaRemovidas.filter(x=>x!==b.dataset.pvPvolta);abertoPint=true;again()});
  // ordem da fila: grava a sequência inteira que está na tela, com a linha movida para a nova posição
  const moverPint=(de,para)=>{const ks=(pf?.rows||[]).map(x=>x.key);if(de<0||de>=ks.length)return;para=Math.max(0,Math.min(ks.length-1,para));if(para===de)return;
   const [k]=ks.splice(de,1);ks.splice(para,0,k);D.pinturaOrdem=ks;abertoPint=true;again()};
  host.querySelectorAll('[data-pv-pmov]').forEach(b=>b.onclick=()=>{const [i,dl]=b.dataset.pvPmov.split('|').map(Number);moverPint(i,i+dl)});
  host.querySelectorAll('[data-pv-ppos]').forEach(i=>i.onchange=()=>{if(i.dataset.feito)return;const n=Math.round(Number(i.value));if(!(n>=1)){i.value=Number(i.dataset.pvPpos)+1;return}i.dataset.feito='1';moverPint(Number(i.dataset.pvPpos),n-1)});
  host.querySelector('#pv-pint-oreset')?.addEventListener('click',()=>{D.pinturaOrdem=[];abertoPint=true;again()});
  host.querySelector('#pv-pint-reset')?.addEventListener('click',()=>{D.pinturaManual={};abertoPint=true;again()});
  host.querySelectorAll('[data-pv-g]').forEach(i=>i.onchange=()=>{const g=gruposOrig[Number(i.dataset.pvG)];if(!g||!i.value)return;
   if(!anoOk(i.value)){u.show('Ano da data inválido ('+i.value.slice(0,4)+'). Digite o ano completo, ex.: 2026.');return}
   for(const it of g.itens){if(it.chave!==undefined)D.faturarEmFila[it.chave]=i.value;else{const l=manual.programacao[it.ordem];if(l)l.faturarEm=i.value}}
   D.faturarEmFila['*|'+g.cliente]=i.value;
   abertoOrig=true;again()});
  host.querySelectorAll('[data-pv-gundo]').forEach(b=>b.onclick=()=>{const g=gruposOrig[Number(b.dataset.pvGundo)];if(!g)return;
   for(const it of g.itens){if(it.chave!==undefined)delete D.faturarEmFila[it.chave];else{const l=manual.programacao[it.ordem];if(l)delete l.faturarEm}}
   delete D.faturarEmFila['*|'+g.cliente];
   abertoOrig=true;again()});
  host.querySelectorAll('[data-pv-ret]').forEach(b=>b.onclick=()=>{const c=b.dataset.pvRet;if(!D.retirados.includes(c))D.retirados.push(c);again()});
  host.querySelectorAll('[data-pv-volta]').forEach(b=>b.onclick=()=>{D.retirados=D.retirados.filter(x=>x!==b.dataset.pvVolta);again()});
  host.querySelectorAll('[data-pv-tab]').forEach(b=>b.onclick=()=>{selDia=b.dataset.pvTab;host.innerHTML='<p id="cv-status" role="status"></p>';render(host,ctx,u,modo)});
  // executado × programado (dias que passaram) — 04/12/2026
  {const redes=()=>{host.innerHTML='<p id="cv-status" role="status"></p>';render(host,ctx,u,modo)};
   const cf=()=>{D.producaoConf??={};D.producaoConf[selDia]??={};return D.producaoConf[selDia]};
   const sel=host.querySelector('#ex-dest');if(sel)sel.onchange=()=>{exeDestino=sel.value;redes()};
   host.querySelectorAll('[data-ex-abre]').forEach(tr=>tr.onclick=e=>{if(e.target.closest('input,button,select'))return;const k=selDia+'|'+tr.dataset.exAbre;exeAbertos.has(k)?exeAbertos.delete(k):exeAbertos.add(k);redes()});
   host.querySelectorAll('[data-ex-aj]').forEach(i=>i.onchange=()=>{const c=cf();c.ajustes??={};const v=i.value.trim();if(v==='')delete c.ajustes[i.dataset.exAj];else{const n=Number(v);if(!(n>=0&&n<=200000)){u.show('Valor inválido.');return}c.ajustes[i.dataset.exAj]=Math.round(n)}again()});
   host.querySelectorAll('[data-ex-lev]').forEach(b=>b.onclick=()=>{const [ped,pr,kg]=b.dataset.exLev.split('|'),n=Number(kg);if(!exeDestino||!(n>=1))return;
    D.programacao.push({dia:exeDestino,pedido:ped,p7:pr==='P7'?n:0,p4:pr==='P4'?n:0});const c=cf();c.levado??={};c.levado[ped+'|'+pr]={dia:exeDestino,kg:n};again()});
   host.querySelectorAll('[data-ex-bx]').forEach(b=>b.onclick=()=>{const c=cf();c.baixa??={};c.baixa[b.dataset.exBx]=true;again()});
   host.querySelectorAll('[data-ex-disp]').forEach(b=>b.onclick=()=>{const c=cf();c.dispensado??={};c.dispensado[b.dataset.exDisp]=true;again()});
   host.querySelectorAll('[data-ex-undisp]').forEach(b=>b.onclick=()=>{const c=cf();if(c.dispensado)delete c.dispensado[b.dataset.exUndisp];again()});
   host.querySelectorAll('[data-ex-unbx]').forEach(b=>b.onclick=()=>{const c=cf();if(c.baixa)delete c.baixa[b.dataset.exUnbx];again()});
   host.querySelector('#ex-conf')?.addEventListener('click',()=>{const c=cf();c.conferido=true;c.em=new Date().toISOString();again()});
   host.querySelector('#ex-desconf')?.addEventListener('click',()=>{const c=cf();delete c.conferido;delete c.em;again()});}
  host.querySelectorAll('[data-pv-ed]').forEach(i=>i.onchange=()=>{const [o,f]=i.dataset.pvEd.split('|'),l=manual.programacao[Number(o)];if(!l)return;
   if(f==='faturarEm'&&i.value&&!anoOk(i.value)){u.show('Ano da data inválido ('+i.value.slice(0,4)+'). Digite o ano completo, ex.: 2026.');return}
   if(f==='turno'){l.turno=i.value}else if(f==='faturarEm'){if(i.value)l.faturarEm=i.value;else delete l.faturarEm}else l[f]=Math.max(0,Number(i.value)||0);
   if(!(Number(l.p7)+Number(l.p4)>0))D.programacao.splice(D.programacao.indexOf(l),1);again()});
  host.querySelectorAll('[data-pv-sug]').forEach(b=>b.onclick=()=>{const [pr,ped,kgv,tur]=b.dataset.pvSug.split('|');D.programacao.push({dia:selDia,turno:tur||'Dia',pedido:ped,p7:pr==='P7'?Number(kgv):0,p4:pr==='P4'?Number(kgv):0});again()});
  host.querySelectorAll('[data-pv-del]').forEach(b=>b.onclick=()=>{const l=manual.programacao[Number(b.dataset.pvDel)];D.programacao.splice(D.programacao.indexOf(l),1);again()});
  host.querySelectorAll('[data-pv-prio]').forEach(i=>i.onchange=()=>{const v=Number(i.value);if(v>0)D.prioridadeFila[i.dataset.pvPrio]=v;else delete D.prioridadeFila[i.dataset.pvPrio];again()});
  host.querySelectorAll('[data-pv-fat]').forEach(i=>i.onchange=()=>{if(i.value&&!anoOk(i.value)){u.show('Ano da data inválido ('+i.value.slice(0,4)+'). Digite o ano completo, ex.: 2026.');return}if(i.value)D.faturarEmFila[i.dataset.pvFat]=i.value;else delete D.faturarEmFila[i.dataset.pvFat];again()});
  (host.querySelector('#pv-cfg')||{}).onsubmit=e=>{e.preventDefault();const f=e.target.elements,lines=s=>s.split('\n').map(x=>x.trim()).filter(Boolean);
   D.agrupados=lines(f.agrupados.value);D.prioridadePintura=lines(f.prioridade.value);
   const fora={};for(const l of lines(f.fora.value)){const [p,...c]=l.split(';');if(/^\d+$/.test(p.trim())&&c.join(';').trim())fora[p.trim()]=c.join(';').trim()}D.foraCarteira=fora;
   if(f.ultimo.value)D.ultimoDiaFaturamento=f.ultimo.value;again()};
  (host.querySelector('#pv-xlsx')||{}).onchange=async e=>{const f=e.target.files[0];if(!f)return;u.show('Lendo a planilha…',true);
   try{const x=await importarPlanilha(f,d);Object.assign(draft,x.manual);dirty=true;guardar();D.previsto={...(D.previsto||{}),...x.previsto};D.previstoPlanilha=Object.keys(x.previsto).filter(k=>!x.manual.ultimoDiaFaturamento||k<=x.manual.ultimoDiaFaturamento).sort();D.pedidosDia={...(D.pedidosDia||{}),...x.pedidosDia};dirty=true;host.innerHTML='<p id="cv-status" role="status"></p>';render(host,ctx,u,modo);u.show('Planilha importada: '+x.manual.programacao.length+' linhas de programação, previsto de '+Object.keys(x.previsto).length+' dias (hoje e dias passados ficam congelados como na planilha) e '+Object.keys(x.manual.faturarEmFila).length+' datas manuais das filas.'+(x.semPar.length?' Guardadas pelo nome do cliente (sem fila igual hoje): '+x.semPar.join(', ')+'.':'')+' Confira e use SALVAR E PUBLICAR.',true)}
   catch(err){u.show('Não foi possível importar: '+err.message)}};
  host.querySelector('#pv-reset').onclick=()=>{draft=null;draftBase=null;dirty=false;limparGuardado();host.innerHTML='<p id="cv-status" role="status"></p>';render(host,ctx,u,modo)};
  const salvar=async()=>{const obs=(host.querySelector('#pv-obs')?.value||'').trim()||('Edição no site às '+hhmm(Date.now()));
   {const pub0=(d._gestao?.previa?.programacao||[]).filter(x=>x.dia>=hoje),novas=D.programacao.filter(x=>x.dia>=hoje),perdidas=pub0.length-novas.length;
    if(perdidas>=5&&!confirm('Atenção: esta gravação remove '+perdidas+' linha(s) de programação de hoje em diante ('+pub0.length+' publicadas, '+novas.length+' agora). Deseja gravar mesmo assim?'))return}
   const fixo=new Set(D.previstoPlanilha||[]);
   const prev={};for(const [k,v]of Object.entries(D.previsto||{}))if((k<=hoje||fixo.has(k))&&k>=soma(s1,-35))prev[k]=v;
   const hojeNovo=!!input.hojeConciliacao;
   for(const x of r.dias)if((!fixo.has(x.data)||(x.data===hoje&&hojeNovo))&&(x.data>hoje||(x.data===hoje&&(hojeNovo||!(prev[hoje]||[]).length)))&&x.data<=soma(s1,25))prev[x.data]=porCliente(x.faturamentoItens).map(i=>({cliente:i.cliente,kg:Math.round(i.kg)}));
   // por pedido: alimenta o quadro "faturamento do dia" de MATERIAIS FATURADOS
   const ped={};for(const [k,v]of Object.entries(D.pedidosDia||{}))if((k<=hoje||fixo.has(k))&&k>=soma(s1,-35))ped[k]=v;
   for(const x of r.dias)if((!fixo.has(x.data)||(x.data===hoje&&hojeNovo))&&(x.data>hoje||(x.data===hoje&&(hojeNovo||!(ped[hoje]||[]).length)))&&x.data<=soma(s1,25)){const a=porPedido(x.faturamentoItens);if(a.length)ped[x.data]=a}
   const body={action:'previa',previa:{...structuredClone(draft),previsto:prev,pedidosDia:ped},...(draftBase?{base:structuredClone(draftBase)}:{}),obs};const ok=await save(body);if(ok){draft=null;draftBase=null;draftOf=null;dirty=false;savedAt=Date.now();limparGuardado();novaPubAviso=false;if(window.centralMenu?.loaded)window.centralMenu.loaded();else{host.innerHTML='<p id="cv-status" role="status"></p>';render(host,ctx,u,modo)}}};
  if(owner){host.querySelector('#pv-save').onclick=salvar;host.querySelector('#pv-save-top').onclick=salvar}
 }
 /* Validação da gravação (usada por centralViews.action). */
 function validar(p){
  if(!p||typeof p!=='object')throw Error('Prévia inválida.');
  const okDate=s=>/^20[2-9]\d-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T00:00:00Z'));
  if(!Array.isArray(p.programacao)||p.programacao.length>2000)throw Error('Programação inválida.');
  const prog=p.programacao.map(x=>{
   const p7=Number(x.p7||0),p4=Number(x.p4||0);
   if(!okDate(x.dia)||!/^\d+$/.test(String(x.pedido))||!(p7>=0)||!(p4>=0)||p7+p4<=0)throw Error('Linha da programação inválida (pedido '+x.pedido+').');
   const w=new Date(x.dia+'T12:00:00Z').getUTCDay();if((w===0||w===6)&&!(P?.DIAS_EXTRA||[]).includes(x.dia))throw Error('Programação em fim de semana (pedido '+x.pedido+').');
   return {dia:x.dia,pedido:String(x.pedido),p7,p4,...(x.turno==='Dia'||x.turno==='Noite'?{turno:x.turno}:{}),...(x.faturarEm&&okDate(x.faturarEm)?{faturarEm:x.faturarEm}:{})}});
  const list=a=>(Array.isArray(a)?a:[]).map(x=>String(x).trim()).filter(Boolean).slice(0,100);
  const fora={};for(const [k,v]of Object.entries(p.foraCarteira||{}))if(/^\d+$/.test(k)&&String(v).trim())fora[k]=String(v).trim();
  const prio={};for(const [k,v]of Object.entries(p.prioridadeFila||{}))if(Number.isInteger(Number(v))&&Number(v)>0)prio[k]=Number(v);
  const fat={};for(const [k,v]of Object.entries(p.faturarEmFila||{}))if(okDate(v))fat[k]=v;
  if(p.ultimoDiaFaturamento&&!okDate(p.ultimoDiaFaturamento))throw Error('Último dia de faturamento inválido.');
  const previsto={};for(const [k,v]of Object.entries(p.previsto||{}).slice(0,80))if(okDate(k)&&Array.isArray(v))previsto[k]=v.slice(0,200).map(x=>({cliente:String(x.cliente||'').slice(0,120),kg:Number(x.kg)||0})).filter(x=>x.kg>0);
  const pedidosDia={};for(const [k,v]of Object.entries(p.pedidosDia||{}).slice(0,80))if(okDate(k)&&Array.isArray(v))pedidosDia[k]=v.slice(0,300).map(x=>({pedido:/^\d+$/.test(String(x.pedido||''))?String(x.pedido):'',cliente:String(x.cliente||'').slice(0,120),kg:Number(x.kg)||0,origem:String(x.origem||'').slice(0,40)})).filter(x=>x.kg>0);
  const previstoPlanilha=(Array.isArray(p.previstoPlanilha)?p.previstoPlanilha:[]).filter(okDate).slice(0,60);
  // 27/11/2026: ajustes manuais da FILA DA PINTURA ({'CLIENTE|COR':{'AAAA-MM-DD':kg}})
  const pinturaManual={};let nPm=0;
  for(const [k,v]of Object.entries(p.pinturaManual||{})){if(nPm>=400)break;const key=String(k).slice(0,160);if(!key.includes('|')||!v||typeof v!=='object')continue;
   const o={};for(const [dt,kg]of Object.entries(v).slice(0,80)){const n=Number(kg);if(okDate(dt)&&n>=0&&n<=100000)o[dt]=Math.round(n)}
   if(Object.keys(o).length){pinturaManual[key]=o;nPm++}}
  const pinturaRemovidas=(Array.isArray(p.pinturaRemovidas)?p.pinturaRemovidas:[]).map(x=>String(x).slice(0,160)).filter(x=>x.includes('|')).slice(0,200);
  const pinturaOrdem=[...new Set((Array.isArray(p.pinturaOrdem)?p.pinturaOrdem:[]).map(x=>String(x).slice(0,160)).filter(x=>x.includes('|')))].slice(0,400);
  // 04/12/2026: conferência do executado × programado ({'AAAA-MM-DD':{conferido,em,ajustes,levado,baixa,dispensado}})
  const producaoConf={};{const okKey=k=>/^\d+\|P[74]$/.test(k);
   for(const [dia,v]of Object.entries(p.producaoConf||{}).sort().slice(-60)){if(!okDate(dia)||!v||typeof v!=='object')continue;const o={};
    if(v.conferido===true){o.conferido=true;if(typeof v.em==='string')o.em=v.em.slice(0,30)}
    const aj={};for(const [k,kg]of Object.entries(v.ajustes||{}))if(okKey(k)&&Number(kg)>=0&&Number(kg)<=200000)aj[k]=Math.round(Number(kg));if(Object.keys(aj).length)o.ajustes=aj;
    const lv={};for(const [k,x]of Object.entries(v.levado||{}))if(okKey(k)&&x&&okDate(x.dia)&&Number(x.kg)>0)lv[k]={dia:x.dia,kg:Math.round(Number(x.kg))};if(Object.keys(lv).length)o.levado=lv;
    const bx={};for(const [k,x]of Object.entries(v.baixa||{}))if(okKey(k)&&x===true)bx[k]=true;if(Object.keys(bx).length)o.baixa=bx;
    const ds={};for(const [k,x]of Object.entries(v.dispensado||{}))if(/^\d+\|P[74]\|(Dia|Noite)$/.test(k)&&x===true)ds[k]=true;if(Object.keys(ds).length)o.dispensado=ds;
    if(Object.keys(o).length)producaoConf[dia]=o}}
  // lista de prioridades de dezembro editada no site (03/12/2026)
  let planoDez;
  if(p.planoDez&&typeof p.planoDez==='object'){const okSem=x=>/^\d{4}-\d{2}-\d{2}$/.test(String(x));
   const lista=(Array.isArray(p.planoDez.lista)?p.planoDez.lista:[]).slice(0,400).filter(x=>Array.isArray(x)&&/^\d+$/.test(String(x[0]))&&okSem(x[1])).map(x=>[String(x[0]),String(x[1]),Math.max(0,Number(x[2])||0),Math.max(0,Number(x[3])||0),String(x[4]||'').slice(0,120)]);
   const removidos=(Array.isArray(p.planoDez.removidos)?p.planoDez.removidos:[]).map(String).filter(x=>/^\d+$/.test(x)).slice(0,400);
   planoDez={lista,removidos}}
  return {...(planoDez?{planoDez}:{}),...(Object.keys(producaoConf).length?{producaoConf}:{}),pinturaManual,pinturaRemovidas,pinturaOrdem,previsto,pedidosDia,previstoPlanilha,programacao:prog,agrupados:list(p.agrupados),retirados:list(p.retirados),prioridadePintura:list(p.prioridadePintura),foraCarteira:fora,prioridadeFila:prio,faturarEmFila:fat,...(p.ultimoDiaFaturamento?{ultimoDiaFaturamento:p.ultimoDiaFaturamento}:{})};
 }
 /* 09/12/2026: mescla da gravação. base = publicação quando esta tela começou a editar; mine = tela;
    atual = publicação online agora. Só o que esta tela mudou desde a base vai por cima do online,
    assim uma tela antiga (outra aba, outro PC, rascunho recuperado) não apaga o que outra tela salvou. */
 function mesclar(base,mine,atual){
  base=base||{};mine=mine||{};atual=atual||{};
  const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const canon=x=>Array.isArray(x)?'['+x.map(canon).join(',')+']':isObj(x)?'{'+Object.keys(x).filter(k=>x[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x===undefined?null:x);
  const eq=(a,b)=>canon(a)===canon(b);
  const out=structuredClone(atual);
  // previsto e pedidos por dia são recalculados pela tela na hora de salvar
  for(const k of ['previsto','pedidosDia'])if(k in mine)out[k]=structuredClone(mine[k]);
  // linhas da programação: online − o que esta tela tirou + o que esta tela acrescentou (por contagem)
  {const chave=x=>[x.dia,String(x.pedido),Number(x.p7||0),Number(x.p4||0),x.turno||'',x.faturarEm||''].join('|');
   const cont=a=>{const m=new Map();for(const x of a)m.set(chave(x),(m.get(chave(x))||0)+1);return m};
   const B=Array.isArray(base.programacao)?base.programacao:[],M=Array.isArray(mine.programacao)?mine.programacao:[],A=Array.isArray(atual.programacao)?atual.programacao:[];
   const cb=cont(B),cm=cont(M),tirar=new Map(),por=new Map();
   for(const [k,n]of cb){const m=cm.get(k)||0;if(n>m)tirar.set(k,n-m)}
   for(const [k,n]of cm){const b=cb.get(k)||0;if(n>b)por.set(k,n-b)}
   const res=[];for(const x of A){const k=chave(x),t=tirar.get(k)||0;if(t>0){tirar.set(k,t-1);continue}res.push(structuredClone(x))}
   const acrescentar=[];for(let i=M.length-1;i>=0;i--){const k=chave(M[i]),n=por.get(k)||0;if(n>0){por.set(k,n-1);acrescentar.unshift(structuredClone(M[i]))}}
   out.programacao=res.concat(acrescentar)}
  // objetos simples: mescla chave a chave (em profundidade); listas e planoDez vão inteiros se mudaram
  const aplicar=(alvo,b,m)=>{
   for(const k of new Set([...Object.keys(b||{}),...Object.keys(m||{})])){
    const bv=b?.[k],mv=m?.[k];if(eq(bv,mv))continue;
    if(mv===undefined){delete alvo[k];continue}
    if(isObj(mv)&&isObj(bv)&&isObj(alvo[k]))aplicar(alvo[k],bv,mv);else alvo[k]=structuredClone(mv)}};
  for(const k of new Set([...Object.keys(base),...Object.keys(mine)])){
   if(k==='previsto'||k==='pedidosDia'||k==='programacao')continue;
   const bv=base[k],mv=mine[k];
   if(eq(bv,mv)){if(out[k]===undefined&&mv!==undefined)out[k]=structuredClone(mv);continue}
   if(mv===undefined){delete out[k];continue}
   if(k!=='planoDez'&&isObj(mv)&&isObj(bv)&&isObj(out[k]))aplicar(out[k],bv,mv);else out[k]=structuredClone(mv)}
  return out;
 }
 window.previaView={render,validar,mesclar};
})();
