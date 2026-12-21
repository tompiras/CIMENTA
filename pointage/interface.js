'use strict'
const el=id=>document.getElementById(id), modal=el('modal'), screenArea=el('screen')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'})
const shift=(day,n)=>new Date(Date.parse(day+'T12:00Z')+86400000*n).toISOString().slice(0,10)
const dateLabel=(d,options={weekday:'long',day:'numeric',month:'long'})=>new Date(d+'T12:00Z').toLocaleDateString('fr-FR',{...options,timeZone:'UTC'})
const clock=t=>t?.slice(0,5)||'', mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5))
const net=x=>mins(x.fin)-mins(x.debut)-Number(x.pause_min)
const duration=m=>Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')
const euros=n=>Number(n).toLocaleString('fr-FR',{style:'currency',currency:'EUR'})
const sum=(list,fn)=>list.reduce((v,r)=>v+fn(r),0)
const units={heure:'Heure',jour:'Journée',demi:'Demi-journée',quart:'Quart de journée',mission:'Forfait'}
const group=(items,key)=>{const map=new Map();for(const x of items){const k=key(x);if(!map.has(k))map.set(k,[]);map.get(k).push(x)}return [...map.values()]}
const valid=(h,d)=>h.actif&&!h.revoque_le&&h.du<=d&&(!h.au||d<=h.au)
const csvCell=v=>{let s=String(v??'');return '"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'}
function saveFile(blob,name){
 const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function exportRows(list,name){
 const rows=[['Prestataire','Société','Chantier','Rapprochement','Date','Début','Fin','Pause (min)','Minutes nettes','Unité','Tarif HT','Montant HT']]
 for(const r of list)rows.push([name,r.societe_nom,r.chantier_code+' '+r.chantier_libelle,r.rapprochee?'Déjà rapproché':'Non rapproché',r.jour,clock(r.debut),clock(r.fin),r.pause_min,r.minutes_nettes,units[r.unite],...[r.tarif_ht,r.montant_ht].map(x=>Number(x).toFixed(2).replace('.',','))])
 saveFile(new Blob(['\ufeff'+rows.map(a=>a.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),('Relevé '+list[0].mois.slice(0,7)+' '+name+' '+list[0].societe_nom+'.csv').replace(/[\\/:]/g,' '))
}
function message(e){
 return e.friendly||({'23P01':'Ce créneau recoupe une autre intervention.',40001:'Cette ligne a changé. Actualisez avant de continuer.',42501:'Accès refusé. Vérifiez votre habilitation.',23514:'Vérifiez la période, le tarif et la durée.',23505:'Cette référence existe déjà.',P0002:'Élément indisponible.',PGRST116:'La ligne a changé. Actualisez la page.'})[e.code]||'Opération impossible. Vérifiez votre connexion et actualisez avant de réessayer.'
}
const fail=friendly=>{throw {friendly}}
let noticeTimer
function notice(text){clearTimeout(noticeTimer);el('notice').textContent=text;if(text)noticeTimer=setTimeout(()=>el('notice').textContent='',5000)}
function icon(name){
 const paths={
 flag:'M5 21V4q4-2 7 0t8 0v10q-4 2-8 0t-7 0',stack:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',wallet:'M20 8H5a2 2 0 0 1 0-4h13v4M3 6v13q0 1 2 1h15V8m0 4h-6v4h6',
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18M8 15h2m4 0h2',
 clock:'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',
 file:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h4',
 users:'M8 4a3.5 3.5 0 1 0 .01 0M2 20v-2a6 5 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m1 3q5 0 5 6',
 check:'M4 13l5 5L20 6',pin:'M12 22S4.5 14.5 4.5 10a7.5 7.5 0 0 1 15 0c0 4.5-7.5 12-7.5 12M12 7a3 3 0 1 0 .01 0',
 arrow:'M4 12h16m-7-7 7 7-7 7',more:'M6 12h.2M12 12h.2M18 12h.2',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
 magic:'M10 3q.7 9 8 10-7.3.8-8 9Q9 14 2 13q7-1 8-10M19 2v6m-3-3h6',
 add:'M5 12h14M12 5v14',down:'M6 9l6 6 6-6',close:'M6 6l12 12M18 6 6 18'
 }
 return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='more'?3.2:1.65}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
}
function dialogForm(title,body,ok,submit){
 el('issue').textContent=''
 el('panel').innerHTML=`<div class="row"><h2>${esc(title)}</h2><button class="plain" id="cancel" aria-label="Fermer">${icon("close")}</button></div><form id="action">${body}<button class="primary wide">${esc(ok)}</button></form>`
 modal.showModal();el('cancel').onclick=()=>modal.close()
 el('action').onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget,btn=f.querySelector('button.primary');if(btn.disabled)return;btn.disabled=true
  try{const after=await submit(Object.fromEntries(new FormData(f)),e.submitter?.value);modal.close();if(typeof after==='function')after()}catch(err){el('issue').textContent=message(err)}finally{btn.disabled=false}
 }
}
modal.onclose=()=>{if(!modal.open)el('panel').replaceChildren()}
function startUI(api,me){
 let expanded=false
 function zoom(){
  expanded=!expanded;render()
  screenArea.querySelector('.zoom')?.focus({preventScroll:true})
  window.scrollTo(0,0)
 }
 const escapeAgenda=e=>{if(e.key==='Escape'&&expanded&&!modal.open&&!selected&&view===0)zoom()}
 document.addEventListener('keydown',escapeAgenda)
 const toggle=()=>control(expanded?'Réduire l’agenda':'Agrandir l’agenda',zoom,'zoom',icon('calendar')+'Agenda '+(expanded?'↙':'↗'))
 const cimenta=h=>company(h).trim().toUpperCase()==='CIMENTA CONSTRUCTION'
 const validated=()=>'<details class="paper approved"><summary>Chantiers validés · '+d.chantiers.filter(c=>c.actif&&c.valide).length+'</summary>'+d.chantiers.filter(c=>c.actif&&c.valide).map(c=>'<p>'+esc(c.code)+' · '+esc(c.libelle)+'<small>'+esc(c.adresse)+'</small></p>').join('')+'</details>'
 let d,view=0,day=today(),month=day.slice(0,7),chef='',actions=[],serial=0,stopped=false,pending=false
 const admin=me.role==='admin',tabs=admin?['Pilotage','Validation','Relevés','Accès']:['Planning','Mes heures','Relevés']
 const control=(label,fn,cls,content)=>`<button aria-label="${esc(label)}" class="${cls}" data-n="${actions.push(fn)-1}">${content}</button>`
 const btn=(title,fn,cls='')=>`<button class="${cls}" data-n="${actions.push(fn)-1}">${esc(title)}</button>`
 const opts=(pairs,val)=>pairs.map(([v,t])=>`<option value="${esc(v)}" ${v===val?'selected':''}>${esc(t)}</option>`).join('')
 const person=id=>{let p=d.profils.find(x=>x.user_id===id);return p?[p.prenom,p.nom].join(' ').trim()||p.email:'Intervenant'}
 const site=h=>d.chantiers.find(c=>c.id===h?.chantier_id)
 const company=h=>d.societes.find(c=>c.id===h?.societe_id)?.nom||'Société indisponible'
 const access=x=>d.habilitations.find(h=>h.id===x.habilitation_id)
 const title=h=>site(h)?.libelle||'Affectation terminée'
 const state=x=>d.validations.find(v=>v.declaration_id===x.id)
 const matches=x=>!chef||x.chef_id===chef
 const available=(h,date)=>valid(h,date)&&site(h)?.actif
 const stat=(l,v)=>`<div><small>${l}</small><div class="big">${esc(v)}</div></div>`
 const empty=t=>`<p class="empty">${t}</p>`
 async function refresh(force=false){
  if(stopped)return
  const i=++serial
  try{
   const next=await api.load()
   if(stopped||i!==serial)return
   if(!next.profils.some(p=>p.user_id===me.user_id&&p.actif&&p.role===me.role)){api.exit();return}
   if(modal.open&&!force){
    if(el('action')?.querySelector('.primary:disabled')){pending=true;return}
    if(JSON.stringify([d.habilitations,d.profils,d.chantiers,d.tarifs,d.planning])===JSON.stringify([next.habilitations,next.profils,next.chantiers,next.tarifs,next.planning])){pending=true;return}
    modal.close();notice('Accès ou planning modifié. Vérifiez les nouvelles données.')
   }
   pending=false;d=next;render()
  }catch(e){if(i===serial&&!stopped){
    pending=false;modal.close();screenArea.innerHTML='<button id="retry">Actualiser</button>'
    el('retry').onclick=()=>refresh(true);notice(message(e));d=null
   }}
 }
 modal.addEventListener('close',()=>{if(pending&&!stopped)refresh()})
 async function change(op,data){
  const res=await api.write(op,data)
  if(op==='planning_publier')await sendAlerts(data.p_ids,data.p_versions,'publie')
  await refresh(true)
  if(d&&op!=='planning_marquer'&&op!=='planning_publier')notice(res?.statut==='bloquee'?'Rapprochement bloqué · '+res.motif:op==='rapprocher'?'Facture rapprochée. Aucun paiement effectué.':'Enregistré.')
 }
 function reason(label,op,args){
  dialogForm(label,'<label>Motif<textarea name="motif" maxlength="500" required></textarea></label>','Confirmer',v=>{
   if(!v.motif.trim())fail('Indiquez le motif.')
   return change(op,{...args,[op==='planning_marquer'?'p_note':'p_motif']:v.motif.trim()})
  })
 }
 function assist(){
  const sample=(d.planning.find(x=>x.jour===day&&x.etat==='publie')||{})
  const example=(site(access(sample))?.libelle||d.chantiers[0]?.libelle||'Mon chantier')+' de 8 h à midi, 20 min de pause'
  dialogForm('Saisie assistée',`<p class="hint">Écrivez ou dictez avec le micro du clavier. Indiquez un seul chantier et un créneau.</p><label>Votre journée<textarea autofocus required name="speech" rows="4" maxlength="400" placeholder="${esc(example)}"></textarea></label><small>Analyse locale · Rien ne sera transmis avant votre confirmation.</small>`,'Préparer le pointage',v=>{
   const proposal=interpret(v.speech,d.chantiers,day)
   if(!proposal.site){
    const planned=d.planning.filter(x=>x.jour===proposal.date&&x.arrivee&&x.fin_prevue&&x.etat==='publie'&&clock(x.arrivee)===proposal.debut&&clock(x.fin_prevue)===proposal.fin)
    if(planned.length===1&&/^((de|a|hier|aujourd hui|arrivee?|debut|j ai commence) )*[0-9]/.test(normal(v.speech))){
     proposal.suggest=site(access(planned[0]))?.id
    }
   }
   if(proposal.date>today())fail('Choisissez une journée passée ou aujourd’hui.')
   if(!d.habilitations.some(h=>available(h,proposal.date)))fail('Aucune habilitation ouverte ce jour.')
   setTimeout(()=>declare(null,null,proposal),0)
  })
 }
 function declare(old,plan,proposal){
  const date=proposal?.date||old?.jour||plan?.jour||(day<=today()?day:today()),initial=old?.habilitation_id||plan?.habilitation_id
  dialogForm(old?'Modifier mes heures':proposal?'Vérifier la saisie':'Mes heures',`<details id="assignment" open><summary id="assignment-title">Chantier et société</summary>
   <label>Jour<input id="jour" name="jour" type="date" value="${date}" max="${today()}" required></label>
   <label>Chantier<select id="chantier" required></select></label><label>Société à facturer<select id="payer" name="habilitation_id" required></select></label>
   <label>Unité convenue<select id="unit" name="unite" required></select></label></details>
   <div class="grid times"><label>Arrivée<input type="time" name="debut" value="${clock(proposal?.debut||old?.debut||plan?.arrivee)}" required></label><label>Départ<input type="time" name="fin" value="${clock(proposal?.fin||old?.fin||plan?.fin_prevue)}" required></label></div>
   <div class="row pauses"><label for="pause">Pause (min)</label><div>${[0,15,30,60].map(n=>'<button type="button" data-pause="'+n+'">'+n+'</button>').join('')}<input id="pause" inputmode="numeric" type="number" min="0" name="pause_min" required value="${proposal?.pause_min||old?.pause_min||0}"></div></div>
   <details class="note" ${old?.note?'open':''}><summary>Ajouter une note</summary><textarea maxlength="500" name="note" aria-label="Note">${esc(old?.note)}</textarea></details>
   <div class="row duration"><span>Temps travaillé</span><strong id="hours"></strong></div>`,'Soumettre les heures',async v=>{
    v.pause_min=Number(v.pause_min)
    if(!v.habilitation_id||!v.unite||!Number.isFinite(net(v))||net(v)<=0||v.jour>today())fail('Vérifiez les heures, la pause et le chantier.')
    if(d.declarations.some(x=>x.id!==old?.id&&x.jour===v.jour&&v.debut<clock(x.fin)&&clock(x.debut)<v.fin))fail('Ce créneau recoupe une intervention, même si la société est différente.')
    const linked=d.planning.filter(x=>x.jour===v.jour&&x.habilitation_id===v.habilitation_id&&x.etat==='publie'&&x.arrivee&&x.fin_prevue&&v.debut>=clock(x.arrivee)&&v.fin<=clock(x.fin_prevue))
    v.planning_id=v.jour===date&&initial===v.habilitation_id?(plan?.id||old?.planning_id||null):linked.length===1?linked[0].id:null
    const planned=d.planning.find(p=>p.id===v.planning_id)
    if(v.unite==='mission'&&!planned)fail('Ouvrez la mission publiée pour déclarer son forfait.')
    if(planned?.reponse==='refuse')fail('Cette mission a été refusée.')
    if(planned&&!planned.reponse)fail('Acceptez la mission avant de pointer.')
    if(planned?.unite_prevue&&planned.unite_prevue!==v.unite)fail('Choisissez la rémunération prévue sur la mission.')
    if(v.unite==='mission'&&d.declarations.some(r=>r.id!==old?.id&&r.planning_id===v.planning_id))fail('Forfait déjà déclaré pour cette mission.')
    await change('declarer',{values:v,id:old?.id,version:old?.version})
    selected='';month=v.jour.slice(0,7);day=v.jour;view=1;render();notice(duration(net(v))+' envoyées pour validation')
   })
  const eligible=()=>d.habilitations.filter(h=>h.chef_id===me.user_id&&available(h,el('jour').value))
  const unitsList=()=>{const fixed=plan||d.planning.find(x=>x.id===old?.planning_id);const allowed=d.tarifs.filter(t=>t.habilitation_id===el('payer').value&&(!fixed?.unite_prevue||fixed.habilitation_id!==t.habilitation_id||fixed.unite_prevue===t.unite));el('unit').innerHTML=(allowed.length>1?'<option value="">Choisir l’unité</option>':'')+opts(allowed.map(t=>[t.unite,units[t.unite]+' · '+euros(fixed?.habilitation_id===t.habilitation_id?(fixed.prix_mission??t.montant_ht):t.montant_ht)+' HT']),old?.unite)||'<option value="">Aucun tarif convenu</option>'}
  const pay=()=>{let hs=eligible().filter(x=>x.chantier_id===el('chantier').value)
   el('payer').innerHTML=(hs.length>1?'<option value="">Choisir la société</option>':'')+opts(hs.map(h=>[h.id,company(h)]),hs.some(h=>h.id===initial)?initial:hs.find(cimenta)?.id);unitsList()}
  const sites=()=>{const hs=eligible();const picked=proposal?.site||hs.find(h=>h.id===initial)?.chantier_id
   el('chantier').innerHTML=(hs.length?'<option value="">Choisir le chantier</option>':'<option value="">Aucun chantier autorisé</option>')+opts(group(hs,x=>x.chantier_id).map(([h])=>[h.chantier_id,title(h)]),picked);pay()}
  el('jour').onchange=sites;el('chantier').onchange=pay;el('payer').onchange=unitsList;sites()
  const f=el('action'),assignment=el('assignment')
  function caption(){
   const h=d.habilitations.find(x=>x.id===el('payer').value)
   el('assignment-title').innerHTML=h?`<span><b>${esc(title(h))}</b><small>${esc(company(h))}</small><small>${el('jour').value?dateLabel(el('jour').value):'Jour à préciser'} · ${esc(el('unit').selectedOptions[0]?.textContent)}</small></span>${icon('down')}`:'Choisir le chantier et la société'
   if(!h||!el('unit').value)assignment.open=true
  }
  caption()
  if(el('unit').value&&el('payer').value)assignment.open=false
  if(proposal?.suggest){
    const suggestion=eligible().find(h=>h.chantier_id===proposal.suggest)
    if(suggestion){
     const b=document.createElement('button');b.type='button';b.className='wide'
     b.textContent='Selon le planning · '+title(suggestion)
     b.onclick=()=>{el('chantier').value=proposal.suggest;pay();caption();b.remove()}
     el('chantier').parentElement.after(b)
    }
  }
  f.onchange=caption
  f.addEventListener('invalid',e=>{if(assignment.contains(e.target))assignment.open=true},true)
  f.oninput=()=>{
   const n=net(Object.fromEntries(new FormData(f)))
   el('hours').textContent=n>0?duration(n):'À préciser'
   for(const b of f.querySelectorAll('[data-pause]'))b.classList.toggle('on',b.dataset.pause===el('pause').value)
  }
  f.querySelectorAll('[data-pause]').forEach(b=>b.onclick=()=>{el('pause').value=b.dataset.pause;f.oninput()})
  f.oninput()

 }
 function locationOf(x){
  const found=/^Adresse : ([^\n]+)\n/.exec(x.taches)
  return {address:found?.[1]||site(access(x))?.adresse||'',task:x.taches.slice(found?.[0].length||0)}
 }
 const fractions={jour:1,demi:2,quart:4}
 const gridOptions=()=>(d.grille||[]).map(r=>[r.prix,'Cat. '+r.id+' · '+r.libelle+' · '+r.prix+' €/j'])
 async function sendAlerts(ids,versions,etat){
  const messages=await Promise.allSettled(ids.map((id,i)=>api.notify?.(id,versions[i],etat)))
  const failed=messages.filter(r=>!r.value).length
  notice((etat==='publie'?'Publication effectuée. ':'Mission supprimée. ')+(failed?failed+' notification(s) e-mail non confirmée(s). Vérifiez avec l’équipe.':'Notification transmise au service e-mail.'))
 }
 function createMission(){
  const people=d.profils.filter(p=>p.role==='chef'&&p.actif)
  dialogForm('Nouvelle mission',`
   <details id="assistMission"><summary>Préparer à partir d’une phrase</summary>
   <textarea rows="3" maxlength="600" id="instruction" aria-label="Consigne" placeholder="Demain, Alex au chantier de 8 h à 17 h, livraison, forfait 150 €"></textarea>
   <button type="button" class="wide" id="suggest">Préremplir la mission</button>
   <small id="suggestion" role="status">Écrivez ou utilisez la dictée du clavier. Analyse sur cet appareil.</small></details>
   ${models('tache').length?'<label>Modèle de tâche<select id="taskPreset"><option value="">Saisie libre</option>'+opts(models('tache').map(m=>[m.id,m.libelle]))+'</select></label>':''}
   <label>Mission<textarea rows="2" required name="task" maxlength="3500" placeholder="Ex. Réceptionner les menuiseries"></textarea></label>
   <div class="grid times"><label>Jour<input type="date" name="date" value="${day}" required></label><label>Attribuer à<select name="who" required><option value="">Choisir</option>${opts(people.map(p=>[p.user_id,person(p.user_id)]),chef|| (people.length===1?people[0].user_id:''))}</select></label></div>
   <div class="grid times"><label>Chantier<select id="missionSite" required></select></label><label>Société à facturer<select name="access" required></select></label></div>
   <label>Rémunération<select name="unite_prevue" required></select></label>
   <label id="gridLabel" hidden>Grille à la journée<select name="gridRate"><option value="">Tarif convenu ou libre</option>${opts(gridOptions())}</select></label>
   <label>Tarif libre HT (€) · cette mission<input type="number" step=".01" min=".01" max="99999999.99" inputmode="decimal" name="freeRate" placeholder="Conserver le tarif convenu"></label>
   ${models('adresse').length?'<label>Adresses enregistrées<select id="placePreset"><option value="">Adresse du chantier</option>'+opts(models('adresse').map(m=>[m.id,m.libelle]))+'</select></label>':''}
   <label>Adresse du rendez-vous<input name="address"  maxlength="350" autocomplete="off" placeholder="Rue, code postal, ville" required></label>
   <div class="grid times"><label>Début<input type="time" name="start" value="08:00" required></label><label>Fin<input type="time" name="end" value="12:00" required></label></div>
   <details id="extras"><summary>Étapes, photos et bons de livraison</summary><label>Étapes · une par ligne<textarea name="steps" rows="2" placeholder="Vérifier les quantités&#10;Signer le BL"></textarea></label><label class="attachments">＋ Bon de livraison ou photos<input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.heic,.webp" name="files"></label>
   <small>5 fichiers maximum · 10 Mo chacun</small></details><div id="estimate" role="status"></div><button type="submit" class="plain wide" value="draft">Créer le brouillon</button>`,'Publier la mission',async (v,action)=>{
    const h=d.habilitations.find(a=>a.id===v.access&&a.chef_id===v.who&&available(a,v.date))
    if(!h)fail('Vérifiez les droits dans Accès.')
    if(!v.task.trim()||!v.address.trim())fail('Précisez la mission et le lieu.')
    if(v.end<=v.start)fail('La fin doit suivre le début.')
    if(d.planning.some(x=>x.chef_id===v.who&&x.jour===v.date&&x.etat!=='retire'&&x.reponse!=='refuse'&&x.arrivee&&x.fin_prevue&&clock(x.arrivee)<v.end&&clock(x.fin_prevue)>v.start))fail('Cette personne a déjà une mission sur ce créneau.')
    const files=[...f.files.files]
    if(files.length>5||files.some(b=>!b.size||b.size>10485760||!/[.](pdf|jpe?g|png|heic|webp)$/i.test(b.name)||!['application/pdf','image/jpeg','image/png','image/heic','image/webp'].includes(b.type)))fail('Choisissez jusqu’à 5 PDF ou photos de 10 Mo maximum chacun.')
    const tasks=[v.task.trim(),v.steps.trim()].filter(Boolean).join('\n')
    if(tasks.length>3500||tasks.split('\n').length>41)fail('Limite de 40 étapes et 3 500 caractères.')
    const values={prix_mission:v.freeRate?Number(v.freeRate):null,unite_prevue:v.unite_prevue,chef_id:v.who,habilitation_id:h.id,jour:v.date,arrivee:v.start,fin_prevue:v.end,taches:'Adresse : '+v.address.trim()+'\n'+tasks,etat:'brouillon'}
    const saved=await api.write('mission',{values,files})
    selected='';day=v.date;chef='';view=0
    if(action==='publish'){
     try{await api.write('planning_publier',{p_ids:[saved.id],p_versions:[1]})}
     catch{await refresh(true);notice('Mission enregistrée. Vérifiez son statut avant de republier.');return}
     await sendAlerts([saved.id],[1],'publie')
    }else notice('Brouillon enregistré. Aucune notification envoyée.')
    await refresh(true)
  })
  const f=el('action').elements
  const send=el('action').querySelector('.primary')
  send.value='publish'
  const footer=document.createElement('div')
  footer.className='publishBar'
  send.before(footer);footer.append(el('action').querySelector('[value=draft]'),send)
  function estimate(){
   const amount=Number(f.freeRate.value||d.tarifs.find(t=>t.habilitation_id===f.access.value&&t.unite===f.unite_prevue.value)?.montant_ht)
   const minutes=mins(f.end.value)-mins(f.start.value)
   el('estimate').textContent=amount&&minutes>0?(f.unite_prevue.value==='heure'?duration(minutes)+' avant pause · '+euros(amount*minutes/60):units[f.unite_prevue.value]+' · '+euros(amount))+' HT prévus':''
  }
  el('action').addEventListener('input',estimate)
  el('action').addEventListener('change',()=>{estimate();if(f.steps.value.trim())el('extras').open=true})

  if(el('taskPreset'))el('taskPreset').onchange=e=>{
   const t=models('tache').find(m=>m.id===e.target.value)
   if(t){const [label,...rest]=t.valeur.split('\n');f.task.value=label;f.steps.value=rest.join('\n')}
  }
  function resetPrice(){
   f.freeRate.value='';f.gridRate.value=''
   el('gridLabel').hidden=!fractions[f.unite_prevue.value]
  }
  f.unite_prevue.onchange=resetPrice
  f.gridRate.onchange=()=>{f.freeRate.value=f.gridRate.value?Number(f.gridRate.value)/fractions[f.unite_prevue.value]:''}
  f.freeRate.oninput=()=>{f.gridRate.value=''}
  function address(){
   f.address.value=models('adresse').find(m=>m.id===el('placePreset')?.value)?.valeur||site(d.habilitations.find(h=>h.id===f.access.value))?.adresse||''
   const options=d.tarifs.filter(t=>t.habilitation_id===f.access.value)
   f.unite_prevue.innerHTML=(options.length===1?'':'<option value="">Choisir le mode</option>')+opts(options.map(t=>[t.unite,units[t.unite]+' · '+euros(t.montant_ht)+' HT']))
  }
  if(el('placePreset'))el('placePreset').onchange=()=>{const before=f.unite_prevue.value;address();f.unite_prevue.value=before}
  const missionSite=el('missionSite')
  function authorized(){return d.habilitations.filter(h=>h.chef_id===f.who.value&&available(h,f.date.value))}
  missionSite.onchange=()=>{
   const payers=authorized().filter(h=>h.chantier_id===missionSite.value)
   const preferred=payers.find(cimenta)
   f.access.innerHTML=(preferred||payers.length===1?'':'<option value="">Choisir</option>')+opts(payers.map(h=>[h.id,company(h)]),preferred?.id)
   address();resetPrice()
  }
  function choices(){
   const previous=missionSite.value
   const sites=group(authorized(),h=>h.chantier_id).map(([h])=>[h.chantier_id,title(h)])
   missionSite.innerHTML=(sites.length===1?'':'<option value="">'+(!f.who.value?'Choisir le chef':sites.length?'Choisir le chantier':'Aucun accès pour ce jour')+'</option>')+opts(sites,previous)
   missionSite.onchange()
  }
  f.access.onchange=()=>{address();resetPrice()};f.who.onchange=f.date.onchange=choices;choices();estimate()
  el('suggest').onclick=()=>{
   try{
    const proposal=proposeMission(el('instruction').value,people,d.chantiers,models('tache'),f.date.value)
    f.who.value=proposal.who;f.date.value=proposal.date;f.start.value=proposal.debut;f.end.value=proposal.fin
    choices()
    missionSite.value=proposal.site||'';missionSite.onchange()
    const selectedSites=d.habilitations.filter(h=>h.chef_id===proposal.who&&available(h,proposal.date)&&h.chantier_id===proposal.site)
    f.access.value=(selectedSites.find(cimenta)||selectedSites.length===1&&selectedSites[0])?.id||''
    f.access.onchange()
    if(proposal.mode){f.unite_prevue.value=proposal.mode;if(!f.unite_prevue.value){f.unite_prevue.insertAdjacentHTML("afterbegin",'<option value="">Mode non autorisé · choisir</option>');f.unite_prevue.value=""}}
    resetPrice()
    if(proposal.mode&&f.unite_prevue.value&&proposal.amount)f.freeRate.value=proposal.amount
    const [label,...rest]=proposal.task.split('\n')
    if(!f.task.value.trim()){f.task.value=label;if(!f.steps.value)f.steps.value=rest.join('\n')}
    estimate();el('extras').open=!!f.steps.value.trim()
    const missing=[!f.who.value&&'intervenant',!f.access.value&&'chantier ou affectation',!f.task.value&&'mission',(!f.unite_prevue.value||proposal.amount&&!f.freeRate.value)&&'tarif'].filter(Boolean)
    el('suggestion').textContent=(missing.length?'À préciser — '+missing.join(', ')+'. ':'')+'Relisez le lieu, les horaires, la tâche et le prix avant enregistrement.'
   }catch(e){el('suggestion').textContent=message(e)}
  }
 }
 let selected='',saving=false
 const large=matchMedia('(min-width: 960px)')
 function progress(x){
  const {address,task}=locationOf(x)
  const lines=task.split(/\r?\n/).map(t=>t.trim()).filter(Boolean)
  const steps=lines.length>1?lines.slice(1):lines.length?lines:['Effectuer la mission']
  const raw=x.note_chef||'',match=/^\[Étapes ([01]+)\]\n/.exec(raw)
  const done=steps.map((_,i)=>x.statut==='fait'||match?.[1][i]==='1')
  const count=done.filter(Boolean).length
  const label=x.etat==='brouillon'?'Brouillon':x.statut==='fait'?'Terminée':x.statut==='signale'?'Signalée':count?'En cours':x.reponse==='refuse'?'Refusée':x.reponse==='accepte'?'Acceptée':'À confirmer'
  return {address,name:lines[0]||title(access(x)),steps,done,count,label,note:raw.slice(match?.[0].length||0)}
 }
 const slot=x=>(clock(x.arrivee)||'Horaire libre')+(x.fin_prevue?' – '+clock(x.fin_prevue):'')
 function openMission(x){
  day=x.jour;selected=x.id;render();window.scrollTo(0,0)
 }
 function missionCard(x){
  const p=progress(x)
  return control('Ouvrir '+p.name,()=>openMission(x),'visit '+(x.statut==='signale'||x.reponse==='refuse'?'alert':!x.reponse?'pending':''),`
   <span class="row"><span class="slot">${icon('clock')}${slot(x)}</span><span class="badge">${p.label}</span></span>
   <strong>${esc(p.name)}</strong><span class="row"><small>${esc(title(access(x)))}${admin?' · '+esc(person(x.chef_id)):''}</small>${icon('right')}</span>
   <progress aria-label="Avancement de la mission" class="track" max="100" value="${100*p.count/p.steps.length}"></progress>
   <small>${p.count} / ${p.steps.length} étapes${x.documents?.length?' · '+x.documents.length+(x.documents.length===1?' pièce jointe':' pièces jointes'):''}</small>`)
 }
 function expense(x){
  dialogForm('Avance de frais',`<p>${esc(title(access(x)))} · ${esc(company(access(x)))}</p>
   <label>Objet<input name="libelle" maxlength="150" required placeholder="Ex. Stationnement"></label>
   <label>Montant avancé TTC (€)<input name="montant" required type="number" step=".01" min=".01" max="99999999.99" inputmode="decimal"></label>
   <label>Justificatif<input id="receipt" type="file" name="piece" accept="image/jpeg,image/png,image/heic,image/webp,application/pdf" required></label>
   <small>Photo ou PDF · 5 Mo maximum · hors rémunération</small>`,'Transmettre la demande',async v=>{
    if(!v.libelle.trim())fail('Indiquez le motif de la dépense.')
    if(!v.piece.size||v.piece.size>5242880||!['image/jpeg','image/png','image/webp','image/heic','application/pdf'].includes(v.piece.type))fail('Choisissez une photo ou un PDF de 5 Mo maximum.')
    const piece=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(v.piece)})
    await change('frais',{planning_id:x.id,libelle:v.libelle.trim(),montant:Number(v.montant),piece})
   })
 }
 function expenses(mission){
  const statuses={soumis:'À vérifier',accepte:'À rembourser',rembourse:'Remboursé',refuse:'Refusé'}
  const list=(d.frais||[]).filter(r=>mission?r.planning_id===mission.id:matches(r)&&new Date(r.cree).toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'}).startsWith(month))
  if(!list.length&&(!mission||admin||mission.reponse!=='accepte'))return ''
  const total=sum(list.filter(r=>r.etat==='accepte'),r=>Math.round(Number(r.montant)*100))/100
  return `<section class="paper expenses"><div class="row"><h2>Avances de frais</h2>${mission&&!admin?btn('＋ Ajouter un frais',()=>expense(mission),'primary'):''}</div>
  <small>${mission?'':'Par mois de dépôt · '}${euros(total)} à rembourser · hors rémunération</small>
  ${list.map(r=>{
   const x=d.planning.find(x=>x.id===r.planning_id)
   const action=(to,label)=>btn(label,()=>dialogForm(label+' ?',`<p>${esc(r.libelle)} · ${euros(r.montant)} TTC</p><small>Aucun paiement ne sera déclenché.</small>`,'Confirmer',()=>change('suiviFrais',{id:r.id,from:r.etat,to})))
   return `<article><small>${esc(person(r.chef_id))} · ${x?esc(title(access(x)))+' · '+esc(company(access(x))):'Mission archivée'}</small><div class="row"><strong>${esc(r.libelle)}</strong>${euros(r.montant)} TTC</div><small>${statuses[r.etat]} · ${new Date(r.cree).toLocaleDateString('fr-FR')}</small><div class="tools">${btn('Justificatif',()=>api.receipt(r.id),'plain')}${admin?(r.etat==='soumis'?action('accepte','Accepter')+action('refuse','Refuser'):r.etat==='accepte'?action('rembourse','Marquer remboursé'):''):''}</div></article>`
  }).join('')}</section>`
 }
 function decision(x,action){
  const retirer=action==='retire'
  const apply=async()=>{
   await api.write('decider',{p_id:x.id,p_version:x.version,p_action:action})
   if(retirer){
    selected=''
    if(x.etat==='publie')await sendAlerts([x.id],[x.version],'retire')
    else notice('Brouillon supprimé.')
   }else notice(action==='accepte'?'Mission acceptée.':'Mission refusée.')
   await refresh(true)
  }
  if(action==='accepte')return apply()
  dialogForm(retirer?'Supprimer la mission ?':'Refuser cette mission ?',`<p>${esc(progress(x).name)} · ${dateLabel(x.jour)}</p><small>${retirer?x.etat==='publie'?'L’intervenant sera averti par e-mail.':'Le brouillon sera retiré sans envoi.':'La direction verra votre réponse dans le planning.'}</small>`,retirer?'Confirmer la suppression':'Confirmer le refus',apply)
 }
 function detail(x){
  const h=access(x),{address,name,steps,done,count,label,note}=progress(x)
  const docs=Array.isArray(x.documents)?x.documents.filter(p=>typeof p==='string'&&p.startsWith(x.id+'/')&&!p.includes('..')):[]
  const entries=d.declarations.filter(r=>r.planning_id===x.id)
  const agreed=d.tarifs.find(t=>t.habilitation_id===h?.id&&t.unite===x.unite_prevue)
  const active=!admin&&x.reponse==='accepte'&&x.jour<=today(),finished=x.statut==='fait',alert=x.statut==='signale'
  async function save(status,bits=done,text=note){
   if(saving)fail('Enregistrement en cours.')
   const value='[Étapes '+bits.map(Number).join('')+']\n'+text
   if(value.length>500)fail('Note trop longue. Raccourcissez-la pour conserver le suivi.')
   saving=true
   try{await change('planning_marquer',{p_id:x.id,p_statut:status,p_note:value})}finally{saving=false}
  }
  function feedback(issue){
   dialogForm(issue?'Signaler un problème':'Note de suivi',`<label>Message pour la direction<textarea name="text" rows="4" maxlength="${Math.max(1,488-steps.length)}" ${issue?'required':''}>${esc(note)}</textarea></label>`,issue?'Signaler':'Enregistrer',v=>{
    if((issue||alert)&&!v.text.trim())fail('Précisez le problème.')
    return save(issue?'signale':x.statut,done,v.text.trim())
   })
  }
  const related=d.planning.filter(y=>y.id!==x.id&&y.etat==='publie'&&y.jour>=x.jour&&access(y)?.chantier_id===h?.chantier_id&&h&&(admin||y.chef_id===me.user_id)).sort((a,b)=>(a.jour+a.arrivee).localeCompare(b.jour+b.arrivee)).slice(0,3)
  const jump=()=>{month=x.jour.slice(0,7);chef=admin?x.chef_id:'';view=1;selected='';render();window.scrollTo(0,0)}
  return `<section class="focus">
   <div class="row">${control('Retour au planning',()=>{selected='';render()},'plain return',icon('left')+' Planning')}<span class="badge">${label}</span></div>
   <div class="focuscols"><div><div class="scenic cover"><span class="overline">${esc(title(h))}</span><h1>${esc(name)}</h1>
   <div class="slot">${icon('calendar')}${dateLabel(x.jour,{day:'numeric',month:'short'})} · ${slot(x)}</div></div>
   ${x.unite_prevue?'<p class="payline">'+esc(units[x.unite_prevue])+' · '+euros(x.prix_mission??agreed?.montant_ht??0)+' HT</p>':''}
   ${address?`<a class="route" target="_blank" rel="noreferrer" href="https://maps.apple.com/?daddr=${encodeURIComponent(address)}">${icon('pin')}<span>${esc(address)}<small>Ouvrir dans Plans</small></span>${icon('arrow')}</a>`:''}
   <div class="paper"><div class="row"><h2>À faire</h2><small>${count} / ${steps.length}</small></div>
   <progress aria-label="Avancement de la mission" class="track" max="100" value="${100*count/steps.length}"></progress>
   ${steps.map((s,i)=>{
    const line='<span class="box">'+(done[i]?icon('check'):'')+'</span><span>'+esc(s)+'</span>'
    const cls='step'+(done[i]?' checked':'')
    return active&&!finished?control((done[i]?'Décocher ':'Cocher ')+s,()=>save(x.statut,done.map((v,j)=>j===i?!v:v)),cls,line):'<div class="'+cls+'">'+line+'</div>'
   }).join('')}
   ${active?(alert?btn('Problème résolu',()=>save('prevu'),'wide'):finished?btn('Rouvrir la mission',()=>save('prevu'),'wide'):count===steps.length?btn('Terminer la mission',()=>save('fait'),'primary wide'):''):''}</div></div>
   <div>
   ${admin?`<section class="paper actions"><small>${esc(person(x.chef_id))} · ${label}</small>${x.etat==='brouillon'?btn('Publier la mission',()=>change('planning_publier',{p_ids:[x.id],p_versions:[x.version]}),'primary wide'):''}${entries.length||x.statut!=='prevu'||(d.frais||[]).some(r=>r.planning_id===x.id)?'<small>Historique protégé · intervention engagée</small>':btn('Supprimer la mission',()=>decision(x,'retire'),'plain removeAccess')}</section>`:!x.reponse&&x.statut==='prevu'?`<section class="paper actions"><h2>Votre disponibilité</h2>${btn('Accepter',()=>decision(x,'accepte'),'primary wide')}${btn('Refuser',()=>decision(x,'refuse'),'plain wide')}</section>`:''}
   ${x.reponse!=='refuse'?expenses(x):''}
   ${docs.length?`<div class="paper"><h2>Documents</h2>${docs.map(p=>control('Ouvrir '+p.split('/').pop(),()=>api.document(p),'doc',icon('file')+esc(p.split('/').pop().replace(/^\d+-/,'')))).join('')}</div>`:''}
   <div class="paper"><h2>${alert?'Problème signalé':'Suivi terrain'}</h2><small>${esc(person(x.chef_id))} · ${esc(company(h))}</small>
   ${note?'<p>'+esc(note)+'</p>':''}
   ${active?'<div class="tools">'+btn(note?'Modifier la note':'Ajouter une note',()=>feedback(false))+(alert||finished?'':btn('Signaler',()=>feedback(true)))+'</div>':''}</div>
   <div class="paper"><h2>Pointage</h2>
   ${entries.map(e=>`<p>${clock(e.debut)} – ${clock(e.fin)} · ${duration(net(e))} · ${state(e)?.etat==='valide'?'Validé':state(e)?.etat==='retour'?'À corriger':'À valider'}</p>`).join('')||'<small>Aucune heure déclarée</small>'}
   ${entries.length?btn('Voir les heures',jump,'wide'):active?btn('Pointer mes heures',()=>declare(null,x),'point primary wide'):''}</div>
   ${related.length?`<div class="paper"><h2>Sur ce chantier</h2>${related.map(y=>control('Ouvrir '+progress(y).name,()=>{if(admin)chef='';openMission(y)},'incident',esc(progress(y).name)+'<small>'+dateLabel(y.jour,{day:'numeric',month:'short'})+' · '+slot(y)+' · '+progress(y).label+'</small>')).join('')}</div>`:''}
   </div></div></section>`
 }
 function inbox(){
  const waiting=d.planning.filter(x=>matches(x)&&x.etat==='publie'&&x.jour>=today()&&x.statut==='prevu'&&(!x.reponse||admin&&x.reponse==='refuse')).sort((a,b)=>Number(b.reponse==='refuse')-Number(a.reponse==='refuse')||(a.jour+a.arrivee).localeCompare(b.jour+b.arrivee))
  if(!waiting.length)return ''
  const refused=waiting.filter(x=>x.reponse==='refuse').length
  const items=waiting.map(x=>control('Consulter '+progress(x).name,()=>openMission(x),'inboxItem',`<span>${esc(title(access(x)))} · ${esc(progress(x).name)}<small>${admin?esc(person(x.chef_id))+' · ':''}${dateLabel(x.jour)} · ${slot(x)}</small></span><b>${x.reponse==='refuse'?'Refusée':admin?'En attente':'Répondre'} ${icon('right')}</b>`)).join('')
  return `<details class="inbox" ${refused?'open':''}><summary>${admin?'Réponses attendues':'Missions à confirmer'} · ${waiting.length-refused}${refused?' — '+refused+' refus à traiter':''}</summary>${items}</details>`
 }
 function dashboard(week,start,drafts,publish,go){
  const m=day.slice(0,7),rows=d.recap_lignes.filter(r=>matches(r)&&r.mois===m+'-01')
  const pendingRows=d.declarations.filter(x=>matches(x)&&x.jour.startsWith(m)&&!state(x))
  const people=d.profils.filter(p=>p.role==='chef'&&(!chef||p.user_id===chef)&&(p.actif||week.some(x=>x.chef_id===p.user_id)))
  const dates=Array.from({length:7},(_,i)=>shift(start,i)),alerts=week.filter(x=>x.statut==='signale')
  const jump=n=>()=>{month=m;view=n;render()}
  const total=a=>euros(sum(a,r=>Math.round(Number(r.montant_ht)*100))/100)
  const metric=(t,v,fn)=>control(t,fn,'metric','<small>'+t+icon('arrow')+'</small><strong>'+esc(v)+'</strong>')
  const monthLabel=dateLabel(day,{month:'long',year:'numeric'})
  const expensesDue=(d.frais||[]).filter(r=>r.etat==='soumis'&&matches(r)&&new Date(r.cree).toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'}).startsWith(m)).length
  const section=expanded?'Agenda':'Planning de l’équipe'
  const cards=metric('Heures validées',duration(sum(rows,r=>r.minutes_nettes)),jump(2))+metric('Coût validé HT',total(rows),jump(2))+metric('À rapprocher HT',total(rows.filter(x=>!x.rapprochee)),jump(2))+metric('À vérifier',pendingRows.length+' saisie'+(pendingRows.length!==1?'s':'')+' · '+expensesDue+' frais',jump(1))
  const dayCell=a=>{
   const n=week.filter(x=>x.jour===a).length
   return control(dateLabel(a)+(n?' · '+n+' mission'+(n>1?'s':''):''),()=>{day=a;render();screenArea.querySelector('.roster .chosen')?.focus({preventScroll:true})},(a===day?'chosen ':'')+(n?'busy':''),'<span>'+dateLabel(a,{weekday:'short'}).replace('.','')+'</span><strong>'+a.slice(-2)+'</strong>')
  }
  const activeSites=new Set(week.map(x=>access(x)?.chantier_id).filter(Boolean)).size
  const count=(n,label)=>n+' '+label+(n>1?'s':'')
  const summary=week.length?[count(week.length,'mission'),count(activeSites,'chantier'),count(new Set(week.map(x=>x.chef_id)).size,'intervenant')].join(' &nbsp; · &nbsp; '):'Aucune mission cette semaine'
  const flagged=x=>control('Signalement · '+title(access(x))+' · '+progress(x).name,()=>openMission(x),'flagged',icon('flag')+'<span>Signalement · '+esc(title(access(x)))+' · '+esc(person(x.chef_id))+'</span>'+icon('right'))
  const urgent=alerts.length>1?`<details class="flags"><summary>${alerts.length} signalements cette semaine</summary>${alerts.map(flagged).join('')}</details>`:alerts.map(flagged).join('')
  const dayList=week.filter(x=>x.jour===day).sort((a,b)=>(a.arrivee||'99').localeCompare(b.arrivee||'99'))
  const statusClass=x=>x.statut==='signale'||x.reponse==='refuse'?'danger':x.etat==='brouillon'?'draft':x.statut==='fait'||x.reponse==='accepte'?'confirmed':'waiting'
  const openLabel=x=>[slot(x),title(access(x)),progress(x).name,person(x.chef_id),progress(x).label].join(' · ')
  function weeklyEntry(x){
   const info=progress(x)
   return control('Ouvrir '+openLabel(x),()=>openMission(x),'block '+x.etat+' '+statusClass(x),
    `<small>${slot(x)}</small><b>${esc(title(access(x)))}</b>${expanded?'<span>'+esc(info.name)+'</span><em>'+esc(info.label)+'</em>':''}`)
  }
  function dailyEntry(x){
   const info=progress(x)
   return control('Détail · '+openLabel(x),()=>openMission(x),'dailyItem '+statusClass(x),
    `<span class="timeSlot">${icon('clock')}${slot(x)}</span><span class="dailyTitle"><b>${esc(info.name)}</b><small>${esc(title(access(x)))}</small></span><span>${esc(person(x.chef_id))}</span><span class="dayStatus">${esc(info.label)}</span>${icon('right')}`)
  }
  const daily=expanded||!people.length?'':`<section class="daySheet" aria-live="polite">
   <div class="row"><h2>${dateLabel(day)} <small>${count(dayList.length,'mission')}</small></h2>${control('Ajouter une mission le '+dateLabel(day),prepare,'addForDay',icon('add')+' Ajouter')}</div>
   ${dayList.length?dayList.map(dailyEntry).join(''):empty('Aucune mission prévue pour cette journée.')}
  </section>`
  return `<div class="desk">
   <div class="row lead"><div><h1>${section}</h1><small class="weekSummary">${summary}</small></div><div class="tools">${control('Création assistée',assistedMission,'promptBtn',icon('magic')+' Création assistée')}${control('Créer une mission',prepare,'primary create',icon('add')+' Nouvelle mission')}</div></div>
   <div class="monthly"><h2>${monthLabel}</h2><div class="metrics">${cards}</div></div>
   <div class="priorities">${urgent}${inbox()}${drafts.length?btn('Publier la semaine · '+drafts.length,publish,'publish'):''}</div><div class="row weekHead"><div class="tools">${control('Semaine précédente',go(-7),'',icon('left'))}${control('Semaine suivante',go(7),'',icon('right'))}<h2>${dateLabel(start,{day:'numeric',month:'short'})} – ${dateLabel(dates[6],{day:'numeric',month:'short',year:'numeric'})}</h2></div><div class="tools">${btn('Aujourd’hui',()=>{day=today();render()})}${toggle()}</div></div>
   <div class="roster"><small>Équipe · ${people.length}</small>${dates.map(dayCell).join('')}
   ${!people.length?`<section class="startTeam"><h2>${chef?'Aucune mission sur cette période':'Constituez votre équipe'}</h2><p>${chef?'Changez de semaine ou consultez toute l’équipe.':'Créez un accès et affectez un premier chantier pour commencer le planning.'}</p>${chef?btn('Toute l’équipe',()=>{chef='';render()}):btn('Créer un accès',invite,'primary')}</section>`:''}
   ${people.map(p=>'<b><i>'+esc(((p.prenom||'')[0]||'')+((p.nom||'')[0]||''))+'</i>'+esc(person(p.user_id))+'</b>'+dates.map(a=>{
    const list=week.filter(x=>x.chef_id===p.user_id&&x.jour===a)
    return '<div class="'+(a===day?'current':'')+'">'+(list.map(weeklyEntry).join('')||control('Créer pour '+person(p.user_id)+' le '+dateLabel(a),()=>{day=a;chef=p.user_id;render();prepare()},'vacant',icon('add')))+'</div>'
   }).join('')).join('')}</div>
   ${daily}${quick()}${validated()}<div class="below"><section class="paper"><h2>Signalements de la semaine · ${alerts.length}</h2>${alerts.map(x=>control('Consulter le signalement',()=>openMission(x),'incident',esc(title(access(x)))+' · '+esc(person(x.chef_id))+'<small>'+esc(progress(x).note)+'</small>')).join('')||'<small>Aucun problème signalé</small>'}</section>
   <section class="paper"><h2>Coûts par chantier · ${monthLabel}</h2>${group(rows,r=>r.chantier_code+':'+r.societe_id).map(a=>control('Voir le relevé',jump(2),'cost','<span>'+esc(a[0].chantier_libelle)+'<small>'+esc(a[0].societe_nom)+'</small></span>'+duration(sum(a,r=>r.minutes_nettes))+'<b>'+total(a)+' HT</b>')).join('')||'<small>Aucun coût validé</small>'}</section></div></div>`
 }
 function planning(){
  const start=shift(day,-((new Date(day+'T12:00Z').getUTCDay()+6)%7)),end=shift(start,6)
  const visible=d.planning.filter(x=>matches(x)&&x.etat!=='retire'&&(admin||x.etat==='publie'))
  const week=visible.filter(x=>x.jour>=start&&x.jour<=end).sort((a,b)=>(a.jour+a.arrivee).localeCompare(b.jour+b.arrivee))
  const drafts=week.filter(x=>x.etat==='brouillon')
  const go=n=>()=>{day=shift(day,n);render()}
  function publish(){
   if(drafts.some(x=>{const h=access(x);return !personActive(x.chef_id)||!h||!available(h,x.jour)||h.chef_id!==x.chef_id}))fail('Une mission ne correspond plus aux accès du chef. Vérifiez le planning.')
   dialogForm('Publier la semaine',drafts.map(x=>`<div class="card">${esc(person(x.chef_id))} · ${dateLabel(x.jour)}<p>${esc(title(access(x)))} · ${esc(company(access(x)))}</p>${clock(x.arrivee)} à ${clock(x.fin_prevue)}<p>${esc(x.taches)}</p>${x.prix_mission?esc(units[x.unite_prevue])+' · '+euros(x.prix_mission)+' HT':''}</div>`).join(''),'Approuver et publier '+drafts.length+(drafts.length===1?' mission':' missions'),()=>change('planning_publier',{p_ids:drafts.map(x=>x.id),p_versions:drafts.map(x=>x.version)}))
  }
  if(selected){
   const item=week.find(x=>x.id===selected)
   if(item)return detail(item)
   selected=''
  }
  if(admin&&large.matches)return dashboard(week,start,drafts,publish,go)
  const missions=week.filter(x=>x.jour===day)
  const scheduled=sum(missions,x=>x.fin_prevue&&x.arrivee?Math.max(0,mins(x.fin_prevue)-mins(x.arrivee)):0)
  const isToday=day===today()
  
  const first=day.slice(0,7)+'-01',offset=(new Date(first+'T12:00Z').getUTCDay()+6)%7
  const next=shift(first,32).slice(0,7)+'-01',prev=shift(first,-1).slice(0,7)+'-01'
  const moveMonth=a=>()=>{day=a;render()}
  const marked=new Set(visible.map(x=>x.jour))
  const calendar=expanded?'<div class="monthGrid">'+['L','M','M','J','V','S','D'].map(n=>'<span>'+n+'</span>').join('')+'<i></i>'.repeat(offset)+Array.from({length:Number(shift(next,-1).slice(-2))},(_,i)=>{
   const a=shift(first,i)
   return control(dateLabel(a)+(marked.has(a)?' · mission':''),moveMonth(a),(a===day?'on ':'')+(marked.has(a)?'busy':''),String(i+1))
  }).join('')+'</div>':''
  const dayBtns=Array.from({length:7},(_,i)=>{
   const a=shift(start,i),active=day===a
   return control(dateLabel(a),()=>{day=a;render()},[active?'on':'',a===today()?'today':'',week.some(x=>x.jour===a)?'busy':''].join(' '),`<span>${dateLabel(a,{weekday:'short'}).slice(0,3)}</span>${Number(a.slice(-2))}`)
  }).join('')
  return `<div class="layout"><div class="overview"><div class="scenic">
    <div class="row">${toggle()}<div class="arrows">${expanded?control('Mois précédent',moveMonth(prev),'circle',icon('left'))+control('Mois suivant',moveMonth(next),'circle',icon('right')):control('Semaine précédente',go(-7),'circle',icon('left'))+control('Semaine suivante',go(7),'circle',icon('right'))}</div></div>
    ${expanded?`<h1>${dateLabel(day,{month:'long',year:'numeric'})}</h1>${calendar}`:`<h1>${dateLabel(day)}</h1>
    <div class="summary">${missions.length} mission${missions.length>1?'s':''}${scheduled?' <i></i> '+duration(scheduled)+' prévues':''}</div>
    <div class="week">${dayBtns}</div>`}</div>
    ${!isToday?btn('Revenir à aujourd’hui',()=>{day=today();render()},'plain backtoday'):''}
    ${admin&&drafts.length?btn('Vérifier et publier · '+drafts.length,publish,'primary wide'):''}
   </div><div class="agenda">${expanded?'':inbox()}<div class="sectionline"><h2>${admin?'Missions du jour':'Mes missions'}</h2><small>${dateLabel(day,{day:'numeric',month:'short'})}</small></div>
   ${missions.map(missionCard).join('')||empty(admin?'Aucune mission ce jour.':'Aucune mission publiée pour cette journée.')}
   ${!admin&&day<=today()?`<div class="quick">${control('Saisie assistée',assist,'assist',icon('magic')+'<span>Saisie assistée</span>'+icon('arrow'))}${control('Ajouter des heures',()=>declare(),'manual',icon('add')+' Manuel')}</div>`:''}${validated()}</div></div>${admin&&!expanded?quick():''}`
 }
 function hours(){
  const rows=d.declarations.filter(x=>matches(x)&&x.jour.startsWith(month)).sort((a,b)=>Number(!!state(a))-Number(!!state(b))||b.jour.localeCompare(a.jour))
  return expenses()+`<section class="stats">${stat('À valider',rows.filter(r=>!state(r)).length)}${stat('À corriger',rows.filter(r=>state(r)?.etat==='retour').length)}${stat('Temps déclaré',duration(sum(rows,net)))}</section>`+
   (admin?'':btn('Déclarer des heures',()=>declare(),'primary wide'))+(rows.map(x=>{
    const v=state(x),h=access(x),ok=v?.etat==='valide',args={p_declaration:x.id,p_version:x.version},price=d.planning.find(p=>p.id===x.planning_id)?.prix_mission,rate=price?{montant_ht:price}:d.tarifs.find(t=>t.habilitation_id===h?.id&&t.unite===x.unite)
    let tools=''
    if(admin&&!v)tools=btn('Valider',()=>dialogForm('Valider les heures',`<p>${esc(person(x.chef_id))} · ${dateLabel(x.jour)}</p>${esc(title(h))} · ${esc(company(h))}<p>${duration(net(x))} · ${units[x.unite]} · ${rate?euros(rate.montant_ht):'Tarif absent'}</p>`,'Confirmer',()=>change('valider',args)),'primary')+btn('Renvoyer',()=>reason('Demander une correction','retourner',args))
    if(admin&&ok&&!d.recap_lignes.some(r=>r.declaration_id===x.id&&r.rapprochee))tools=btn('Rouvrir avec motif',()=>reason('Rouvrir la ligne','corriger_ligne',{p_declaration:x.id}),'plain')
    if(!admin&&!ok&&h&&available(h,x.jour))tools=btn('Modifier',()=>declare(x))+btn('Retirer',()=>dialogForm('Retirer cette ligne ?',dateLabel(x.jour)+' · '+duration(net(x)),'Retirer',()=>change('retirer',{id:x.id,version:x.version})),'plain')
    return `<article><div class="row"><small>${dateLabel(x.jour)} · ${esc(person(x.chef_id))}</small><span class="badge">${ok?'Validé':v?'À corriger':'En attente'}</span></div>
     <h2>${esc(v?.chantier_libelle||title(h))}</h2><small>${esc(v?.societe_nom||company(h))}</small>
     <p>${clock(x.debut)} à ${clock(x.fin)} · Pause ${x.pause_min} min · ${duration(net(x))}</p>
     <p>${units[x.unite]} · ${ok?euros(v.montant_ht)+' HT validés':rate?euros(rate.montant_ht)+' HT par unité':'Tarif indisponible'}</p>
     <p>${esc(x.note)}</p>${v?.motif?'<p class="detail">'+esc(v.motif)+'</p>':''}<div class="tools">${tools}</div></article>`
   }).join('')||empty('Aucune heure déclarée sur cette période.'))
 }
 function reports(){
  const rows=d.recap_lignes.filter(r=>matches(r)&&r.mois===month+'-01').sort((a,b)=>a.jour.localeCompare(b.jour))
  const total=a=>euros(sum(a,r=>Math.round(Number(r.montant_ht)*100))/100)
  const wait=d.declarations.filter(x=>matches(x)&&x.jour.startsWith(month)&&state(x)?.etat!=='valide')
  return `<section class="stats">${stat('Temps validé',duration(sum(rows,r=>r.minutes_nettes)))}${stat('Validé HT',total(rows))}${stat('Non rapproché HT',total(rows.filter(x=>!x.rapprochee)))}</section>
  ${wait.length?'<p class="detail">'+(wait.length===1?'Une ligne exclue':'%d lignes exclues'.replace('%d',wait.length))+' en attente de validation.</p>':''}`+
  (group(rows,r=>r.chef_id+':'+r.societe_id).map(list=>{
   const r=list[0],name=person(r.chef_id),open=list.filter(x=>!x.rapprochee),locked=open.length!==list.length,blocked=wait.some(x=>x.chef_id===r.chef_id&&access(x)?.societe_id===r.societe_id)
   const invoices=d.factures.filter(f=>f.chef_id===r.chef_id&&f.societe_id===r.societe_id&&f.mois===r.mois)
   function match(){
    dialogForm('Rapprocher une facture',`<p>${esc(name)} · ${esc(r.societe_nom)} · ${month}</p><p>Validé · ${total(open)} HT</p>
     <label>Référence de facture<input name="p_numero" required maxlength="100"></label><label>Montant facturé HT (€)<input name="p_ht" type="number" step=".01" min=".01" required></label><small>Aucun paiement ne sera déclenché.</small>`,'Vérifier et rapprocher',v=>change('rapprocher',{p_chef:r.chef_id,p_societe:r.societe_id,p_mois:r.mois,p_numero:v.p_numero.trim(),p_ht:Number(v.p_ht)}))
   }
   return `<article><small>${esc(name)}</small><div class="row"><h2>${esc(r.societe_nom)}</h2><h2>${total(list)} HT</h2></div>
    ${group(list,x=>x.chantier_code).map(sub=>`<details><summary>${esc(sub[0].chantier_code)} · ${esc(sub[0].chantier_libelle)} · ${duration(sum(sub,x=>x.minutes_nettes))} · ${total(sub)}</summary>
     ${sub.map(x=>`<p>${dateLabel(x.jour)} · ${clock(x.debut)} à ${clock(x.fin)} · ${units[x.unite]} · ${euros(x.montant_ht)} · ${x.rapprochee?'Rapproché':'Non rapproché'}</p>`).join('')}</details>`).join('')}
    ${invoices.map(f=>`<p class="detail">${esc(f.numero)} · ${euros(f.montant_ht)} HT · ${f.statut==='rapprochee'?'Rapprochée':esc(f.motif)}</p>`).join('')}
    ${locked&&open.length?'<p>Ligne tardive à traiter séparément.</p>':''}
    <div class="tools">${btn('Relevé CSV',()=>exportRows(list,name))}
    ${admin&&!locked&&!blocked?btn('Rapprocher',match,'primary'):''}</div></article>`
  }).join('')||empty('Aucune ligne validée ce mois.'))
 }
 let sub='Équipe'
 const peopleList=()=>d.profils.filter(p=>p.role==='chef'&&!p.supprime_le)
 const models=(type)=>(d.modeles||[]).filter(m=>m.type===type)
 const personActive=id=>peopleList().some(p=>p.user_id===id&&p.actif)
 const gotoTeam=(name='Équipe')=>{chef='';selected='';view=3;sub=name;render();window.scrollTo(0,0)}
 function invite(){
  dialogForm('Créer un accès',`<p>Le chef verra uniquement les chantiers que vous lui attribuez.</p>
   <div class="grid"><label>Prénom<input name="prenom" required maxlength="70"></label><label>Nom<input name="nom" maxlength="80"></label></div>
   <label>E-mail de connexion<input type="email" name="email" required autocomplete="off"></label>
   <small>Un lien personnel sera créé. Vous choisissez comment le transmettre.</small>`,'Créer le lien',async v=>{
   if(!v.prenom.trim())fail('Indiquez le prénom.')
   if(d.profils.some(p=>p.email?.toLowerCase()===v.email.trim().toLowerCase()))fail('Ce compte existe déjà dans l’équipe.')
   const url=await api.write('inviter',v)
   await refresh(true)
   return ()=>activation(url,v.email)
  })
 }
 function activation(url,email){
  dialogForm('Accès créé',`<p>Transmettez ce lien une seule fois à <b>${esc(email)}</b>. Il permet de définir son mot de passe.</p>
   <label>Lien privé et temporaire<input id="privateLink" readonly value="${esc(url)}"></label>
   <button id="copyLink" type="button" class="wide">Copier le lien</button>
   <small>Ce lien ne sera plus affiché après fermeture.</small>`,'Terminer',()=>{})
  el('copyLink').onclick=async()=>{try{await navigator.clipboard.writeText(url);el('copyLink').textContent='Lien copié'}catch{el('privateLink').select();el('issue').textContent='Copiez le lien sélectionné.'}}
 }
 function addSite(existing){
  dialogForm(existing?'Ajouter un payeur':'Nouveau chantier',`<label>Code CIMENTA OS<input name="p_code" pattern="[0-9]{4}-[0-9]{3}" required placeholder="AAAA-NNN" ${existing?'readonly':''} value="${esc(existing?.code)}"></label>
  <label>Nom du chantier<input required name="p_nom" maxlength="120" ${existing?'readonly':''} value="${esc(existing?.libelle)}" placeholder="Sans nom de client"></label>
  <label>Adresse<input name="p_adresse" maxlength="300" ${existing?'readonly':''} value="${esc(existing?.adresse)}"></label>
  <label>Société à facturer<input name="p_societe" required maxlength="120" list="firms" value="${existing?'':'CIMENTA CONSTRUCTION'}"></label>
  <datalist id="firms">${d.societes.map(s=>'<option value="'+esc(s.nom)+'"></option>').join('')}</datalist>`,'Enregistrer',v=>change('chantier',v))
 }
 function templateDialog(type='tache'){
  dialogForm('Enregistrer un modèle',`<label>Type<select name="type">${opts([['tache','Tâche'],['adresse','Adresse'],['heure','Tarif horaire'],['mission','Forfait']],type)}</select></label>
   <label>Nom du modèle<input name="libelle" maxlength="120" required></label><div id="valeur"></div>`,'Enregistrer',v=>{
    if(!v.libelle.trim()||!v.valeur.trim())fail('Renseignez le nom et la valeur.')
    return change('modele',{...v,libelle:v.libelle.trim(),valeur:v.valeur.trim()})
   })
  const f=el('action').elements
  ;(f.type.onchange=()=>{el('valeur').innerHTML=f.type.value==='tache'?'<label>Mission et étapes<textarea rows="5" name="valeur" placeholder="Titre puis une étape par ligne" maxlength="1800" required></textarea></label>':f.type.value==='adresse'?'<label>Adresse complète<input name="valeur" maxlength="300" required></label>':'<label>Montant HT en euros<input name="valeur" required type="number" step=".01" min=".01" max="99999999.99"></label>'})()
 }
 function grant(who=''){
  const people=peopleList().filter(p=>p.actif)
  const pairs=d.chantier_societes.filter(h=>site(h)?.actif).sort((a,b)=>Number(cimenta(b))-Number(cimenta(a)))
  if(!people.length)return invite()
  if(!pairs.length)return addSite()
  const presets=(d.modeles||[]).filter(m=>['heure','mission'].includes(m.type)).concat(gridOptions().map(([valeur,libelle])=>({type:'jour',libelle,valeur})))
  dialogForm('Affecter à un chantier',`<label>Intervenant<select name="chef_id" required>${opts(people.map(p=>[p.user_id,person(p.user_id)]),who||chef)}</select></label>
   <div class="grid"><label>Chantier<select id="grantSite" required><option value="">Choisir</option>${opts(group(pairs,h=>h.chantier_id).map(([h])=>[h.chantier_id,title(h)]))}</select></label><label>Société à facturer<select name="pair" required></select></label></div>
   <div class="grid"><label>Du<input name="du" type="date" value="${today()}" required></label><label>Au (facultatif)<input name="au" type="date"></label></div>
   ${presets.length?'<label>Tarif enregistré<select id="preset"><option value="">Saisie libre</option>'+opts(presets.map((m,i)=>[i,m.libelle+' · '+euros(m.valeur)+' / '+units[m.type]]))+'</select></label>':''}
   <div class="grid"><label>Mode<select name="mode"><option value="heure">À l’heure</option><option value="mission">Au forfait</option><option value="jour">À la journée</option></select></label><label>Montant HT (€)<input name="rate" type="number" required min=".01" step=".01"></label></div>
   <small id="gridInfo" hidden><span id="dailyHint"></span> Demi-journée et quart calculés automatiquement.</small><details id="otherMode"><summary>Autoriser les deux modes</summary><label id="otherRate">Autre tarif HT (€)</label><input aria-labelledby="otherRate" name="other" type="number" min=".01" step=".01"></details>`,'Activer l’accès',v=>{
    if(v.au&&v.au<v.du)fail('Vérifiez les dates.')
    const rates=[{unite:v.mode,montant_ht:Number(v.rate)}]
    if(v.mode==='jour')rates.push(...['demi','quart'].map(unite=>({unite,montant_ht:Math.round(Number(v.rate)*100/fractions[unite])/100})))
    else if(v.other)rates.push({unite:v.mode==='heure'?'mission':'heure',montant_ht:Number(v.other)})
    const {chantier_id,societe_id}=pairs[v.pair]
    if(d.habilitations.some(h=>h.actif&&!h.revoque_le&&h.chef_id===v.chef_id&&h.chantier_id===chantier_id&&h.societe_id===societe_id&&(!v.au||h.du<=v.au)&&(!h.au||v.du<=h.au)))fail('Cette affectation existe déjà sur la période.')
    return change('autoriser',{values:{chef_id:v.chef_id,chantier_id,societe_id,du:v.du,au:v.au||null},rates})
   })
  const f=el('action').elements
  const grantSite=el('grantSite')
  grantSite.onchange=()=>{
   const choices=pairs.filter(h=>h.chantier_id===grantSite.value)
   f.pair.innerHTML=(choices.length?'':'<option value="">Choisir le chantier</option>')+opts(choices.map(h=>[pairs.indexOf(h),company(h)]),pairs.indexOf(choices.find(cimenta)))
  }
  if(grantSite.options.length===2)grantSite.selectedIndex=1
  grantSite.onchange()
  ;(f.mode.onchange=()=>{el('gridInfo').hidden=f.mode.value!=='jour';el('otherMode').hidden=f.mode.value==='jour';el('otherRate').textContent=f.mode.value==='heure'?'Forfait HT (€)':'Tarif horaire HT (€)';f.other.value=''})()
  if(el('preset'))el('preset').onchange=e=>{const m=presets[e.target.value];if(!m){f.rate.value='';return}if(m){el('dailyHint').textContent=(d.grille||[]).find(g=>Number(g.prix)===Number(m.valeur))?.info||'';f.mode.value=m.type;f.mode.onchange();f.rate.value=m.valeur}}
 }
 async function recoverAccess(p){
  if(!admin||!p.actif||p.role!=='chef')return
  const factor=api.demo?null:await api.recoveryFactor()
  if(factor?.setup){
   dialogForm('Google Authenticator','<p>Associez votre téléphone pour autoriser les réinitialisations.</p>','Afficher mon QR code',async()=>{
    const enrolled=await api.setupRecovery()
    return ()=>show(enrolled,enrolled.totp.qr_code)
   })
  }else show(factor)
  function show(factor,qr){
  const check=factor?'<label>Google Authenticator<input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="Code à 6 chiffres" autocomplete="one-time-code" required></label>':''
  dialogForm(person(p.user_id),`<p>${esc(p.email)}</p><p>Un lien personnel sera envoyé à cette adresse. L’intervenant choisira son nouveau mot de passe.</p>${qr?'<p>Scannez ce QR code dans Google Authenticator.</p><img id="qrRecovery" style="width:190px;max-width:100%" alt="Association Google Authenticator">':''}${check}`,'Envoyer le lien de réinitialisation',async f=>{
   if(api.demo){notice('Simulation · Aucun e-mail envoyé.');return}
   await api.resetAccess(p.user_id,factor,f.code)
   notice('Envoi accepté pour '+p.email+'.')
  })
  if(qr)el("qrRecovery").src=qr
  }
 }
 function removeAccess(p){
  dialogForm('Supprimer l’accès ?',`<p>${esc(person(p.user_id))} · ${esc(p.email)}</p><p>L’accès et les affectations seront fermés. L’historique des missions, heures et frais restera disponible. Pour une pause temporaire, utilisez Suspendre.</p>`,'Supprimer l’accès',()=>change('supprimer',{id:p.user_id}))
 }
 function account(p){
  dialogForm(p.actif?'Suspendre cet accès ?':'Réactiver cet accès ?',`<p>${esc(person(p.user_id))} · ${esc(p.email)}</p><p>${p.actif?'Toutes les missions et les saisies seront bloquées. L’historique est conservé.':'Les affectations encore valides seront accessibles après une nouvelle connexion.'}</p>`,p.actif?'Suspendre':'Réactiver',()=>change('compte',{id:p.user_id,actif:!p.actif}))
 }
 function rights(){
  const pages=['Équipe','Chantiers','Modèles','CIMENTA OS']
  const active=d.habilitations.filter(h=>h.actif&&!h.revoque_le&&(!h.au||h.au>=today()))
  const line=(h)=>`<div class="row assign"><div>${esc(title(h))}<small>${esc(company(h))} · ${d.tarifs.filter(t=>t.habilitation_id===h.id).map(t=>units[t.unite]+' '+euros(t.montant_ht)+' HT').join(' / ')||'Tarif absent'}</small><small>${h.du} ${h.au?'→ '+h.au:''}</small></div>
   ${btn('Retirer',()=>dialogForm('Retirer le chantier ?',esc(person(h.chef_id))+' · '+esc(title(h))+' · '+esc(company(h)),'Confirmer le retrait',()=>change('revoquer',{id:h.id})),'plain')}</div>`
  const head=`<div class="sections">${pages.map(t=>btn(t,()=>gotoTeam(t),sub===t?'on':'')).join('')}</div>`
  if(sub==='CIMENTA OS')return head+osPage()
  if(sub==='Modèles')return head+`<div class="row"><h2>Bibliothèque</h2>${btn('＋ Modèle',()=>templateDialog(),'primary')}</div><div class="catalog">${[['tache','Tâches'],['adresse','Adresses'],['heure','À l’heure'],['mission','Forfaits']].map(([k,l])=>`<div class="paper"><div class="row"><h3>${l}</h3>${control('Ajouter · '+l,()=>templateDialog(k),'plain',icon('add'))}</div>${models(k).map(m=>`<div class="row assign"><div>${esc(m.libelle)}<small>${esc(units[k]?euros(m.valeur)+' HT':m.valeur)}</small></div>${btn('Retirer',()=>dialogForm('Retirer le modèle ?',esc(m.libelle),'Retirer',()=>change('oublier',{id:m.id})),'plain')}</div>`).join('')||'<small>Aucun modèle enregistré</small>'}</div>`).join('')}</div>`
  if(sub==='Chantiers')return head+validated()+`<div class="row"><h2>Chantiers · ${d.chantiers.length}</h2>${btn('＋ Chantier',()=>addSite(),'primary')}</div><div class="catalog">${d.chantiers.map(c=>`<div class="paper"><small>${esc(c.code)}</small><h3>${esc(c.libelle)}</h3><p>${esc(c.adresse)}</p>${d.chantier_societes.filter(h=>h.chantier_id===c.id).map(h=>'<small>'+esc(company(h))+'</small>').join('')}${c.valide?'<small>Validé</small>':btn('Valider le chantier',()=>dialogForm('Chantier signé ?',esc(c.libelle),'Confirmer',()=>change('valideSite',{id:c.id})))}${btn('Ajouter un payeur',()=>addSite(c),'plain')}</div>`).join('')}</div>`
  return head+`<div class="row"><h2>Intervenants · ${peopleList().length}</h2>${btn('＋ Créer un accès',invite,'primary')}</div>${peopleList().map(p=>`<section class="paper"><div class="row"><div><h3>${p.actif?btn(person(p.user_id),()=>recoverAccess(p),'personName'):esc(person(p.user_id))} · ${p.actif?'Actif':'Suspendu'}</h3><small>${esc(p.email)}</small></div><div class="tools">${p.actif?btn('＋ Affecter',()=>grant(p.user_id)):''}${btn(p.actif?'Suspendre':'Réactiver',()=>account(p),'plain')}${btn('Supprimer l’accès',()=>removeAccess(p),'plain removeAccess')}</div></div>${active.filter(h=>h.chef_id===p.user_id).map(line).join('')||'<small>Aucun chantier attribué</small>'}</section>`).join('')||empty('Créez un accès pour attribuer le premier chantier.') }`
 }
 function accountPanel(){
  if(api.demo)return api.exit()
  dialogForm('Mon compte',`<p>${esc(me.email)}</p>${admin?'<small>Google Authenticator sera demandé pour modifier votre mot de passe.</small>':''}
   <button id="leave" type="button" class="plain">Se déconnecter</button>`,'Modifier mon mot de passe',()=>()=>api.password())
  el('leave').onclick=api.exit
 }
 function osPage(){
  const data=d.os||[]
  function exportOS(){
   if(!data.length)fail('Aucun relevé CIMENTA validé à exporter.')
   saveFile(new Blob([JSON.stringify({collection:'pointage_recap',date:new Date().toISOString(),lignes:data},null,2)],{type:'application/json'}),'POINTAGE-OS-'+today()+'.json')
  }
  function importSites(){
   dialogForm('Chantiers CIMENTA OS',`<label>Sauvegarde JSON de l’OS<input type="file" id="backup" accept=".json" required></label><small>Lecture locale. Seuls le code, le libellé et le lieu des chantiers choisis seront transmis à Pointage. Vérifiez le payeur et retirez les noms de clients.</small><div id="preview"></div>`,'Importer pour CIMENTA',async()=>{
    const checked=[...el('preview').querySelectorAll('input:checked')]
    if(!checked.length)fail('Sélectionnez au moins un chantier.')
    for(const input of checked){
     const box=input.closest('fieldset')
     const id=await api.write('chantier',{p_code:input.value,p_nom:box.querySelector('.libelle').value,p_adresse:box.querySelector('.addr').value,p_societe:'CIMENTA CONSTRUCTION'})
     await api.write('valideSite',{id})
    }
    await refresh(true);notice('Chantiers ajoutés.')
   })
   el('backup').onchange=async e=>{
    el('preview').replaceChildren()
    const file=e.target.files[0];if(!file)return
    try{
     if(file.size>30000000)throw Error()
     const list=Object.values(JSON.parse(await file.text()).collections.crm_affaires)
     const seen=new Set(d.chantiers.map(c=>c.code))
     el('preview').innerHTML=list.map(a=>{
      const code=String(a.code||'').match(/^\d{4}-\d{3}(?=-|$)/)?.[0]
      if(!code||seen.has(code)||!['signe','chantier'].includes(a.etape))return ''
      seen.add(code)
      return `<fieldset><label><input type="checkbox" value="${code}"> ${code}</label><input aria-label="Libellé" class="libelle" maxlength="120" value="${esc(a.nom)}"><input aria-label="Adresse" class="addr" maxlength="300" value="${esc(a.lieu)}"></fieldset>`
     }).join('')||'<p>Aucun nouveau chantier.</p>'
    }catch{el('issue').textContent='Sélectionnez une sauvegarde OS valide.'}
   }
  }
  return `<div class="paper"><div class="row"><h2>CIMENTA OS</h2><a href="https://claude.ai/artifact/A7v8PYTjxYhziWTxsRKseW" target="_blank" rel="noopener noreferrer">Ouvrir l’OS ↗</a></div>
   <p>Chantiers et coûts de CIMENTA CONSTRUCTION uniquement. Transfert par fichier.</p><div class="tools">${btn('Importer les chantiers',importSites)}${btn('Exporter les coûts',exportOS,'primary')}</div></div>
   <section class="paper"><h2>Coûts validés</h2>${data.map(r=>`<div class="row assign"><div>${esc(r.chantier_code)} · ${esc(r.mois.slice(0,7))}<small>${esc(person(r.chef_id))} · ${r.complet?'Complet':'En attente de validation'} · ${esc(r.source)}</small></div><b>${euros(r.cout_valide_ht)} HT</b></div>`).join('')||empty('Aucun relevé validé pour CIMENTA.')}</section>`
 }
 function quick(){
  const staff=peopleList().filter(p=>p.actif)
  const ready=d.habilitations.some(h=>personActive(h.chef_id)&&available(h,day))
  const steps=[['Créer un accès','Intervenants',staff.length,invite,'users'],['Ajouter un chantier','Chantiers',d.chantiers.length,()=>addSite(),'pin'],['Affecter un intervenant','Affectations',d.habilitations.filter(h=>personActive(h.chef_id)&&available(h,day)).length,()=>grant(),'calendar'],['Enregistrer un modèle','Modèles',(d.modeles||[]).length,()=>templateDialog(),'file']]
  return `<section class="shortcuts">${steps.map(([action,l,n,fn,ico])=>control(action,fn,'quicklink',icon(ico)+'<span><small>'+l+' · '+n+'</small>'+action+'</span>'+icon('right'))).join('')}</section>${!ready?'<div class="welcome"><div><small>MISE EN ROUTE</small><h2>'+(!staff.length?'Invitez votre premier intervenant':!d.chantier_societes.length?'Ajoutez un chantier':'Attribuez un chantier et un tarif')+'</h2><p>Une fois l’affectation active, vous pourrez publier la première mission.</p></div>'+btn(!staff.length?'Créer un accès':!d.chantier_societes.length?'Ajouter un chantier':'Affecter',!staff.length?invite:!d.chantier_societes.length?()=>addSite():()=>grant(),'primary')+'</div>':''}`
 }
 function assistedMission(){
  prepare()
  const form=el('assistMission')
  if(form){form.open=true;el('instruction').focus()}
 }
 function prepare(){
  if(!peopleList().some(p=>p.actif))return invite()
  if(!d.chantier_societes.length)return addSite()
  if(!d.habilitations.some(h=>personActive(h.chef_id)&&!h.revoque_le&&h.actif))return grant()
  createMission()
 }
 function render(){
  const inboxOpen=screenArea.querySelector('.inbox')?.open
  const previous=screenArea.dataset.view;actions=[];document.body.classList.toggle('office',admin)
  const initials=((me.prenom||'').slice(0,1)+(me.nom||'').slice(0,1)).toUpperCase()
  el('account').innerHTML=control(api.demo?'Changer de rôle':'Mon compte',accountPanel,'profile',`<span class="avatar">${esc(initials)}</span><span>${api.demo?(admin?'Admin':esc(me.prenom)):esc(me.prenom)}</span>${icon('down')}`)
  const icons=['calendar',admin?'check':'clock','file','users']
  screenArea.dataset.view=selected||view
  screenArea.innerHTML=`<nav class="${admin?'direction':'terrain'}" aria-label="Navigation principale">${tabs.map((t,i)=>(admin&&i===2?control("Créer une mission",prepare,"newMission",icon("add")+"<span>Mission</span>"):"")+control(t,()=>{selected='';expanded=false;view=i;if(i===3)sub='Équipe';notice('');render();window.scrollTo(0,0)},i===view&&(i!==3||sub==='Équipe')?'on':'',icon(icons[i])+'<span>'+t+'</span>')).join('')}${admin?`<div class="resources"><small>Ressources</small>${[['Chantiers','pin'],['Modèles','stack'],['CIMENTA OS','file']].map(([label,glyph])=>control(label,()=>gotoTeam(label),view===3&&sub===label?'on':'',icon(glyph)+label)).join('')}</div>`:''}</nav>
  ${view?'<h1>'+tabs[view]+'</h1>':''}
  <div class="tools filters">${admin&&view!==3?'<select id="chef" aria-label="Chef"><option value="">Tous les chefs</option>'+opts(d.profils.filter(p=>p.role==='chef').map(p=>[p.user_id,person(p.user_id)]),chef)+'</select>':''}
  ${view===1||view===2?'<input id="month" aria-label="Mois" type="month" value="'+month+'">':''}</div>
  ${[planning,hours,reports,rights][view]()}
  <div class="row card"><small id="live">${api.demo?'Démo · Données fictives':api.status()}</small>${btn('Actualiser',()=>refresh(true),'plain')}</div>`
  document.body.classList.toggle('zoomed',expanded&&!selected&&view===0)
  if(inboxOpen!==undefined&&screenArea.querySelector('.inbox'))screenArea.querySelector('.inbox').open=inboxOpen
  const toolbar=screenArea.querySelector('.weekHead .tools:last-child')
  if(toolbar){
   toolbar.prepend(el('chef'))
   for(const node of screenArea.querySelectorAll('.roster .block'))node.title=node.getAttribute('aria-label').slice(7)
   for(const node of screenArea.querySelectorAll('.roster>button'))node.setAttribute('aria-pressed',String(node.classList.contains('chosen')))
  }
  const agendaToggle=screenArea.querySelector('.zoom')
  if(agendaToggle){
   agendaToggle.setAttribute('aria-expanded',String(expanded))
   for(const box of screenArea.querySelectorAll('.roster,.scenic'))box.onclick=e=>{if(!e.target.closest('button,a,input,select')&&!selected)zoom()}
  }
  if(previous!==String(selected||view)){
   screenArea.classList.remove('enter');void screenArea.offsetWidth;screenArea.classList.add('enter')
  }
  const swipe=!expanded&&screenArea.querySelector('.layout')
  if(swipe){
   let start
   swipe.ontouchstart=e=>{start=e.touches[0]}
   swipe.ontouchend=e=>{
    const end=e.changedTouches[0]
    if(start&&Math.abs(start.clientY-end.clientY)<40&&Math.abs(start.clientX-end.clientX)>65){
     const dir=start.clientX>end.clientX?1:-1
     day=shift(day,dir);render()
     if(!matchMedia('(prefers-reduced-motion: reduce)').matches)screenArea.querySelector('.agenda').animate([{transform:'translateX('+dir*48+'px)',opacity:.35},{transform:'none',opacity:1}],{duration:225,easing:'ease-out'})
    }
   }
  }
  if(el('chef'))el('chef').onchange=e=>{chef=e.target.value;selected='';render()}
  if(el('month'))el('month').onchange=e=>{month=e.target.value||month;render()}
  for(const b of document.querySelectorAll('[data-n]')){
   const run=actions[b.dataset.n]
   b.onclick=async()=>{b.disabled=true;notice('');try{await run()}catch(e){notice(message(e))}finally{b.disabled=false}}
  }
 }
 let gesture=null,loading=false
 const pullStart=e=>{
  gesture=!loading&&!modal.open&&window.scrollY<=0&&e.touches.length===1&&!e.target.closest('input,textarea,select,dialog')?e.touches[0]:null
 }
 const pullMove=e=>{
  if(!gesture)return
  const pos=e.touches[0],distance=pos.clientY-gesture.clientY
  if(e.touches.length!==1||distance<0||Math.abs(pos.clientX-gesture.clientX)>30){pullCancel();return}
  if(distance<10)return
  if(e.cancelable)e.preventDefault()
  const hint=el('pullHint')
  hint.hidden=false;hint.dataset.ready=distance>=82?'yes':'no'
  hint.textContent=distance>=82?'Relâchez pour actualiser':'Tirez pour actualiser'
 }
 const pullCancel=()=>{gesture=null;if(!loading&&el('pullHint'))el('pullHint').hidden=true}
 const pullEnd=async()=>{
  const hint=el('pullHint')
  if(!gesture||hint.hidden||hint.dataset.ready!=='yes'){pullCancel();return}
  loading=true;gesture=null;hint.textContent='Actualisation…'
  try{await refresh(true)}finally{loading=false;hint.hidden=true}
 }
 const hint=document.createElement('div');hint.id='pullHint';hint.hidden=true;hint.setAttribute('role','status');document.body.append(hint)
 const pulls={touchstart:pullStart,touchmove:pullMove,touchcancel:pullCancel,touchend:pullEnd}
 for(const [event,fn] of Object.entries(pulls))document.addEventListener(event,fn,{passive:event!=='touchmove'})
 const resized=()=>{if(d&&!modal.open)render()}
 large.addEventListener('change',resized)
 refresh()
 return {refresh,stop(){hint.remove();for(const [event,fn] of Object.entries(pulls))document.removeEventListener(event,fn);document.removeEventListener('keydown',escapeAgenda);document.body.classList.remove('zoomed');large.removeEventListener('change',resized);document.body.classList.remove('office');stopped=true;serial++;d=null;modal.close();screenArea.replaceChildren();el('account').replaceChildren()}}
}
