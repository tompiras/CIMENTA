'use strict'
// Classement local des créneaux par exemples de formulations françaises.
// Un horaire incertain reste à remplir. Aucun texte n'est envoyé à un service.
const normal=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9:]+/g,' ').trim()
const examples={
 debut:['de @ a','de @ jusqu','de @ jusque','depuis @ a','a @ jusqu','arrivee @','arrive a @','commence a @','debut @','a partir de @','entre @ et','@ a','de @','pris a @','debut a @','@ puis'],
 fin:['a @ avec','a @ sans','jusqu a @','jusque @','fin @','fini a @','termine a @','depart @','parti a @','et @ avec','et @','fin a @','a @ pause','sortie @','jusqu @','a @']
}
function timeClass(before,after){
 const features=(l,r)=>[l.at(-1)+' @',l.slice(-2).join(' ')+' @','@ '+r[0],l.at(-1)+' @ '+r[0]]
 const q=features(before,after)
 const distances=Object.entries(examples).flatMap(([label,seq])=>seq.map(s=>{
  const [a,b]=s.split('@'),v=features(a.trim().split(' '),b.trim().split(' '))
  return {label,score:v.reduce((z,x,i)=>z+(q[i]===x?[3,5,1,3][i]:0),0)}
 })).sort((a,b)=>b.score-a.score).slice(0,3)
 let vote=distances.reduce((z,x)=>z+(x.label==='debut'?x.score:-x.score),0)
 return vote>0?'debut':vote<0?'fin':null
}
function interpret(text,sites,selected){
 let s=normal(text).replace(/\bmidi\b/g,'12h').replace(/\bune demi heure\b/g,'30 minutes').replace(/\bune heure\b/g,'1h')
 const nums=['zero','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix sept','dix huit','dix neuf','vingt','vingt et un','vingt deux','vingt trois']
 for(const n of [23,22,21,19,18,17,...Array.from({length:17},(_,i)=>16-i),20,30,45]){
  const word=nums[n]||({30:'trente',45:'quarante cinq'})[n]
  s=s.replace(new RegExp('\\b'+word+'(?= (?:heures?|minutes?|min)\\b)','g'),String(n))
 }
 s=s.replace(/(\d+) heures? et demie/g,'$1h30').replace(/(\d+) heures? trente/g,'$1h30')
 const date=/\bavant hier\b/.test(s)?shift(today(),-2):/\bhier\b/.test(s)?shift(today(),-1):/\baujourd hui\b/.test(s)?today():selected
 if(/\b(demain|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/.test(s))fail('Choisissez le jour dans le planning et indiquez seulement le chantier et les horaires.')
 const pause=s.match(/pause (?:de )?(\d+)\s*(minutes?|min|h(?:eures?)?)\b/)||s.match(/(?:pause (?:de )?(\d+)\s*(minutes?|min|h(?:eures?)?)\b|(\d+)\s*(minutes?|min|h(?:eures?)?) (?:de )?pause\b)/)
 const pause_min=pause?Number(pause[1]||pause[3])*((pause[2]||pause[4]).startsWith('h')?60:1):0
 if(pause)s=s.replace(pause[0],' ')
 else if(s.includes('pause')&&!s.includes('sans pause'))fail('Précisez la pause en minutes, par exemple « 20 min de pause ».')
 const times=[...s.matchAll(/\b([01]?\d|2[0-3])\s*(?:heures?|h|:)\s*([0-5]\d)?\b/g)].map(m=>({
  value:m[1].padStart(2,'0')+':'+(m[2]||'00'),
  label:timeClass(s.slice(0,m.index).trim().split(' '),s.slice(m.index+m[0].length).trim().split(' '))
 }))
 if(times.length!==2)fail('Indiquez un seul créneau, par exemple « de 8 h à 12 h ».')
 if(times[0].label==='fin'&&times[1].label==='debut')times.reverse()
 const [debut,fin]=times.map(t=>t.value)
 if(fin<=debut||net({debut,fin,pause_min})<=0)fail('La durée semble incorrecte. Vérifiez le créneau et la pause.')
 const names=sites.filter(x=>(' '+s+' ').includes(' '+normal(x.libelle)+' '))
 const ranked=sites.map(x=>({x,n:normal(x.libelle).split(' ').filter(w=>w.length>2&&!['des','les','rue','avenue'].includes(w)&&s.split(' ').includes(w)).length})).sort((a,b)=>b.n-a.n)
 const match=names.length===1?names[0]:ranked[0]?.n>0&&ranked[0].n!==ranked[1]?.n?ranked[0].x:null
 return {date,debut,fin,pause_min,site:match?.id}
}

// Préparation locale par proximité avec les tâches types et les exemples du métier.
function proposeMission(text,people,sites,models,selected){
 const words=t=>new Set(normal(t).split(' ').filter(x=>x.length>2&&!['les','des','une','pour','sur','chez','avec','demain','chantier'].includes(x)))
 const s=normal(text),input=words(text)
 const first=selected||today()
 const date=/\bapres demain\b/.test(s)?shift(today(),2):/\bdemain\b/.test(s)?shift(today(),1):first
 const span=interpret(text.replace(/(?:après[- ]?)?demain/gi,''),sites,date)
 const hits=people.filter(p=>[p.prenom,p.nom,...(normal(p.prenom)==='nicolas'?['nico']:[])].some(n=>n&&input.has(normal(n))))
 const examples=[
  ['Livraison et manutention','livraison manutention livrer réception approvisionnement charger chargement décharger déchargement'],
  ['Gestion et suivi','suivi gestion commandes commander coordination'],
  ['Intervention technique','technique client rendez visite contrôle inspection'],
  ['Évacuation des déchets','évacuation déchets gravats déchetterie évacuer encombrants']
 ]
 const candidates=models.map(x=>[x.valeur,x.libelle+' '+x.valeur]).concat(examples)
 const scores=candidates.map(([task,description])=>{
  const tokens=words(description),common=[...tokens].filter(t=>input.has(t)).length
  return {task,score:common/Math.sqrt(Math.max(1,tokens.size*input.size))}
 }).sort((a,b)=>b.score-a.score)
 const task=scores[0].score>scores[1].score?scores[0].task:''
 const mode=/\bforfait\b/.test(s)?'mission':/\b(heure|horaire)\b/.test(s.replace(/\d+\s*heures?/g,''))?'heure':/\bquart\b/.test(s)?'quart':/\bdemi journee\b/.test(s)?'demi':/\b(journee|par jour)\b/.test(s)?'jour':''
 const amounts=[...text.matchAll(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?\b)/gi)]
 const amount=amounts.length===1&&!/\b(frais|ttc|rembourser)\b/.test(s)?amounts[0][1].replace(',','.'):''
 return {...span,who:hits.length===1?hits[0].user_id:'',task,mode,amount}
}
