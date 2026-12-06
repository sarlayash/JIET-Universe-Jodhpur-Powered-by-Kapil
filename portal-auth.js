
const firebaseProject = 'picture-connect-with-kapil';
const issuer = 'https://securetoken.google.com/'+firebaseProject;
const signingKeysUrl = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let firebaseKeys = {byId:new Map(), expires:0, loaded:0};
let loadingKeys;
const jwtBytes = value => Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),char=>char.charCodeAt(0));
const jwtPart = value => JSON.parse(new TextDecoder().decode(jwtBytes(value)));

async function getFirebaseKey(kid) {
    const now=Date.now();
    const known=firebaseKeys.byId.get(kid);
    if (now<firebaseKeys.expires && (known || now-firebaseKeys.loaded<60000)) return known;
    if (!loadingKeys) {
        loadingKeys=(async()=>{
            const response=await fetch(signingKeysUrl,{signal:AbortSignal.timeout(6000)});
            if (!response.ok) throw Error('Signing keys unavailable');
            const {keys}=await response.json();
            const entries=await Promise.all(keys.filter(key=>key.kty==='RSA' && key.kid).map(async key=>[
                key.kid,await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
            ]));
            const age=Number(response.headers.get('Cache-Control')?.match(/max-age=(\d+)/)?.[1] || 300);
            firebaseKeys={byId:new Map(entries),expires:now+age*1000,loaded:now};
        })().finally(()=>{loadingKeys=undefined;});
    }
    await loadingKeys;
    return firebaseKeys.byId.get(kid);
}

async function verifiedLearner(request) {
    const token=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_.-]{1,8192})$/)?.[1];
    if (!token) return null;
    const segments=token.split('.');
    if (segments.length!==3 || segments.some(part=>!part)) return null;
    let header, identity, signature;
    try {
        header=jwtPart(segments[0]);
        identity=jwtPart(segments[1]);
        signature=jwtBytes(segments[2]);
    } catch {return null;}
    const now=Math.floor(Date.now()/1000);
    if (header?.alg!=='RS256' || typeof header.kid!=='string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(header.kid)
        || identity?.aud!==firebaseProject || identity.iss!==issuer || typeof identity.sub!=='string'
        || !identity.sub || identity.sub.length>128 || !Number.isInteger(identity.exp) || identity.exp<=now
        || !Number.isInteger(identity.iat) || identity.iat>now+30 || !Number.isInteger(identity.auth_time) || identity.auth_time>now+30
        || identity.firebase?.sign_in_provider!=='google.com' || identity.email_verified!==true
        || typeof identity.email!=='string' || !identity.email || identity.email.length>320) return null;
    const key=await getFirebaseKey(header.kid);
    if (!key || !await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,signature,new TextEncoder().encode(segments[0]+'.'+segments[1]))) return null;
    let photo='';
    if (typeof identity.picture==='string' && identity.picture.length<=1500) {
        try {
            const image=new URL(identity.picture);
            if (image.protocol==='https:' && !image.username && !image.password &&
                (image.hostname==='googleusercontent.com' || image.hostname.endsWith('.googleusercontent.com')))
                photo=image.href;
        } catch {}
    }
    return {uid:identity.sub,email:identity.email.toLowerCase(),photo,
        name:(typeof identity.name==='string'?identity.name.trim().slice(0,80):'')||'Learner'};
}

