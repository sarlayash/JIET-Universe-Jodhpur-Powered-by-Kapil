
import {readFile,writeFile,mkdir} from 'node:fs/promises';

const path = new URL('./dist/',import.meta.url);
const entries = [
    ['/','index.html','text/html; charset=utf-8'],
    ['/style.css','style.css','text/css; charset=utf-8'],
    ['/app.js','app.js','text/javascript; charset=utf-8'],
    ['/schedule.js','schedule.js','text/javascript; charset=utf-8'],
    ['/sw.js','sw.js','text/javascript; charset=utf-8'],
    ['/manifest.webmanifest','manifest.webmanifest','application/manifest+json; charset=utf-8'],
    ['/assets/icon-192.png','assets/icon-192.png','image/png'],
    ['/assets/icon-512.png','assets/icon-512.png','image/png'],
    ['/assets/hero.jpg','assets/hero.jpg','image/jpeg'],
    ['/assets/jodhpur.jpg','assets/jodhpur.jpg','image/jpeg']
];
const assets = {};
for (const [route,file,type] of entries) {
    assets[route] = {type,base64:(await readFile(new URL(file,path))).toString('base64')};
}
const shared = (await Promise.all(['schedule.js','lessons.js','solutions.js'].map(file=>readFile(new URL(file,path),'utf8'))))
    .map(code=>code.replace(/^export /gm,'')).join('\n');
const worker = (await Promise.all(['portal-quizzes.js','portal-auth.js','worker.js'].map(file=>readFile(new URL(file,import.meta.url),'utf8')))).join('\n');
await mkdir(new URL('server/',path),{recursive:true});
await writeFile(new URL('server/index.js',path),'const assets = '+JSON.stringify(assets)+';\n'+shared+'\n'+worker);

