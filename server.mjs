
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';

await import('./build-worker.mjs');
const {default:worker}=await import('./dist/server/index.js');
const db=new DatabaseSync(fileURLToPath(new URL('./jiet.sqlite',import.meta.url)));
db.exec('PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS local_migrations (name TEXT PRIMARY KEY)');
const {entries}=JSON.parse(await readFile(new URL('./drizzle/meta/_journal.json',import.meta.url),'utf8'));
for (const {tag} of entries) {
    if (db.prepare('SELECT 1 FROM local_migrations WHERE name=?').get(tag)) continue;
    const sql=await readFile(new URL('./drizzle/'+tag+'.sql',import.meta.url),'utf8');
    db.exec('BEGIN');
    try {
        db.exec(sql);
        db.prepare('INSERT INTO local_migrations VALUES (?)').run(tag);
        db.exec('COMMIT');
    } catch(error) {db.exec('ROLLBACK');throw error;}
}
function statement(sql,params=[]) {
    const query=db.prepare(sql);
    return {
        bind:(...values)=>statement(sql,values),
        first:key=>{const row=query.get(...params);return key?row?.[key]??null:row??null;},
        all:()=>({results:query.all(...params)}),
        run:()=>({meta:{changes:Number(query.run(...params).changes)}})
    };
}
const DB={
    prepare:statement,
    batch(steps) {
        db.exec('BEGIN');
        try {const results=steps.map(step=>step.run());db.exec('COMMIT');return results;}
        catch(error) {db.exec('ROLLBACK');throw error;}
    }
};
http.createServer(async (req,res)=>{
    try {
        const method=req.method;
        const origin=process.env.JIET_ORIGIN || 'http://'+req.headers.host;
        const url=new URL(req.url,origin);
        const requestHeaders=new Headers(req.headers);
        if (req.socket.remoteAddress) requestHeaders.set('CF-Connecting-IP',req.socket.remoteAddress);
        const request=new Request(url,{method,headers:requestHeaders,
            ...(['GET','HEAD'].includes(method)?{}:{body:req,duplex:'half'})});
        const result=await worker.fetch(request,{...process.env,DB});
        res.writeHead(result.status,Object.fromEntries(result.headers));
        res.end(Buffer.from(await result.arrayBuffer()));
    } catch (error) {
        console.error('Local portal request failed',error.name);
        if (!res.headersSent) res.writeHead(500,{'Content-Type':'application/json'});
        res.end(JSON.stringify({error:'The local portal could not complete this request.'}));
    }
}).listen(Number(process.env.PORT || 8080),process.env.JIET_HOST || '127.0.0.1',function(){
    console.log('JIET Code Lab: http://localhost:'+this.address().port);
});

