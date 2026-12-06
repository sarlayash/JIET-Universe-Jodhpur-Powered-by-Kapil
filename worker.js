
const headers = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'self'; script-src 'self' https://www.gstatic.com; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com; frame-src https://picture-connect-with-kapil.firebaseapp.com; style-src 'self' 'unsafe-inline'; img-src 'self' https://*.googleusercontent.com; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    'Referrer-Policy':'no-referrer'};
const ids = {C:50,'C++':54,Java:62,Python:71};
const pagesOrigin = 'https://sarlayash.github.io';
function json(data,status=200) { return Response.json(data,{status,headers}); }
async function registerVisitor(request,db) {
    const visitor = request.headers.get('X-Lab-Visitor');
    if (!db) return null;
    if (visitor && /^[0-9a-f-]{36}$/i.test(visitor)) {
        await db.prepare('INSERT OR IGNORE INTO lab_visitors (id) VALUES (?)').bind(visitor).run();
    }
    return db.prepare('SELECT COUNT(*) AS total FROM lab_visitors').first('total');
}
async function judge(env,path,body) {
    const settings = {headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(4500)};
    if (env.JIET_JUDGE0_TOKEN) settings.headers['X-Auth-Token'] = env.JIET_JUDGE0_TOKEN;
    if (body) {settings.method='POST';settings.body=JSON.stringify(body);}
    const r = await fetch(env.JIET_JUDGE0_URL.replace(/\/+$/,'')+path,settings);
    if (!r.ok) throw Error('Compiler error');
    return r.json();
}
async function runCode(request,env) {
    if (!env.JIET_JUDGE0_URL || !env.DB) return json({error:'The compiler is awaiting configuration.'},503);
    const origin = request.headers.get('Origin');
    if (origin !== new URL(request.url).origin && origin !== pagesOrigin) return json({error:'Use the lab page to run code.'},403);
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({error:'Expected JSON input.'},415);
    const reader = request.body?.getReader();
    if (!reader) return json({error:'Provide a program.'},400);
    const decoder = new TextDecoder();
    let raw = '', size = 0;
    while (true) {
        const {done,value} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 48000) {await reader.cancel();return json({error:'Program is too large.'},413);}
        raw += decoder.decode(value,{stream:true});
    }
    let body;
    try {body=JSON.parse(raw+decoder.decode());} catch {return json({error:'Check the program input.'},400);}
    if (!body || !Object.hasOwn(ids,body.language) || typeof body.code!=='string' || body.code.length>30000 ||
        typeof body.input!=='string' || body.input.length>8000)
        return json({error:'Check the language, source code and input size.'},400);
    const key = request.headers.get('CF-Connecting-IP');
    if (key) {
        const bucket = Math.floor(Date.now()/60000);
        const limit = await env.DB.prepare('INSERT INTO lab_runs (ip, bucket, count) VALUES (?, ?, 1) ON CONFLICT(ip) DO UPDATE SET count = CASE WHEN bucket = excluded.bucket THEN count + 1 ELSE 1 END, bucket = excluded.bucket RETURNING count').bind(key,bucket).first('count');
        if (limit > 8) return json({error:'Run limit reached. Try again in a minute.'},429);
    }
    try {
        const job = await judge(env,'/submissions?base64_encoded=false&wait=false',{
            language_id:ids[body.language],source_code:body.code,stdin:body.input,
            cpu_time_limit:2,wall_time_limit:5,memory_limit:128000,max_file_size:512,enable_network:false
        });
        if (!/^[a-zA-Z0-9-]{12,80}$/.test(job.token ?? '')) throw Error('Missing token');
        for (let i=0;i<9;i++) {
            await new Promise(resolve=>setTimeout(resolve,600));
            const result = await judge(env,'/submissions/'+job.token+'?base64_encoded=false&fields=stdout,stderr,compile_output,status');
            if (result.status?.id>2) return json({status:result.status.description,stdout:result.stdout?.slice(0,8000),
                stderr:result.stderr?.slice(0,8000),compile_output:result.compile_output?.slice(0,8000)});
        }
    } catch {}
    return json({error:'The compiler did not return a result. Try again shortly.'},502);
}
const portal = {
    async fetch(request,env) {
        const url=new URL(request.url);
        const path=url.pathname;
        const now=new Date();
        const day=istDate(now).date;
        if (path==='/api/feedback' && (request.method==='GET' || request.method==='POST')) {
            if (!env.DB) return json({error:'Feedback is temporarily unavailable.'},503);
            if (request.method==='GET') {
                const {results} = await env.DB.prepare('SELECT comment FROM lab_feedback WHERE day = ? AND comment IS NOT NULL ORDER BY created_at DESC, visitor LIMIT 5').bind(day).all();
                return json({comments:results.map(row=>row.comment)});
            }
            let user;
            try {user=await verifiedLearner(request);} catch {return json({error:'Sign-in verification is temporarily unavailable.'},503);}
            if (!user) return json({error:'Sign in with Google to send feedback.'},401);
            const profile=await learnerProfile(env.DB,user,now.getTime(),false);
            if (!profile || profile.locked) return json({error:'An active learner account is required.'},403);
            const anonymousId=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(day+':'+user.uid))),byte=>byte.toString(16).padStart(2,'0')).join('');
            if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({error:'Expected JSON input.'},415);
            const raw=await request.text();
            if (raw.length>1500) return json({error:'Keep your comment under 240 characters.'},413);
            let data;
            try {data=JSON.parse(raw);} catch {return json({error:'Check your feedback and try again.'},400);}
            if (!data || ![data.content,data.delivery].every(value=>Number.isInteger(value) && value>=1 && value<=5))
                return json({error:'Choose a rating from 1 to 5 for both questions.'},400);
            const comment=data.share===true && typeof data.comment==='string' ? data.comment.trim() : '';
            if (comment.length>240 || /[\w.+-]+@[\w.-]+\.[a-z]{2,}|https?:\/\/|(?:\d[\s().+-]*){8}/i.test(comment))
                return json({error:'Use up to 240 characters, without links or contact details.'},400);
            const result=await env.DB.prepare('INSERT OR IGNORE INTO lab_feedback (day,visitor,content,delivery,comment,created_at) VALUES (?,?,?,?,?,?)')
                .bind(day,anonymousId,data.content,data.delivery,comment || null,now.getTime()).run();
            return result.meta.changes ? json({saved:true},201) : json({error:'Feedback for today is already recorded.'},409);
        }
        if (request.method==='GET' && path==='/api/status') {
            let visitors = null;
            try {visitors=await registerVisitor(request,env.DB);} catch {}
            return json({now:now.getTime(),visitors,runner:Boolean(env.DB && env.JIET_JUDGE0_URL)});
        }
        if (['/api/profile','/api/lesson','/api/run','/api/progress','/api/quiz'].includes(path) || path.startsWith('/api/admin/'))
            return accountPortal(request,env,url,now.getTime());
        if (request.method==='GET' && Object.hasOwn(assets,path)) {
            const asset=assets[path];
            const bytes=Uint8Array.from(atob(asset.base64),ch=>ch.charCodeAt(0));
            return new Response(bytes,{headers:{...headers,'Content-Type':asset.type}});
        }
        return json({error:'Page not found.'},404);
    }
};
export default {
    async fetch(request,env) {
        const allowed = request.headers.get('Origin') === pagesOrigin && new URL(request.url).pathname.startsWith('/api/');
        const cors = {
            'Access-Control-Allow-Origin': pagesOrigin,
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Lab-Visitor',
            'Vary': 'Origin'
        };
        if (allowed && request.method === 'OPTIONS') return new Response(null,{status:204,headers:cors});
        let response;
        try {response=await portal.fetch(request,env);} catch (error) {
            console.error('Portal request failed',error.name);
            response=json({error:'The portal could not complete this request. Try again shortly.'},500);
        }
        if (allowed) for (const [key,value] of Object.entries(cors)) response.headers.set(key,value);
        return response;
    }
};