const adminAllowed=(env,user)=>String(env.JIET_ADMIN_EMAILS||'').toLowerCase().split(',').some(email=>email.trim()===user.email);
async function learnerProfile(db,user,now,recordSignIn) {
    if (recordSignIn) {
        await db.prepare('INSERT INTO portal_learners (uid,name,email,joined_at,last_seen) VALUES (?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET name=excluded.name,email=excluded.email,last_seen=excluded.last_seen')
            .bind(user.uid,user.name,user.email,now,now).run();
    }
    return db.prepare('SELECT locked,award_name,linkedin,hackerrank FROM portal_learners WHERE uid=?').bind(user.uid).first();
}
function socialHandle(value,platform) {
    if (typeof value!=='string' || value.length>200) return null;
    let handle=value.trim().replace(/^@/,'');
    if (!handle) return '';
    if (handle.startsWith('https://')) {
        try {
            const link=new URL(handle);
            const host=link.hostname.replace(/^www\./,'');
            if (link.username || link.password || link.port) return null;
            const prefix=platform==='linkedin'?'in':'profile';
            if (host!==platform+'.com') return null;
            const parts=link.pathname.split('/').filter(Boolean);
            if (parts.length===2 && parts[0]===prefix) handle=decodeURIComponent(parts[1]);
            else if (platform==='hackerrank' && parts.length===1) handle=decodeURIComponent(parts[0]);
            else return null;
        } catch {return null;}
    }
    return /^[a-z0-9][a-z0-9_.-]{0,79}$/i.test(handle)?handle:null;
}
async function saveLearnerProfile(request,db,uid) {
    let body;
    try {body=JSON.parse(await request.text());} catch {return json({error:'Invalid profile data.'},400);}
    if (typeof body?.awardName!=='string' || body.awardName.length>80 || /[\u0000-\u001f\u007f]/.test(body.awardName))
        return json({error:'Use up to 80 characters for your award name.'},400);
    const linkedin=socialHandle(body.linkedin,'linkedin'),hackerrank=socialHandle(body.hackerrank,'hackerrank');
    if (linkedin===null || hackerrank===null) return json({error:'Enter a LinkedIn or HackerRank profile handle or its profile URL.'},400);
    const awardName=body.awardName.trim();
    await db.prepare('UPDATE portal_learners SET award_name=?,linkedin=?,hackerrank=? WHERE uid=?').bind(awardName,linkedin,hackerrank,uid).run();
    return json({student:{awardName,linkedin,hackerrank}});
}
async function learnerProgress(db,uid) {
    const {results}=await db.prepare('SELECT session,completed_at FROM portal_completions WHERE uid=? ORDER BY completed_at,session').bind(uid).all();
    return results;
}

async function adminPortal(request,env,user,url,now) {
    if (!adminAllowed(env,user)) return json({error:'This Google account does not have admin access.'},403);
    const db=env.DB;
    if (request.method==='POST' && url.pathname==='/api/admin/account') {
        let action;
        try {action=JSON.parse(await request.text());} catch {return json({error:'Invalid account update.'},400);}
        if (typeof action?.uid!=='string' || !action.uid || action.uid.length>128 || typeof action.locked!=='boolean')
            return json({error:'Invalid account update.'},400);
        if (action.uid===user.uid) return json({error:'You cannot lock or unlock your own admin account here.'},400);
        const target=await db.prepare('SELECT email FROM portal_learners WHERE uid=?').bind(action.uid).first();
        if (!target) return json({error:'Learner account not found.'},404);
        if (adminAllowed(env,target)) return json({error:'Admin accounts are managed in the server allowlist.'},403);
        const locked=action.locked?1:0;
        await db.batch([
            db.prepare('INSERT INTO portal_account_events (actor,target,locked,created_at) SELECT ?,uid,?,? FROM portal_learners WHERE uid=? AND locked<>?')
                .bind(user.uid,locked,now,action.uid,locked),
            db.prepare('UPDATE portal_learners SET locked=? WHERE uid=?').bind(locked,action.uid)
        ]);
        return json({saved:true});
    }
    if (request.method!=='GET' || url.pathname!=='/api/admin/report') return json({error:'Page not found.'},404);
    const query=(url.searchParams.get('q')||'').trim().toLowerCase().slice(0,160);
    const offset=Number(url.searchParams.get('offset')||0);
    if (!Number.isSafeInteger(offset) || offset<0 || offset>1000000) return json({error:'Invalid page.'},400);
    const range='WHERE instr(lower(l.name),?)>0 OR instr(lower(l.email),?)>0';
    const [learners,totals,matching,sessions,ratings,events]=await Promise.all([
        db.prepare('SELECT l.uid,l.name,l.email,l.joined_at,l.last_seen,l.locked,COUNT(c.session) AS completed,GROUP_CONCAT(c.session) AS sessions,'+
            '(SELECT COALESCE(SUM(q.xp),0) FROM portal_quizzes q WHERE q.uid=l.uid) AS quiz_xp,(SELECT COUNT(*) FROM portal_quizzes q WHERE q.uid=l.uid) AS assessments '+
            'FROM portal_learners l LEFT JOIN portal_completions c ON c.uid=l.uid '+range+
            ' GROUP BY l.uid ORDER BY l.joined_at DESC,l.uid LIMIT 50 OFFSET ?').bind(query,query,offset).all(),
        db.prepare('SELECT COUNT(*) AS learners,COALESCE(SUM(locked),0) AS locked,COALESCE(SUM(CASE WHEN last_seen>=? AND locked=0 THEN 1 ELSE 0 END),0) AS active FROM portal_learners').bind(now-15*60000).first(),
        db.prepare('SELECT COUNT(*) AS n FROM portal_learners l '+range).bind(query,query).first('n'),
        db.prepare('SELECT session,COUNT(*) AS completed FROM portal_completions GROUP BY session ORDER BY session').all(),
        db.prepare('SELECT COUNT(*) AS submissions,ROUND(AVG(content),2) AS content,ROUND(AVG(delivery),2) AS delivery FROM lab_feedback WHERE day=?').bind(istDate(new Date(now)).date).first(),
        db.prepare('SELECT e.created_at,e.locked,actor.name AS actor,target.name AS learner FROM portal_account_events e JOIN portal_learners actor ON actor.uid=e.actor JOIN portal_learners target ON target.uid=e.target ORDER BY e.id DESC LIMIT 10').all()
    ]);
    return json({learners:learners.results,totals,matching,sessions:sessions.results,ratings,events:events.results,now});
}

