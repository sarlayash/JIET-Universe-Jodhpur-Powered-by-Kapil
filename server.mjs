
import http from 'node:http';
import {readFile, appendFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {getDailySlot} from './dist/schedule.js';
import {lessons} from './dist/lessons.js';
import {solutions} from './dist/solutions.js';

const visitsFile = new URL('./visitors.log', import.meta.url);
const feedbackDb = new DatabaseSync(fileURLToPath(new URL('./feedback.sqlite',import.meta.url)));
feedbackDb.exec('CREATE TABLE IF NOT EXISTS feedback (day TEXT NOT NULL, visitor TEXT NOT NULL, content INTEGER NOT NULL, delivery INTEGER NOT NULL, comment TEXT, created_at INTEGER NOT NULL, PRIMARY KEY (day, visitor))');
const visitors = new Set((await readFile(visitsFile,'utf8').catch(error=>{
    if (error.code==='ENOENT') return '';
    throw error;
})).split('\n').filter(Boolean));
const files = new Map([
    ['/', ['index.html','text/html; charset=utf-8']],
    ['/style.css', ['style.css','text/css; charset=utf-8']],
    ['/app.js', ['app.js','text/javascript; charset=utf-8']],
    ['/schedule.js', ['schedule.js','text/javascript; charset=utf-8']],
    ['/assets/hero.jpg', ['assets/hero.jpg','image/jpeg']],
    ['/assets/jodhpur.jpg', ['assets/jodhpur.jpg','image/jpeg']]
]);
const runnerUrl = process.env.JIET_JUDGE0_URL?.replace(/\/+$/,'');
const ids = {C:50,'C++':54,Java:62,Python:71};
const limits = new Map();
const publicOrigin = process.env.JIET_ORIGIN;

function reply(res,status,data,type='application/json; charset=utf-8') {
    res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
        'Content-Security-Policy':"default-src 'self'; script-src 'self' https://www.gstatic.com; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com; frame-src https://picture-connect-with-kapil.firebaseapp.com; style-src 'self' 'unsafe-inline'; img-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
        'Referrer-Policy':'no-referrer'});
    res.end(Buffer.isBuffer(data) ? data : JSON.stringify(data));
}
async function readBody(req) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        size += chunk.length;
        if (size > 48000) return null;
        chunks.push(chunk);
    }
    try { return JSON.parse(Buffer.concat(chunks)); } catch { return null; }
}
async function judge(path, request = {}) {
    const headers = {'Content-Type':'application/json'};
    if (process.env.JIET_JUDGE0_TOKEN) headers['X-Auth-Token'] = process.env.JIET_JUDGE0_TOKEN;
    const result = await fetch(runnerUrl+path,{...request,headers,signal:AbortSignal.timeout(7000)});
    if (!result.ok) throw new Error('Compiler request failed');
    return result.json();
}
async function run(body) {
    const job = await judge('/submissions?base64_encoded=false&wait=false',{
        method:'POST',body:JSON.stringify({language_id:ids[body.language],source_code:body.code,stdin:body.input,
            cpu_time_limit:2,wall_time_limit:5,memory_limit:128000,max_file_size:512,enable_network:false})
    });
    if (!/^[a-zA-Z0-9-]{12,80}$/.test(job.token ?? '')) throw new Error('Compiler returned no token');
    for (let i=0;i<10;i++) {
        await new Promise(resolve=>setTimeout(resolve,700));
        const result = await judge('/submissions/'+job.token+'?base64_encoded=false&fields=stdout,stderr,compile_output,status');
        if (result.status?.id > 2) {
            return {status:result.status.description,stdout:result.stdout?.slice(0,8000),
                stderr:result.stderr?.slice(0,8000),compile_output:result.compile_output?.slice(0,8000)};
        }
    }
    throw new Error('Compiler timed out');
}
setInterval(()=>{
    for (const [key,value] of limits) if (Date.now()>=value.expires) limits.delete(key);
},60_000).unref();

