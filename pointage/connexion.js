'use strict'
const endpoint='https://ajvoeinomhjsmwrebeqn.supabase.co'
const publicKey='sb_publishable_X5_R9irbl-nX3s4vGTJ60g_Dek6HCIj'
const callback=location.origin+location.pathname
const direction=new URLSearchParams(location.search).has('admin')
// Seule la preuve PKCE temporaire peut passer entre onglets. La session reste dans l’onglet.
const proofKey=k=>k.startsWith('pointage-session-')&&k.endsWith('-code-verifier')
const tabStorage={
 getItem(k){
  if(!proofKey(k))return sessionStorage.getItem(k)
  try{
   const item=JSON.parse(localStorage.getItem(k))
   if(item?.until>Date.now())return item.value
   localStorage.removeItem(k)
  }catch{}
  return sessionStorage.getItem(k)
 },
 setItem(k,value){
  if(proofKey(k)){
   try{
    localStorage.setItem(k,JSON.stringify({value,until:Date.now()+3600000}))
    sessionStorage.removeItem(k)
    return
   }catch{}
  }
  sessionStorage.setItem(k,value)
 },
 removeItem(k){
  if(proofKey(k))try{localStorage.removeItem(k)}catch{}
  sessionStorage.removeItem(k)
 }
}
function clearProofs(all=false){
 try{
  for(const key of Object.keys(localStorage).filter(proofKey)){
   if(all)tabStorage.removeItem(key)
   else tabStorage.getItem(key)
  }
 }catch{}
}
clearProofs()
const client=supabase.createClient(endpoint,publicKey,{
 db:{schema:'pointage'},auth:{storage:tabStorage,storageKey:'pointage-session',flowType:'pkce',detectSessionInUrl:false},
 global:{fetch:(input,opts)=>fetch(input,{...opts,cache:'no-store',referrerPolicy:'no-referrer'})}
})
const auth=client.auth
const unwrap=async req=>{const {data,error}=await req;if(error)throw error;return data}
let ui,channel,interval,debounce,live=false
function quit(){
 ui?.stop();ui=null;clearInterval(interval);clearTimeout(debounce)
 if(channel)client.removeChannel(channel)
 channel=null;live=false
}
async function logout(){
 quit();clearProofs(true);try{await auth.signOut({scope:'local'})}finally{
  for(const k of Object.keys(sessionStorage))if(k.startsWith('pointage-session'))sessionStorage.removeItem(k)
  location.replace(callback)
 }
}
function authPage(title,content){
 screenArea.innerHTML=`<section class="login"><div class="eyebrow">Pointage terrain</div><h1>${title}</h1>${content}<p role="alert" id="authError"></p></section>`
}
function handle(id,fn){
 const node=el(id)
 node[node.tagName==='FORM'?'onsubmit':'onclick']=async e=>{
  e.preventDefault();const button=node.querySelector('button')||node
  button.disabled=true;el('authError').textContent=''
  try{await fn(new FormData(node.tagName==='FORM'?node:undefined))}
  catch(e){if(el('authError'))el('authError').textContent=e.friendly||(e.status===429?'Trop de demandes. Réessayez plus tard, sans redemander plusieurs liens.':e.code==='invalid_credentials'?'Adresse ou mot de passe incorrect. Vous pouvez demander un lien par e-mail.':'Connexion impossible. Vérifiez votre compte ou demandez un nouveau lien.')}
  finally{button.disabled=false}
 }
}
function login(){
 screenArea.hidden=false
 authPage(direction?'Espace admin':'Connexion',`<form id="emailForm">
 <label>Adresse e-mail<input name="email" type="email" autocomplete="username" value="${direction?'contact@cimenta.fr':''}" placeholder="prenom@entreprise.fr" required></label>
 <label>Mot de passe<input name="password" type="password" autocomplete="current-password" required></label>
 <button class="primary wide">Se connecter</button></form>
 <button class="plain" id="link">Mot de passe oublié ?</button>
 <small>Utilisez l’adresse invitée, y compris avec Google.</small><div id="googleSign"></div>
 <details id="install"><summary>Installer sur mon iPhone</summary><ol><li>Dans Safari, touchez Partager.</li><li>Choisissez « Sur l’écran d’accueil ».</li><li>Activez « Ouvrir comme app web » si proposé, puis touchez Ajouter.</li></ol><p>Activez votre compte avec le lien reçu par e-mail. Depuis l’icône, connectez-vous par e-mail ou avec le compte Google correspondant à votre invitation.</p></details>`)
 if(navigator.standalone || matchMedia('(display-mode: standalone)').matches)el('install').remove()
 handle('emailForm',async form=>{
  const email=form.get('email').trim()
  await unwrap(auth.signInWithPassword({email,password:form.get('password')}))
  await enter()
 })
 handle('link',async()=>{
  const input=el('emailForm').elements.email
  if(!input.reportValidity())return
  const email=input.value.trim()
  if(email.toLowerCase()!=='contact@cimenta.fr'&&!direction){
   authPage('Mot de passe oublié ?',`<p>Demandez à votre responsable CIMENTA de vous envoyer un lien de réinitialisation. Ouvrez le dernier e-mail reçu pour choisir votre nouveau mot de passe.</p><p>Vous pouvez aussi vous connecter avec Google en utilisant votre adresse invitée.</p><button id="back" class="primary wide">Retour à la connexion</button>`)
   handle('back',login);return
  }
  const {error}=await auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:callback}})
  if(error?.code==='email_address_not_authorized')fail('Envoi du lien indisponible pour cette adresse. Utilisez Google avec la même adresse ou demandez un lien personnel à votre administrateur.')
  if(error)throw error
  authPage('Consultez vos e-mails',`<p>Pour choisir votre mot de passe, ouvrez uniquement le dernier lien reçu dans ce même navigateur. Si votre messagerie ouvre son propre navigateur, copiez le lien et collez-le dans cet onglet.</p>
   <details><summary>J’ai reçu un code par e-mail</summary><form id="mailCode"><label>Code reçu par e-mail<input name="otp" inputmode="numeric" pattern="[0-9]{6,10}" maxlength="10" autocomplete="one-time-code" required></label><button class="primary wide">Continuer</button></form></details>
   <button id="back" class="plain">Changer d’adresse</button>`)
  handle('mailCode',async f=>{
   await unwrap(auth.verifyOtp({email,token:f.get('otp').trim(),type:'email'}));choosePassword=true
   await enter()
  })
  handle('back',login)
 })
 googleButton(el('googleSign')).catch(()=>{if(el('googleSign'))el('googleSign').textContent='Google indisponible. Utilisez votre adresse invitée.'})
}
let googleReady
async function googleButton(box){
 if(!googleReady)googleReady=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='https://accounts.google.com/gsi/client?hl=fr'
  script.async=true;script.onload=resolve;script.onerror=reject;document.head.append(script)
 })
 await googleReady
 const nonce=crypto.randomUUID()+crypto.randomUUID()
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(nonce))
 if(!box.isConnected)return
 const id=window.google.accounts.id
 id.initialize({
  client_id:'904955611439-ccutt498u71aega8rnm6bq2dcphr40gl.apps.googleusercontent.com',
  nonce:Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join(''),
  auto_select:false,ux_mode:'popup',context:'signin',
  callback:async response=>{
   if(!box.isConnected||!response.credential)return
   try{
    await unwrap(auth.signInWithIdToken({provider:'google',token:response.credential,nonce}))
    choosePassword=false
    await enter()
   }catch{
    if(el('authError'))el('authError').textContent='Connexion Google refusée. Utilisez l’adresse exacte de votre invitation active.'
   }
  }
 })
 id.renderButton(box,{type:'standard',size:'large',theme:'outline',text:'continue_with',locale:'fr',shape:'rectangular',width:Math.min(390,box.clientWidth)})
}
const tables={frais:'id',profils:'user_id',chantiers:'id',societes:'id',habilitations:'id',tarifs:'habilitation_id,unite',planning:'id',declarations:'id',validations:'declaration_id',recap_lignes:'declaration_id',factures:'id',chantier_societes:'chantier_id,societe_id'}
async function readAll(name){
 const rows=[]
 for(;;){
  let q=client.from(name).select(name==='frais'?'id,planning_id,chef_id,libelle,montant,etat,cree':'*',{count:'exact'})
  for(const field of (tables[name]||'id').split(','))q=q.order(field)
  const {data,error,count}=await q.range(rows.length,rows.length+499)
  if(error)throw error
  rows.push(...data)
  if(rows.length===count)return rows
  if(!data.length||count===null||rows.length>count)fail('Lecture incomplète. Actualisez.')
 }
}
function adapter(me){
 return {
  async recoveryFactor(){
   if(me.role!=='admin')fail('Accès réservé à la direction.')
   const level=await unwrap(auth.mfa.getAuthenticatorAssuranceLevel())
   if(level.currentLevel==='aal2')return null
   const factors=await unwrap(auth.mfa.listFactors())
   return factors.totp.find(x=>x.status==='verified')||{setup:true}
  },
  async setupRecovery(){
   return unwrap(auth.mfa.enroll({factorType:'totp',friendlyName:'Pointage '+Date.now(),issuer:'CIMENTA CONSTRUCTION'}))
  },
  async resetAccess(id,factor,code){
   if(factor){
    const {error}=await auth.mfa.challengeAndVerify({factorId:factor.id,code})
    if(error)fail('Code non validé. Vérifiez Google Authenticator.')
   }
   if(me.role!=='admin')fail('Accès réservé à la direction.')
   const {data,error}=await client.functions.invoke('recuperation-terrain',{body:{id}})
   if(error?.context?.status===409)fail('Ce compte n’a pas encore confirmé son adresse. Utilisez son invitation initiale.')
   if(error?.context?.status===429)fail('Un lien vient déjà d’être demandé. Patientez avant de recommencer.')
   if(error||data?.sent!==true)fail('Envoi non confirmé. Le mot de passe reste inchangé.')
  },
  async notify(id,version,etat){
   const {session}=await unwrap(auth.getSession())
   const r=await fetch('/api/avis-mission',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({id,version,etat}),redirect:'error',signal:AbortSignal.timeout(12000)})
   return r.status===204
  },
  async password(){
   quit();choosePassword=true
   try{await enter()}catch{login();el('authError').textContent='Reconnectez-vous pour modifier le mot de passe.'}
  },
  exit:logout,status:()=>live?'Synchronisation active':'Actualisation périodique',
  async load(){
   const data={}
   await Promise.all(Object.keys(tables).filter(t=>t!=='chantier_societes'||me.role==='admin').map(async t=>{data[t]=await readAll(t)}))
   if(me.role==='admin'){data.grille=await readAll('grille_jour');data.modeles=await readAll('modeles');data.os=[]
    for(let i=0;;i+=500){
     const rows=await unwrap(client.rpc('bilan_os').order('cle').range(i,i+499))
     data.os.push(...rows)
     if(rows.length<500)break
    }}
   return data
  },
  async document(path){
   const file=await unwrap(client.storage.from('pointage-documents').download(path))
   saveFile(file,path.split('/').pop())
  },
  async receipt(id){
   const {piece}=await unwrap(client.from('frais').select('piece').eq('id',id).single())
   const [header,data]=piece.split(',')
   const type=header.slice(5,-7),ext={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/heic':'heic'}[type]
   if(!ext)fail('Format non reconnu.')
   saveFile(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type}),'Justificatif-'+id+'.'+ext)
  },
  async write(op,v){
   if(op==='frais'&&me.role==='chef'){
    const r=await client.from('frais').insert(v).select('id').single()
    if(r.error?.code==='23505')fail('Ce justificatif a déjà été transmis.')
    if(r.error)fail('Envoi non confirmé. Vérifiez la mission avant de réessayer.')
    return r.data
   }
   if(op==='suiviFrais'&&me.role==='admin')return unwrap(client.from('frais').update({etat:v.to}).eq('id',v.id).eq('etat',v.from).select('id').single())
   if(op==='valideSite'&&me.role==='admin')return unwrap(client.from('chantiers').update({valide:true}).eq('id',v.id).select('id').single())

   if(op==='inviter'&&me.role==='admin'){
    const {data,error}=await client.functions.invoke('acces-terrain',{body:v})
    if(error||!data?.url?.startsWith('https://cimenta.fr/pointage/#activation='))fail(error?.context?.status===409?'Adresse déjà utilisée. Vérifiez la liste des accès.':'Invitation non confirmée. Actualisez la liste avant de réessayer.')
    return data.url
   }
   if(op==='supprimer'&&me.role==='admin')return unwrap(client.rpc('supprimer_acces',{p_chef:v.id}))
   if(op==='compte'&&me.role==='admin')return unwrap(client.from('profils').update({actif:v.actif}).eq('user_id',v.id).eq('role','chef').eq('actif',!v.actif).select('user_id').single())
   if(op==='chantier'&&me.role==='admin')return unwrap(client.rpc('ouvrir_chantier',v))
   if(op==='modele'&&me.role==='admin')return unwrap(client.from('modeles').insert(v).select('id').single())
   if(op==='oublier'&&me.role==='admin')return unwrap(client.from('modeles').delete().eq('id',v.id).select('id').single())
   if(op==='mission'){
    if(me.role!=='admin')fail('Accès réservé à la direction.')
    const id=crypto.randomUUID(),documents=[],store=client.storage.from('pointage-documents')
    try{
     for(const [i,file] of v.files.entries()){
      const path=id+'/'+(i+1)+'-'+file.name.normalize('NFD').replace(/[^a-zA-Z0-9._-]/g,'_').replace(/\.{2,}/g,'_').slice(-110)
      await unwrap(store.upload(path,file,{upsert:false,cacheControl:'0'}))
      documents.push(path)
     }
    }catch{
     if(documents.length)await store.remove(documents)
     fail('Envoi des pièces impossible. Aucun brouillon créé.')
    }
    const result=await client.from('planning').insert({...v.values,id,documents}).select('id').single()
    if(result.error){
     if(result.status>=400&&result.status<500&&documents.length)await store.remove(documents)
     fail('Création non confirmée. Actualisez le planning avant de recommencer.')
    }
    return result.data
   }
   if(op==='declarer'||op==='retirer'){
    let q=client.from('declarations')
    if(v.id)q=(op==='retirer'?q.delete():q.update(v.values)).eq('id',v.id).eq('version',v.version)
    else q=q.insert(v.values)
    return unwrap(q.select('id').single())
   }
   if(op==='revoquer')return unwrap(client.from('habilitations').update({actif:false,revoque_le:new Date().toISOString(),revoque_par:me.user_id}).eq('id',v.id).eq('actif',true).select('id').single())
   if(op==='autoriser'){
    const table=()=>client.from('habilitations')
    const {id}=await unwrap(table().insert({...v.values,actif:false}).select('id').single())
    try{
     await unwrap(client.from('tarifs').insert(v.rates.map(t=>({...t,habilitation_id:id}))))
     return await unwrap(table().update({actif:true}).eq('id',id).is('revoque_le',null).select('id').single())
    }catch{fail('Activation non confirmée. Actualisez et contrôlez l’affectation avant de recommencer.')}
   }
   if(!['decider','planning_marquer','planning_publier','rapprocher','valider','retourner','corriger_ligne'].includes(op))fail('Action inconnue.')
   const result=await unwrap(client.rpc(op,v))
   if(op==='planning_publier'&&result!==v.p_ids.length)fail('Planning modifié. Actualisez avant de continuer.')
   return result
  }
 }
}
let choosePassword=false
const rules=[
 ['6 caractères minimum',s=>Array.from(s).length>=6],
 ['Une majuscule',s=>/\p{Lu}/u.test(s)],
 ['Un chiffre',s=>/[0-9]/.test(s)],
 ['Un caractère spécial',s=>/[^\p{L}\p{N}\s]/u.test(s)]
]
function checkPassword(value){
 if(!rules.every(([,ok])=>ok(value)))fail('Vérifiez les quatre conditions du mot de passe.')
}
async function passwordPage(me){
 const admin=me.role==='admin'
 const cancel=()=>{choosePassword=false;return enter()}
 const back='<button id="skip" class="plain">Retour à mon espace</button>'
 if(admin){
  const factors=await unwrap(auth.mfa.listFactors())
  const verified=factors.totp.find(x=>x.status==='verified')
  if(verified)return show(verified)
  authPage('Google Authenticator','<p>Associez votre téléphone pour protéger les changements de mot de passe administrateur.</p><button id="setup" class="primary wide">Afficher mon QR code</button>'+back)
  handle('skip',cancel)
  handle('setup',async()=>{
   const factor=await unwrap(auth.mfa.enroll({factorType:'totp',friendlyName:'Pointage '+Date.now(),issuer:'CIMENTA CONSTRUCTION'}))
   show(factor,factor.totp.qr_code)
  })
 }else show()
 function show(factor,qr){
  authPage('Choisir mon mot de passe',`${qr?'<p>Scannez ce QR code dans Google Authenticator. Gardez-le confidentiel.</p><img id="qr" alt="Association Google Authenticator">':''}
   <form id="newPassword"><label>Nouveau mot de passe<input type="password" name="password" aria-describedby="rules" minlength="6" required autocomplete="new-password"></label>
   <ul id="rules" aria-live="polite"></ul>
   ${admin?'<label>Google Authenticator<input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="Code à 6 chiffres" autocomplete="one-time-code" required></label>':''}
   <button class="primary wide">Enregistrer et continuer</button></form>${back}`)
  const input=el('newPassword').elements.password
  const validate=()=>{
   el('rules').innerHTML=rules.map(([label,ok])=>'<li class="'+(ok(input.value)?'met':'')+'">'+(ok(input.value)?'✓ ':'○ ')+label+'</li>').join('')
   el('newPassword').querySelector('button').disabled=!rules.every(([,ok])=>ok(input.value))
  }
  input.oninput=input.onchange=validate
  validate()
  if(qr)el('qr').src=qr
  handle('skip',cancel)
  handle('newPassword',async f=>{
   const value=f.get('password')
   checkPassword(value)
   if(admin){
    const {error}=await auth.mfa.challengeAndVerify({factorId:factor.id,code:f.get('code')})
    if(error)fail('Code non validé. Vérifiez le compte dans Google Authenticator et utilisez un nouveau code.')
    el('qr')?.remove()
   }
   const {error}=await auth.updateUser({password:value})
   if(error)fail(error.code==='same_password'?'Choisissez un mot de passe différent.':'Modification impossible. Vérifiez le mot de passe ou reconnectez-vous.')
   choosePassword=false;await enter();notice('Mot de passe enregistré.')
  })
 }
}
async function enter(){
 const {session}=await unwrap(auth.getSession())
 if(!session)return login()
 el('account').innerHTML='<button class="plain" id="logout">Quitter</button>'
 el('logout').onclick=logout
 const me=await unwrap(client.from('profils').select('*').eq('user_id',session.user.id).maybeSingle())
 if(!me){
  authPage('Accès fermé','<p>Contactez la direction ou reconnectez-vous avec votre adresse invitée.</p><button id="again" class="wide">Changer de compte</button>')
  handle('again',logout);return
 }
 if(!me.actif||!['admin','chef'].includes(me.role))fail('Ce compte n’a pas accès à cet espace.')
 if(choosePassword)return passwordPage(me)
 ui=startUI(adapter(me),me)
 const invalidate=()=>{clearTimeout(debounce);debounce=setTimeout(()=>ui?.refresh(),350)}
 channel=client.channel('pointage-'+me.user_id)
 for(const table of ['planning','declarations','validations'])channel.on('postgres_changes',{event:'*',schema:'pointage',table},invalidate)
 channel.subscribe(status=>{live=status==='SUBSCRIBED';if(el('live'))el('live').textContent=live?'Synchronisation active':'Actualisation périodique';if(live)invalidate()})
 interval=setInterval(()=>{if(!document.hidden)ui?.refresh()},60000)
}
document.addEventListener('visibilitychange',()=>{
 if(ui){
  screenArea.hidden=true
  if(document.hidden){
   if(modal.open&&!el('receipt')&&!el('assistMission'))modal.close()
  }else ui.refresh(!modal.open).finally(()=>{screenArea.hidden=document.hidden})
 }
})
auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){quit();login()}})
function networkState(){
 el('network').hidden=navigator.onLine
 if(navigator.onLine&&ui&&!document.hidden)ui.refresh(!modal.open)
}
window.addEventListener('online',networkState)
window.addEventListener('offline',networkState)
networkState()
async function init(){
 if(location.protocol==='file:')fail('Ouvrez cette application depuis le serveur local.')
 const params=new URLSearchParams(location.search)
 const fragment=new URLSearchParams(location.hash.slice(1))
 if(location.search||location.hash)history.replaceState(null,'',location.pathname)
 if(fragment.has('reinitialisation')){
  const token_hash=fragment.get('reinitialisation')
  authPage('Récupérer mon accès','<p>Continuez uniquement si vous avez demandé ce lien à votre administrateur.</p><button id="recover" class="primary wide">Choisir mon nouveau mot de passe</button>')
  handle('recover',async()=>{
   const {error}=await auth.verifyOtp({token_hash,type:'recovery'})
   if(error)fail('Lien expiré ou déjà utilisé. Demandez un nouveau lien à la direction.')
   choosePassword=true;await enter()
  })
  return
 }
 if(fragment.has('activation')){
  const token_hash=fragment.get('activation')
  authPage('Bienvenue', '<p>Activez votre accès personnel à Pointage.</p><button id="activate" class="primary wide">Choisir mon mot de passe</button>')
  handle('activate',async()=>{
   await unwrap(auth.verifyOtp({token_hash,type:'invite'}))
   choosePassword=true
   await enter()
  })
  return
 }
 if(fragment.has('access_token')){
  if(fragment.get('type')!=='invite'||!fragment.get('refresh_token'))fail('Utilisez le dernier lien envoyé depuis cet appareil.')
  authPage('Activer mon accès',`<p>Confirmez votre adresse professionnelle pour accepter l’invitation.</p>
   <form id="invitation"><label>Adresse invitée<input type="email" name="email" autocomplete="email" required></label><button class="primary wide">Accepter mon invitation</button></form>`)
  handle('invitation',async f=>{
   const access_token=fragment.get('access_token')
   const {user}=await unwrap(auth.getUser(access_token))
   if(!user?.email_confirmed_at||user.email.toLowerCase()!==f.get('email').trim().toLowerCase())fail('L’adresse ne correspond pas à cette invitation.')
   await unwrap(auth.setSession({access_token,refresh_token:fragment.get('refresh_token')}))
   choosePassword=true
   await enter()
  })
  return
 }
 if(params.has('error')||fragment.has('error'))fail('Connexion refusée ou lien expiré. Recommencez avec votre adresse invitée et utilisez uniquement le dernier lien reçu.')
 if(params.has('code')){
  const {data,error}=await auth.exchangeCodeForSession(params.get('code'))
  if(error)fail('Connexion interrompue. Recommencez dans Safari ou Chrome et ouvrez le dernier lien dans le même navigateur sur cet appareil.')
  choosePassword=!data.session?.provider_token
 }
 else if(params.has('token_hash')&&['invite','email','magiclink','recovery'].includes(params.get('type'))){
  const token_hash=params.get('token_hash'),type=params.get('type')
  authPage('Accès personnel','<button class="primary wide" id="accept">Confirmer ma connexion</button>')
  handle('accept',async()=>{await unwrap(auth.verifyOtp({token_hash,type}));choosePassword=true;await enter()});return
 }
 await enter()
}
init().catch(e=>{authPage('Accès indisponible','<p id="reason"></p><button id="restart">Recommencer</button>');el('reason').textContent=e.friendly||'Vérifiez votre invitation ou demandez un nouveau lien.';handle('restart',logout)})

if('serviceWorker' in navigator && location.protocol==='https:' && location.pathname.startsWith('/pointage/')){
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{})
}