async function accountPortal(request,env,url,now) {
    if (!env.DB) return json({error:'The learner database is temporarily unavailable.'},503);
    let user;
    try {user=await verifiedLearner(request);} catch {return json({error:'Google sign-in could not be verified. Try again shortly.'},503);}
    if (!user) return json({error:'Sign in with Google to continue.'},401);
    const path=url.pathname;
    const record=path==='/api/profile' && request.method==='GET';
    const profile=await learnerProfile(env.DB,user,now,record);
    if (!profile) return json({error:'Open the portal to finish Google sign-in.'},409);
    if (profile.locked) return json({error:'Your learner account is locked. Contact the JIET Code Lab administrator.',locked:true},403);
    if (record) return json({name:user.name,photo:user.photo,admin:adminAllowed(env,user),progress:await learnerProgress(env.DB,user.uid),
        awards:await awardStats(env.DB,user.uid),student:{awardName:profile.award_name||'',linkedin:profile.linkedin||'',hackerrank:profile.hackerrank||''}});
    await env.DB.prepare('UPDATE portal_learners SET last_seen=? WHERE uid=? AND last_seen<?')
        .bind(now,user.uid,now-60000).run();
    if (path.startsWith('/api/admin/')) return adminPortal(request,env,user,url,now);
    if (path==='/api/profile' && request.method==='POST') return saveLearnerProfile(request,env.DB,user.uid);
    if (path==='/api/quiz') return quizPortal(request,env.DB,user,url,now);
    if (request.method==='POST' && path==='/api/progress') {
        let body;
        try {body=JSON.parse(await request.text());} catch {return json({error:'Invalid session.'},400);}
        const incoming=Array.isArray(body?.sessions)?body.sessions:[body?.session];
        if (incoming.length===0 || incoming.length>titles.length || !incoming.every(isSession))
            return json({error:'Invalid session.'},400);
        const result=await env.DB.batch([...new Set(incoming)].map(session=>env.DB.prepare(
            'INSERT OR IGNORE INTO portal_completions (uid,session,completed_at) SELECT uid,?,? FROM portal_learners WHERE uid=? AND locked=0'
        ).bind(session,now,user.uid)));
        return json({added:result.reduce((count,item)=>count+item.meta.changes,0),progress:await learnerProgress(env.DB,user.uid)});
    }
    if (request.method==='GET' && path==='/api/lesson') {
        const input=url.searchParams.get('session');
        const index=input===null?null:Number(input);
        if (input==='' || !isSession(index)) return json({error:'Session not found.'},404);
        return json({topic:topics[index],lesson:lessons[index],
            code:Object.fromEntries(Object.entries(solutions).map(([language,programs])=>[language,programs[index]]))});
    }
    if (request.method==='POST' && path==='/api/run') return runCode(request,env,user.uid);
    return json({error:'Page not found.'},404);
}
const isSession=index=>Number.isInteger(index)&&index>=0&&index<titles.length;

