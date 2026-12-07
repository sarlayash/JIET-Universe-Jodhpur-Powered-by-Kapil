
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

const compilerExplorer = {
    C:{id:'cg142',flags:'-std=c11'},
    'C++':{id:'g142',flags:'-std=c++17'},
    Java:{id:'java2102',flags:''},
    Python:{id:'python312',flags:''}
};
const runnerProvider = env => !env.DB ? null :
    env.JIET_JUDGE0_URL ? 'Judge0' : env.JIET_PUBLIC_RUNNER==='off' ? null : 'Compiler Explorer';

// The remote Java compiler names the input example.java. Remove only top-level
// public modifiers from the submitted copy, preserving byte positions and line numbers.
function javaSourceForRunner(source) {
    const tokens=/\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)|"""(?:\\[\s\S]|(?!""")[\s\S])*?(?:"""|$)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|[A-Za-z_$][\w$]*|[{}]/g;
    let depth=0;
    return source.replace(tokens,token=>{
        if(token==='{') depth++;
        else if(token==='}') depth=Math.max(0,depth-1);
        else if(token==='public' && depth===0) return ' '.repeat(token.length);
        return token;
    });
}
function compilerText(lines) {
    return Array.isArray(lines) ? lines.map(line=>typeof line?.text==='string'?line.text:'')
        .join('\n').replace(/\u001b\[[0-?]*[ -/]*[@-~]/g,'').slice(0,8000) : '';
}
async function runPublic(body) {
    const {id,flags}=compilerExplorer[body.language];
    const request={
        source:body.language==='Java'?javaSourceForRunner(body.code):body.code,
        allowStoreCodeDebug:false,
        options:{
            userArguments:flags,
            compilerOptions:{executorRequest:true},
            filters:{execute:true},
            executeParameters:{args:[],stdin:body.input}
        }
    };
    const response=await fetch('https://godbolt.org/api/compiler/'+id+'/compile',{
        method:'POST',headers:{Accept:'application/json','Content-Type':'application/json','User-Agent':'JIET-Code-Lab'},
        body:JSON.stringify(request),signal:AbortSignal.timeout(25000)
    });
    if(response.status===429 || response.status===503) return json({error:'The compiler is busy. Try again shortly.'},503);
    if(!response.ok) throw Error('Compiler request failed');
    const result=await response.json();
    if(!Number.isInteger(result.code)||typeof result.didExecute!=='boolean') throw Error('Unexpected compiler response');
    const build=result.buildResult;
    if(result.timedOut || build?.timedOut) return json({status:'Time limit exceeded',stdout:compilerText(result.stdout),stderr:compilerText(result.stderr)});
    if(!result.didExecute) return json({status:'Compilation error',compile_output:compilerText(build?.stderr || result.stderr)||compilerText(result.stdout)});
    return json({
        status:result.code===0?'Finished':'Runtime error (exit '+result.code+')',
        stdout:compilerText(result.stdout),
        stderr:compilerText(result.stderr)
    });
}
async function reserveRun(db,key,limit) {
    const bucket=Math.floor(Date.now()/60000);
    const count=await db.prepare('INSERT INTO lab_runs (ip,bucket,count) VALUES (?,?,1) ON CONFLICT(ip) DO UPDATE SET count=CASE WHEN bucket=excluded.bucket THEN count+1 ELSE 1 END,bucket=excluded.bucket WHERE bucket<>excluded.bucket OR count<? RETURNING count')
        .bind(key,bucket,limit).first('count');
    return Number.isInteger(count);
}

async function judge(env,path,body) {
    const settings = {headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(4500)};
    if (env.JIET_JUDGE0_TOKEN) settings.headers['X-Auth-Token'] = env.JIET_JUDGE0_TOKEN;
    if (body) {settings.method='POST';settings.body=JSON.stringify(body);}
    const r = await fetch(env.JIET_JUDGE0_URL.replace(/\/+$/,'')+path,settings);
    if (!r.ok) throw Error('Compiler error');
    return r.json();
}
async function runCode(request,env,uid) {
    const provider=runnerProvider(env);
    if (!provider) return json({error:'The compiler is awaiting configuration.'},503);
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
    if (!body || !Object.hasOwn(ids,body.language) || typeof body.code!=='string' || !body.code.trim() || body.code.length>30000 ||
        typeof body.input!=='string' || body.input.length>8000)
        return json({error:'Check the language, source code and input size.'},400);
    if (!await reserveRun(env.DB,'learner:'+uid,6))
        return json({error:'Your run limit was reached. Try again in a minute.'},429);
    if (provider==='Compiler Explorer' && !await reserveRun(env.DB,'public:total',30))
        return json({error:'The lab’s shared compiler is busy. Try again in a minute.'},429);
    try {
        if (provider==='Compiler Explorer') return await runPublic(body);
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
            const profile=await learnerProfile(env.DB,user,now.getTime(),false,env);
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
            const provider=runnerProvider(env);
            return json({now:now.getTime(),visitors,runner:Boolean(provider),runnerProvider:provider});
        }
        if (['/api/profile','/api/lesson','/api/run','/api/progress','/api/quiz','/api/notifications'].includes(path) || path.startsWith('/api/admin/'))
            return accountPortal(request,env,url,now.getTime());
        if (request.method==='GET' && Object.hasOwn(assets,path)) {
            const asset=assets[path];
            const bytes=Uint8Array.from(atob(asset.base64),ch=>ch.charCodeAt(0));
            return new Response(bytes,{headers:{...headers,'Content-Type':asset.type}});
        }
        return json({error:'Page not found.'},404);
    }
};
async function dailyReminderJob(env) {
    if (!env.DB) return;
    const now=Date.now(), day=istDate(new Date(now)).date;
    if (!learnerWindowOpen(now)) return;
    const {results}=await env.DB.prepare('SELECT l.uid,l.email,COUNT(c.session) AS completed FROM portal_learners l LEFT JOIN portal_completions c ON c.uid=l.uid WHERE l.locked=0 GROUP BY l.uid,l.email').all();
    for (const row of results) {
        const pending=Math.max(0,titles.length-Number(row.completed||0));
        if (pending>0) await dbNoticeOnce(env.DB,env,{uid:row.uid,email:row.email},'daily-'+day,'Daily learning reminder','You have '+pending+' pending session'+(pending===1?'':'s')+'. Complete your notes, problems, wheel and feedback today.',now);
    }
}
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
    },
    async scheduled(event,env,ctx) { ctx.waitUntil(dailyReminderJob(env)); }
};


