// Ne mémoriser ni réponse métier ni page d’authentification.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', event => {
 const req=event.request
 if(req.mode!=='navigate'||!req.url.startsWith(self.registration.scope))return
 event.respondWith(fetch(req,{cache:'no-store'}).catch(()=>new Response(
  '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pointage</title><main><h1>Hors connexion</h1><p>Le planning et les heures nécessitent une connexion Internet.</p><a href="./">Réessayer</a></main></html>',
  {headers:{'Content-Type':'text/html;charset=UTF-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})))
})
