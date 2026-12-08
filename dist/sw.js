
const cacheName='jiet-learning-shell-2026-12-08-v12';
const shell=['index.html','app.js','schedule.js','style.css','powerbi.css','gmail.css','landing.css','manifest.webmanifest',
    'assets/hero.jpg','assets/jodhpur.jpg','assets/icon-192.png','assets/icon-512.png','assets/visual-morning-real.jpg','assets/visual-shopping-real.jpg','assets/visual-campus.png'];
const root=new URL('./',self.location.href);
const address=file=>new URL(file,root).href;
const allowed=new Set(shell.map(address));
self.addEventListener('install',event=>{
    event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([...allowed])).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
    event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('jiet-learning-shell-')&&key!==cacheName)
        .map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
    const request=event.request;
    if(request.method!=='GET'||!request.url.startsWith(root.href))return;
    const navigation=request.mode==='navigate';
    const url=new URL(request.url);
    if(!navigation&&!allowed.has(url.href))return;
    event.respondWith(fetch(request).catch(()=>caches.match(navigation?address('index.html'):url.href)));
});


