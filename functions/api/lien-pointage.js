// Le destinataire est toujours relu dans Pointage avec la session de la direction.
export async function onRequestPost({request,env}){
 const result=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}})
 const authorization=request.headers.get('authorization')||''
 if(!authorization.startsWith('Bearer '))return result(401)
 if(!env.BREVO_API_KEY)return result(503)
 try{
  const {id,hash,email}=await request.json()
  if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id)||typeof hash!=='string'||!/^[a-zA-Z0-9_-]{32,160}$/.test(hash))return result(400)
  const api='https://ajvoeinomhjsmwrebeqn.supabase.co'
  const headers={authorization,apikey:'sb_publishable_X5_R9irbl-nX3s4vGTJ60g_Dek6HCIj','Accept-Profile':'pointage'}
  const read=async path=>{
   const response=await fetch(api+path,{headers,redirect:'error'})
   if(!response.ok)throw Error()
   return response.json()
  }
  const me=await read('/auth/v1/user')
  if(!me?.id||me.id===id)return result(403)
  // Session vérifiée par Auth avant lecture de son niveau de sécurité.
  const payload=authorization.slice(7).split('.')[1]?.replace(/-/g,'+').replace(/_/g,'/')
  if(!payload||JSON.parse(atob(payload)).aal!=='aal2')return result(403)
  const rows=await read('/rest/v1/profils?actif=eq.true&supprime_le=is.null&select=user_id,role,email&user_id=in.('+me.id+','+id+')')
  if(!rows.some(r=>r.user_id===me.id&&r.role==='admin'))return result(403)
  const to=rows.find(r=>r.user_id===id&&r.role==='chef')
  if(!to?.email||to.email!==email)return result(403)
  const textContent=['Bonjour,','À votre demande, votre responsable CIMENTA vous envoie ce lien à usage unique pour choisir un nouveau mot de passe.','https://cimenta.fr/pointage/#reinitialisation='+hash,'Si vous n’avez pas demandé ce changement, ignorez cet e-mail et prévenez votre responsable. Ne transférez pas ce lien.','CIMENTA CONSTRUCTION'].join('\n\n')
  const mail=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',redirect:'error',headers:{'api-key':env.BREVO_API_KEY.trim(),'Content-Type':'application/json'},body:JSON.stringify({sender:{name:'CIMENTA CONSTRUCTION',email:'contact@cimenta.fr'},to:[{email:to.email}],subject:'Pointage · Réinitialiser mon mot de passe',textContent})})
  return result(mail.ok?204:502)
 }catch{return result(502)}
}
