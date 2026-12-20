// Notifications transactionnelles. L'identité et la date proviennent du serveur.
export async function onRequestPost({request,env}){
 const status=n=>new Response(null,{status:n,headers:{'Cache-Control':'no-store'}})
 const authorization=request.headers.get('authorization')||''
 if(request.headers.get('origin')!=='https://cimenta.fr'||!authorization.startsWith('Bearer '))return status(403)
 if(!env.BREVO_API_KEY)return status(503)
 try{
  const {id,version,etat}=await request.json()
  if(!/^[a-f0-9-]{36}$/.test(id)||!Number.isInteger(version)||!['publie','retire'].includes(etat))return status(400)
  const r=await fetch('https://ajvoeinomhjsmwrebeqn.supabase.co/rest/v1/rpc/avis_mission',{
   method:'POST',redirect:'error',headers:{authorization,apikey:'sb_publishable_X5_R9irbl-nX3s4vGTJ60g_Dek6HCIj','Content-Profile':'pointage','Accept-Profile':'pointage','Content-Type':'application/json'},
   body:JSON.stringify({p_id:id,p_version:version,p_etat:etat})
  })
  if(!r.ok)return status(403)
  const data=await r.json()
  if(!data?.email)return status(409)
  const date=data.jour.split('-').reverse().join('/')+(data.arrivee?' à '+data.arrivee.slice(0,5):'')
  const active=etat==='publie'
  const subject='CIMENTA CONSTRUCTION · '+(active?'Nouvelle mission':'Mission annulée')+' · '+date
  const textContent=['Bonjour,',active?'Une mission vous est proposée pour le '+date+'. Ouvrez votre planning pour consulter les détails et accepter ou refuser la mission.':'La mission prévue le '+date+' a été annulée par la direction.','https://cimenta.fr/pointage/','CIMENTA CONSTRUCTION'].join('\n\n')
  const send=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',redirect:'error',headers:{'api-key':env.BREVO_API_KEY.trim(),'Content-Type':'application/json'},body:JSON.stringify({sender:{name:'CIMENTA CONSTRUCTION',email:'contact@cimenta.fr'},to:[{email:data.email}],subject,textContent})})
  return status(send.ok?204:502)
 }catch{return status(502)}
}