http.createServer(async (req,res)=>{
    try {
        const path = new URL(req.url,'http://localhost').pathname;
        const now = new Date();
        const slot = getDailySlot(now);
        if (path==='/api/feedback' && (req.method==='GET' || req.method==='POST')) {
            if (req.method==='GET') {
                const comments=feedbackDb.prepare('SELECT comment FROM feedback WHERE day = ? AND comment IS NOT NULL ORDER BY created_at DESC, visitor LIMIT 5')
                    .all(slot.date).map(row=>row.comment);
                return reply(res,200,{comments});
            }
            if (!slot.open) return reply(res,423,{error:'Feedback opens during the daily lab.'});
            const visitor=req.headers['x-lab-visitor'];
            if (typeof visitor!=='string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(visitor))
                return reply(res,400,{error:'Reload the portal and try again.'});
            if (!req.headers['content-type']?.startsWith('application/json')) return reply(res,415,{error:'Expected JSON input.'});
            const data=await readBody(req);
            if (!data || ![data.content,data.delivery].every(value=>Number.isInteger(value) && value>=1 && value<=5))
                return reply(res,400,{error:'Choose a rating from 1 to 5 for both questions.'});
            const comment=data.share===true && typeof data.comment==='string' ? data.comment.trim() : '';
            if (comment.length>240 || /[\w.+-]+@[\w.-]+\.[a-z]{2,}|https?:\/\/|(?:\d[\s().+-]*){8}/i.test(comment))
                return reply(res,400,{error:'Use up to 240 characters, without links or contact details.'});
            const result=feedbackDb.prepare('INSERT OR IGNORE INTO feedback VALUES (?,?,?,?,?,?)')
                .run(slot.date,visitor.toLowerCase(),data.content,data.delivery,comment || null,now.getTime());
            return result.changes ? reply(res,201,{saved:true}) : reply(res,409,{error:'Feedback for today is already recorded.'});
        }
        if (req.method==='GET' && path==='/api/status') {
            const visitor = req.headers['x-lab-visitor'];
            if (typeof visitor==='string' && /^[0-9a-f-]{36}$/i.test(visitor) && !visitors.has(visitor)) {
                visitors.add(visitor);
                try { await appendFile(visitsFile,visitor+'\n'); }
                catch (error) { visitors.delete(visitor); throw error; }
            }
            return reply(res,200,{now:now.getTime(),visitors:visitors.size,runner:Boolean(runnerUrl)});
        }
        if (req.method==='GET' && path==='/api/lesson') {
            if (!slot.open) return reply(res,423,{error:'The daily lab is closed.'});
            return reply(res,200,{lesson:lessons[slot.index],
                code:Object.fromEntries(Object.entries(solutions).map(([language,programs])=>[language,programs[slot.index]]))});
        }
        if (req.method==='POST' && path==='/api/run') {
            if (!slot.open) return reply(res,423,{error:'The daily lab is closed.'});
            if (!runnerUrl) return reply(res,503,{error:'The compiler is awaiting configuration.'});
            if (req.headers.origin && req.headers.origin !== (publicOrigin || 'http://'+req.headers.host))
                return reply(res,403,{error:'Use the lab page to run code.'});
            if (!req.headers['content-type']?.startsWith('application/json'))
                return reply(res,415,{error:'Expected JSON input.'});
            const key = req.socket.remoteAddress;
            const usage = limits.get(key) || {requests:0,expires:now.getTime()+60_000};
            if (usage.requests>=8 && now.getTime()<usage.expires)
                return reply(res,429,{error:'Run limit reached. Try again in a minute.'});
            if (now.getTime()>=usage.expires) {usage.requests=0; usage.expires=now.getTime()+60_000;}
            limits.set(key,usage);
            usage.requests++;
            const body = await readBody(req);
            if (!body || !Object.hasOwn(ids,body.language) || typeof body.code!=='string' || body.code.length>30000 ||
                typeof body.input!=='string' || body.input.length>8000)
                return reply(res,400,{error:'Check the language, source code and input size.'});
            try { return reply(res,200,await run(body)); }
            catch { return reply(res,502,{error:'The compiler did not return a result. Try again shortly.'}); }
        }
        if (req.method==='GET' && files.has(path)) {
            const [filename,type] = files.get(path);
            return reply(res,200,await readFile(new URL('./dist/'+filename,import.meta.url)),type);
        }
        return reply(res,404,{error:'Page not found.'});
    } catch (error) {
        console.error(error.message);
        if (!res.headersSent) reply(res,500,{error:'The lab could not handle this request.'});
        else res.end();
    }
}).listen(Number(process.env.PORT || 8080),process.env.JIET_HOST || '127.0.0.1',function() {
    console.log('JIET Code Lab: http://'+this.address().address+':'+this.address().port);
});

