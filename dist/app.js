
import {getDailySlot, titles} from './schedule.js';

const main = document.querySelector('#main');
const escape = value => String(value).replace(/[&<>"']/g, char =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key,value) => { try { localStorage.setItem(key,value); } catch {} };
const fullDate = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata', dateStyle:'long'});
const clock = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata', timeStyle:'medium'});
let serverOffset = 0, runner = false;
let name = read('jiet.name') || '';
let activeKey = '', renderVersion = 0;
const now = () => new Date(Date.now()+serverOffset);
const route = () => ['#lesson','#path','#rewards'].includes(location.hash) ? location.hash : '#home';


const googlePortal = 'https://sarlayash.github.io/JIET-Universe-Jodhpur-Powered-by-Kapil/';
const googleHere = location.hostname==='sarlayash.github.io' || location.hostname==='localhost';
const firebaseSdk = 'https://www.gstatic.com/firebasejs/13.4.0/';
const firebaseConfig = {
    apiKey: 'AIzaSyCz6bAcN9kCvU6Fp822wq_W9Jc4hfupS48',
    authDomain: 'picture-connect-with-kapil.firebaseapp.com',
    projectId: 'picture-connect-with-kapil',
    messagingSenderId: '461344041752',
    appId: '1:461344041752:web:be01873e0d4eff25d04c6d'
};
let googleUser = null;
let googleClientPromise;
let changingGoogleSession = false;
function syncGoogleUser(user) {
    const previous = googleUser?.uid;
    googleUser = user;
    if (user?.uid) {
        const displayName = String(user.displayName || '').trim().slice(0,80) || 'Learner';
        const guestName = read('jiet.name') || '';
        const target = 'jiet.progress.google.'+user.uid;
        if (guestName && nameKey(guestName)===nameKey(displayName) && read(target)===null) {
            const previousProgress = read('jiet.progress.'+nameKey(guestName));
            if (previousProgress) write(target,previousProgress);
        }
        name = displayName;
    } else if (previous) {
        name = read('jiet.name') || '';
    }
    if (previous!==googleUser?.uid && !changingGoogleSession) render();
}
function googleClient() {
    if (!googleClientPromise) {
        googleClientPromise = Promise.all([
            import(firebaseSdk+'firebase-app.js'),
            import(firebaseSdk+'firebase-auth.js')
        ]).then(([appSdk,authSdk])=>{
            const auth = authSdk.getAuth(appSdk.initializeApp(firebaseConfig,'jiet-code-lab'));
            authSdk.onAuthStateChanged(auth,syncGoogleUser);
            return {auth,authSdk};
        }).catch(error=>{googleClientPromise=undefined;throw error;});
    }
    return googleClientPromise;
}
function googleError(error) {
    return ({
        'auth/popup-blocked':'Allow sign-in pop-ups for this page and try again.',
        'auth/popup-closed-by-user':'The sign-in window was closed. You can try again.',
        'auth/cancelled-popup-request':'A sign-in window is already open.',
        'auth/unauthorized-domain':'Open the GitHub Pages portal to continue with Google.',
        'auth/network-request-failed':'Google sign-in could not connect. Try again shortly.'
    })[error?.code] || 'Google sign-in is temporarily unavailable. You can still enter your name.';
}
async function useGoogle(button) {
    const status = document.querySelector('#google-status');
    const signingOut = Boolean(googleUser);
    button.disabled=true;
    status.textContent=signingOut?'Signing out…':'Opening Google sign-in…';
    changingGoogleSession=true;
    try {
        const {auth,authSdk}=await googleClient();
        if (signingOut) {
            await authSdk.signOut(auth);
            syncGoogleUser(null);
            render();
        } else {
            const provider=new authSdk.GoogleAuthProvider();
            provider.setCustomParameters({prompt:'select_account'});
            const result=await authSdk.signInWithPopup(auth,provider);
            syncGoogleUser(result.user);
            if (route()==='#lesson') render();
            else location.hash='lesson';
        }
    } catch(error) {
        status.textContent=signingOut?'Sign-out could not finish. Try again.':googleError(error);
        button.disabled=false;
    } finally {changingGoogleSession=false;}
}
const googleButton = () => googleHere ?
    '<button class="secondary" type="button" id="google-action">'+(googleUser?'Sign out of Google':'Continue with Google')+'</button>' :
    '<a class="button secondary" href="'+googlePortal+'">Continue with Google on GitHub Pages</a>';

const nameKey = value => value.normalize('NFKC').toLowerCase();
const profileKey = () => googleUser ? 'jiet.progress.google.'+googleUser.uid : 'jiet.progress.'+nameKey(name);
const visitorId = read('jiet.visitor') || crypto.randomUUID();
write('jiet.visitor',visitorId);
const completed = date => progress().some(([day])=>day===date);
function progress() {
    let records = {};
    try { records = JSON.parse(read(profileKey()) || '{}'); } catch {}
    return Object.entries(records)
        .filter(([date,index])=>/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isInteger(index) && index>=0 && index<titles.length)
        .sort(([a],[b])=>a.localeCompare(b));
}
if (name && !read('jiet.legacyProgressMigrated')) {
    try {
        const legacy = Object.keys(localStorage).filter(key=>/^jiet\.done\.\d{4}-\d{2}-\d{2}$/.test(key) && read(key)==='yes');
        const records = Object.fromEntries(progress());
        for (const key of legacy) {
            const date=key.slice('jiet.done.'.length);
            const days=Math.round((Date.parse(date)-Date.UTC(2026,11,6))/86_400_000);
            const previousLength=date<'2026-12-12' ? 6 : titles.length;
            records[date] ??= ((days%previousLength)+previousLength)%previousLength;
        }
        write(profileKey(),JSON.stringify(records));
        write('jiet.legacyProgressMigrated','yes');
    } catch {}
}
const awards=[
    {title:'First Step',detail:'Complete 1 different lesson',threshold:1,icon:'01',type:'Achievement badge'},
    {title:'Problem Solver',detail:'Complete 6 different lessons',threshold:6,icon:'06',type:'Achievement badge'},
    {title:'JIET Code Lab Completion',detail:'Complete all 12 different lessons',threshold:12,icon:'12',type:'Completion certificate'}
];
function downloadAward(award,earned) {
    const certificate=award.threshold===12;
    const canvas=document.createElement('canvas');
    canvas.width=certificate?1600:1200;
    canvas.height=certificate?1000:1200;
    const g=canvas.getContext('2d');
    const w=canvas.width, h=canvas.height;
    function line(content,y,size,color,face='system-ui',weight='600',max=w-180) {
        g.font=weight+' '+size+'px '+face;
        while (g.measureText(content).width>max && size>24) g.font=weight+' '+(--size)+'px '+face;
        g.fillStyle=color;g.textAlign='center';g.fillText(content,w/2,y,max);
    }
    g.fillStyle='#102a24';g.fillRect(0,0,w,h);
    g.strokeStyle='#d6ed83';g.lineWidth=5;g.strokeRect(42,42,w-84,h-84);
    g.strokeStyle='#557162';g.lineWidth=1;g.strokeRect(58,58,w-116,h-116);
    line('JIET CODE LAB',128,40,'#d6ed83');
    line('JIET Universe, Jodhpur · Powered by Kapil',188,31,'#d9e9de');
    if (!certificate) {
        g.beginPath();g.arc(w/2,396,134,0,Math.PI*2);g.fillStyle='#d6ed83';g.fill();
        line(award.icon,440,108,'#102a24','Georgia','700');
    }
    line(award.type.toUpperCase(),certificate?330:623,31,'#d6ed83');
    line(name,certificate?473:845,certificate?94:68,'#ffffff','Georgia','700');
    line(award.title,certificate?574:747,certificate?62:82,'#ffffff','Georgia','700');
    line(award.detail.replace(/^Complete /,'Completed '),certificate?652:930,36,'#d9e9de');
    line('Earned '+fullDate.format(new Date(earned+'T06:30:00Z')),certificate?808:1040,30,'#d6ed83');
    line('JIET CODE LAB · LEARNER PROGRESS',certificate?886:1095,24,'#d9e9de');
    canvas.toBlob(blob=>{
        if (!blob) return;
        const url=URL.createObjectURL(blob), link=document.createElement('a');
        link.href=url;link.download='JIET-Code-Lab-'+award.title.replaceAll(' ','-')+'.png';
        link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    },'image/png');
}
function drawRewards() {
    if (!name) {
        main.innerHTML='<section class="wrap section">'+intro+'<h2>Rewards</h2><p>Enter your name to see your XP, badges and certificate.</p><a class="button" href="#home">Enter your name</a></section>';
        return;
    }
    const records=progress();
    const milestones=new Map();
    for (const [date,index] of records) if (!milestones.has(index)) milestones.set(index,date);
    const distinct=milestones.size, xp=records.length*100;
    main.innerHTML='<section class="wrap section">'+intro+'<h2>'+escape(name)+'’s rewards</h2><div class="reward-summary card"><div><strong>'+new Intl.NumberFormat('en-IN').format(xp)+' XP</strong><span>100 XP per completed day</span></div><div><strong>'+distinct+' / '+titles.length+'</strong><span>Different lessons completed</span></div></div>'+
        '<p class="where reward-copy">Mark a daily lesson complete to earn XP. Rewards reflect your recorded learning progress on this browser. Download earned awards as PNGs to share on LinkedIn.</p><div class="grid">'+
        awards.map((award,i)=>{
            const unlocked=distinct>=award.threshold;
            return '<article class="card reward-card"><span class="pill">'+(unlocked?'Earned':'Locked')+'</span><p class="eyebrow">'+award.type+'</p><h3>'+award.title+'</h3><p>'+award.detail+'.</p><button type="button" data-award="'+i+'"'+(unlocked?'':' disabled')+'>Download PNG</button></article>';
        }).join('')+'</div></section>';
    main.querySelectorAll('[data-award]:enabled').forEach(button=>button.onclick=()=>{
        const award=awards[Number(button.dataset.award)];
        downloadAward(award,[...milestones.values()][award.threshold-1]);
    });
}

function showDailyComments() {
    const list=document.querySelector('#daily-comments');
    if (!list) return;
    fetch('/api/feedback',{cache:'no-store'}).then(async response=>{
        if (!response.ok) throw Error();
        const {comments}=await response.json();
        list.replaceChildren();
        if (!comments.length) {list.textContent='No public comments yet today.';return;}
        for (const comment of comments.slice(0,5)) {
            const quote=document.createElement('blockquote');
            quote.textContent=comment;
            list.append(quote);
        }
    }).catch(()=>{list.textContent='Today’s comments are temporarily unavailable.';});
}
function feedbackForm() {
    const rating=(field,label)=>'<label for="rating-'+field+'">'+label+'</label><select name="'+field+'" id="rating-'+field+'" required><option value="">Choose 1–5</option>'+
        [1,2,3,4,5].map(n=>'<option value="'+n+'">'+n+'</option>').join('')+'</select>';
    return '<form id="feedback-form"><p>Rate today’s lesson. 1 means poor and 5 means excellent.</p><div class="ratings">'+rating('content','Content')+rating('delivery','Delivery')+'</div>'+
        '<label for="feedback-comment">Optional public comment</label><textarea class="input" id="feedback-comment" name="comment" maxlength="240" placeholder="What helped you learn today?"></textarea>'+
        '<label class="consent"><input type="checkbox" name="share"> Share my comment anonymously on the landing page</label>'+
        '<p class="where status">Keep names, links and contact details out of public comments. Ratings are saved separately from learner names.</p><button type="submit">Submit feedback</button><p class="status" id="feedback-status" role="status"></p></form>';
}
function bindFeedback(slot) {
    const form=document.querySelector('#feedback-form');
    if (!form) return;
    form.onsubmit=async event=>{
        event.preventDefault();
        const status=document.querySelector('#feedback-status'), button=form.querySelector('button');
        const data=new FormData(form);
        const comment=String(data.get('comment')||'').trim(), share=data.has('share');
        if (comment && !share) {status.textContent='Select anonymous sharing to include your comment, or clear the comment to send ratings only.';return;}
        button.disabled=true;status.textContent='Submitting…';
        try {
            const response=await fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json','X-Lab-Visitor':visitorId},
                body:JSON.stringify({content:Number(data.get('content')),delivery:Number(data.get('delivery')),comment,share})});
            const result=await response.json();
            status.textContent=response.ok?'Thanks. Your feedback has been recorded.':result.error || 'Feedback could not be saved.';
            if (response.ok || response.status===409) {write('jiet.feedback.'+slot.date,'yes');button.textContent='Feedback recorded';}
            else button.disabled=false;
        } catch {status.textContent='Feedback is temporarily unavailable. Try again shortly.';button.disabled=false;}
    };
}

const message = slot => slot.open ? 'Open now · Locks at 8:00 pm IST' : 'Lab closed · Opens at 8:00 am IST';
const intro = '<p class="eyebrow">JIET Universe · Jodhpur · Powered by Kapil</p>';

async function sync() {
    try {
        const response = await fetch('/api/status', {headers:{'X-Lab-Visitor':visitorId}, cache:'no-store'});
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
        const data = await response.json();
        if (!Number.isFinite(data.now)) return;
        runner = data.runner;
        serverOffset = data.now-Date.now();
        if (Number.isFinite(data.visitors))
            document.querySelector('#visitors').textContent = new Intl.NumberFormat('en-IN').format(data.visitors) + ' distinct browsers';
    } catch {}
}
const recentVisits = Number(read('jiet.visits') || 0) + 1;
write('jiet.visits',recentVisits);
document.querySelector('#visitors').textContent = recentVisits+' visits on this browser';

function drawHome(slot) {
    const join = name ?
        '<a class="button" href="#lesson">Open daily lab</a> '+(googleUser?'':'<button class="secondary" id="rename" type="button">Change name</button>') :
        '<form class="join" id="join"><label class="sr-only" for="learner">Your name</label><input id="learner" name="learner" placeholder="Enter your name" maxlength="60" autocomplete="given-name" required><button>Begin the journey</button></form>';
    main.innerHTML = '<section class="hero"><div class="wrap hero-grid"><div>'+intro+
        '<h1>One day.<br>One problem.<br><em>One learning.</em></h1><p class="lede">Build your problem-solving skills one day at a time. Start with a familiar situation, see the idea in action, then try it in code.</p>'+
        (name ? '<p>Welcome, '+escape(name)+'.'+(googleUser?' You’re signed in with Google.':'')+'</p>' : '')+join+
        '<div class="google-entry">'+googleButton()+'<p id="google-status" class="status" role="status"></p></div><p class="status">'+message(slot)+'</p></div>'+
        '<figure><img src="assets/hero.jpg" alt="Engineering students working together at a laptop"><figcaption>Data structures &amp; advanced coding</figcaption></figure></div></section>'+
        '<section class="wrap section"><div class="today"><div><p class="eyebrow">Today’s problem</p><h2>'+escape(titles[slot.index])+'</h2><p class="where">'+slot.topic+' · '+fullDate.format(now())+'</p></div><a class="button secondary" href="#lesson">'+(slot.open?'View today’s lab':'View lab hours')+'</a></div>'+
        '<div class="grid"><article class="card"><h3>Understand the problem</h3><p>Use a campus example to see what you’re solving and why it matters.</p></article><article class="card"><h3>Follow the decisions</h3><p>Step through an example and compare three ways to solve it.</p></article><article class="card"><h3>Practise for placements</h3><p>Write code in Java, C, C++ or Python and rehearse your interview explanation.</p></article></div></section>'+
        '<aside class="wrap banner"><img src="assets/jodhpur.jpg" alt="Jodhpur rooftops at dawn with a laptop and notebook in the foreground" loading="lazy"><div><h2>Start with Greedy Algorithms</h2><p>Six sessions that show when a good choice now leads to the best result overall.</p><p><a href="#path">Explore the syllabus</a></p></div></aside>'+
        '<section class="wrap section comments-section"><h2>Today’s learner comments</h2><p class="where">Up to five comments shared anonymously by learners.</p><div id="daily-comments" aria-live="polite">Loading comments…</div></section>';
    showDailyComments();
    document.querySelector('#google-action')?.addEventListener('click',event=>useGoogle(event.currentTarget));
    document.querySelector('#join')?.addEventListener('submit', event => {
        event.preventDefault();
        const input = document.querySelector('#learner');
        name = input.value.trim();
        if (!name) { input.setCustomValidity('Enter your name to begin.'); input.reportValidity(); return; }
        write('jiet.name',name);
        location.hash = 'lesson';
    });
    document.querySelector('#learner')?.addEventListener('input',event=>event.target.setCustomValidity(''));
    document.querySelector('#rename')?.addEventListener('click',()=>{name=''; write('jiet.name',''); render(); document.querySelector('#learner')?.focus();});
}

function drawPath(slot) {
    main.innerHTML = '<section class="wrap section">'+intro+'<h2>Daily coding syllabus</h2><p class="lede">Twelve sessions, with one problem each day. Start with the six Greedy Algorithms lessons, then practise with six applied problems.</p><div class="grid">'+
        titles.map((title,i)=>'<article class="card"><p class="eyebrow">Session '+(i+1)+'</p><h3>'+escape(title)+'</h3>'+
        (i===slot.index?'<a href="#lesson">Today’s lab</a>':'')+'</article>').join('')+'</div>'+
        '<div class="card" style="margin-top:16px"><h3>When does greedy work?</h3><p>A greedy algorithm takes the best available choice according to a rule. You need to show that this choice can be part of an optimal answer. Try the rule on a small example first and look for a counterexample.</p><p>Classic problems include Activity Selection, Huffman Coding and Minimum Spanning Trees. The practical exercises cover Fractional Knapsack, Dijkstra’s Algorithm and Job Sequencing.</p></div></section>';
}
const card = (title,body) => '<section class="card"><h3>'+title+'</h3>'+body+'</section>';
const paragraph = value => '<p>'+escape(value)+'</p>';
const languages = ['Python','Java','C','C++'];
const extension = {Python:'py',Java:'java',C:'c','C++':'cpp'};
const patterns = [
    'Intervals with equal rewards and the goal of attending as many as possible.',
    'A merge costs the sum of two weights, and merged groups can be merged again.',
    'Undirected links with costs, where all locations must connect and extra loops are unnecessary.',
    'A limited capacity, divisible items and a value earned per unit taken.',
    'One starting point and routes with nonnegative costs.',
    'Unit-time jobs, rewards and deadlines, with one job allowed in each time slot.',
    'One shared hall, fixed start and end times, and equal value for every booking.',
    'Each task takes one slot, pays a reward and has a deadline.',
    'Cargo can be split, so compare the value gained per kilogram.',
    'Small optimal answers can build larger ones. A biggest-first note choice can miss the minimum.',
    'Intervals must be combined without losing any covered time. Sort and compare neighbours.',
    'You can remove items from the top only. A tallest stack must shrink before the totals can match.'
];

async function lessonData() {
    const response = await fetch('/api/lesson',{cache:'no-store'});
    if (!response.ok) throw Error('The daily lesson is currently unavailable.');
    return response.json();
}

function drawLesson(slot, payload) {
    const [title,goal,analogy,how,interview,tips,contract,input,expected,ordinary,best,smart,steps,trace,pseudocode,visuals] = payload.lesson;
    const moves = steps.split('|');
    const frames = trace.split('|');
    const groups = ['Ordinary','Best for general input','Smartest when conditions fit'];
    main.innerHTML = '<section class="wrap lesson-head">'+intro+'<p class="eyebrow">'+slot.topic+' · Session '+(slot.index+1)+' of '+titles.length+'</p><h1>'+escape(title)+'</h1><p class="lede">'+escape(goal)+
        '</p><p class="problem-meta"><span class="pill">'+escape(name)+'</span><span class="pill">'+fullDate.format(now())+'</span><span class="pill">'+message(slot)+'</span></p></section>'+
        '<div class="wrap lesson-grid"><div class="stack">'+card('What are we solving?',paragraph(goal)+paragraph(contract)+'<p class="tight"><strong>Sample input</strong></p><pre>'+escape(input)+'</pre><p class="tight"><strong>Expected output</strong></p><pre>'+escape(expected)+'</pre>')+
        card('Why it matters',paragraph(analogy))+card('How to solve it',paragraph(how)+'<p><strong>How to spot the pattern</strong></p>'+paragraph(patterns[slot.index])+'<ol class="simple">'+moves.map(step=>'<li>'+escape(step)+'</li>').join('')+'</ol>')+
        card('Placement readiness',paragraph(interview)+'<p><strong>Practise saying it aloud.</strong> State the choice rule, show why it works, and give the time and space costs.</p>')+
        card('Best practices and tips',paragraph(tips)+'<p>Try a tiny input by hand before coding. Use descriptive names and test the boundaries in the input contract.</p>')+'</div>'+
        '<div class="stack">'+card('Walk through the sample','<div class="stepper" aria-label="Walkthrough steps">'+frames.map((_,i)=>'<button type="button" class="secondary" data-step="'+i+'">'+(i+1)+'</button>').join('')+'</div><div class="trace" aria-live="polite"></div>')+
        card('Flowchart','<ol class="flow">'+['Start',...moves,'End'].map(step=>'<li>'+escape(step)+'</li>').join('')+'</ol>')+
        card('Pseudocode','<pre>'+escape(pseudocode)+'</pre>')+
        card('Coding workspace','<div class="toolbar"><label for="lang">Language</label><select id="lang">'+languages.map(lang=>'<option>'+escape(lang)+'</option>').join('')+
        '</select><button id="load-code" class="secondary">Load solution</button><button id="download" class="secondary">Download code</button></div><label class="sr-only" for="editor">Source code</label><textarea id="editor" class="editor" spellcheck="false" autocapitalize="off"></textarea><label for="stdin">Program input</label><textarea id="stdin" class="input" spellcheck="false">'+escape(input)+
        '</textarea><div class="toolbar"><button id="run"'+(runner?'':' disabled')+'>Run code</button><button id="sample" class="secondary">Show sample result</button></div>'+
        (runner?'<p class="status where">Code and input are sent to the lab’s compiler when you run them.</p>':'<p class="status where">Live execution requires a configured compiler. You can edit, download and inspect the worked sample here.</p>')+
        '<pre id="output" role="status">Output appears here.</pre>')+'</div>'+
        '<div class="full">'+card('Compare approaches','<div class="table-scroll"><table><thead><tr><th scope="col">Approach</th><th scope="col">Method and complexity</th></tr></thead><tbody>'+
        [ordinary,best,smart].map((item,i)=>'<tr><th scope="row">'+groups[i]+'</th><td>'+escape(item)+'</td></tr>').join('')+'</tbody></table></div>')+'</div>'+
        '<div class="full toolbar"><button id="done"'+(completed(slot.date)?' disabled':'')+'>'+(completed(slot.date)?'Completed today':'Mark today complete · +100 XP')+'</button><a class="button secondary" href="#rewards">View rewards</a><span id="done-status" role="status"></span></div>'+
        '<div class="full">'+card('Daily feedback',read('jiet.feedback.'+slot.date)==='yes'?'<p>Today’s feedback was recorded on this browser.</p>':feedbackForm())+'</div></div>';
    const frame = index=>{
        document.querySelector('.trace').innerHTML = '<div class="tokens">'+visuals[index].split(';').map(label=>
            '<span class="'+(label.startsWith('✓')?'selected':label.startsWith('×')?'rejected':'')+'">'+escape(label)+'</span>').join('')+
            '</div><p class="tight">'+escape(frames[index])+'</p>';
        document.querySelectorAll('[data-step]').forEach(button=>button.setAttribute('aria-current',String(Number(button.dataset.step)===index)));
    };
    document.querySelectorAll('[data-step]').forEach(button=>button.onclick=()=>frame(Number(button.dataset.step)));
    frame(0);
    const select = document.querySelector('#lang');
    const editor = document.querySelector('#editor');
    const output = document.querySelector('#output');
    const run = document.querySelector('#run');
    const draft = ()=>'jiet.draft.'+(googleUser?'google.'+googleUser.uid+'.':'')+slot.date+'.'+select.value;
    function restoreDraft() {
        editor.value = read(draft()) ?? ({Python:'# Write your solution here.\n',Java:'public class Main {\n    public static void main(String[] args) {\n    }\n}\n',C:'#include <stdio.h>\nint main(void) {\n    return 0;\n}\n','C++':'#include <iostream>\nint main() {\n    return 0;\n}\n'}[select.value]);
    }
    select.value = languages.includes(read('jiet.lang')) ? read('jiet.lang') : 'Python';
    restoreDraft();
    select.onchange = ()=>{write('jiet.lang',select.value); restoreDraft();};
    editor.oninput = ()=>write(draft(),editor.value);
    editor.onkeydown = event=>{
        if (event.key==='Tab' && event.altKey) {
            event.preventDefault();
            editor.setRangeText('    ',editor.selectionStart,editor.selectionEnd,'end');
            editor.oninput();
        }
    };
    document.querySelector('#load-code').onclick = ()=>{
        if (read(draft()) && editor.value !== payload.code[select.value] && !confirm('Replace your saved draft with the worked solution?')) return;
        editor.value = payload.code[select.value];
        editor.oninput();
        editor.focus();
    };
    document.querySelector('#download').onclick = ()=>{
        const url = URL.createObjectURL(new Blob([editor.value],{type:'text/plain'}));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Main.'+extension[select.value];
        a.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    document.querySelector('#sample').onclick = ()=>{output.textContent='Worked sample result\n'+expected+'\n\n'+frames.at(-1);};
    run.onclick = async ()=>{
        run.disabled = true;
        output.textContent = 'Running…';
        try {
            const response = await fetch('/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({language:select.value,code:editor.value,input:document.querySelector('#stdin').value})});
            const data = await response.json();
            output.textContent = data.error || [data.status,data.compile_output,data.stderr,data.stdout].filter(Boolean).join('\n') || 'Finished with no output.';
        } catch { output.textContent='The compiler is unavailable. Try again shortly.'; }
        finally {run.disabled = false;}
    };
    document.querySelector('#done').onclick = event=>{
        if (completed(slot.date)) return;
        const current=getDailySlot(now());
        if (!current.open || current.date!==slot.date) {render();return;}
        write(profileKey(),JSON.stringify({...Object.fromEntries(progress()),[slot.date]:slot.index}));
        if (!completed(slot.date)) {
            document.querySelector('#done-status').textContent='Your browser could not save progress.';
            return;
        }
        event.target.textContent = 'Completed today';
        event.target.disabled=true;
        document.querySelector('#done-status').textContent = 'You earned 100 XP. Progress saved on this browser.';
    };
    bindFeedback(slot);
}

async function render() {
    const version = ++renderVersion;
    const slot = getDailySlot(now());
    const current = route();
    activeKey = current+slot.date+slot.open;
    document.querySelectorAll('nav a').forEach(a=>a.hash===current ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
    if (current==='#home') {drawHome(slot); return;}
    if (current==='#path') {drawPath(slot); return;}
    if (current==='#rewards') {drawRewards(); return;}
    if (!slot.open || !name) {
        main.innerHTML = '<section class="wrap section simple">'+intro+'<h2>'+ (slot.open?'Enter your name to begin':'The daily lab is closed')+'</h2><p>'+
            (slot.open?'Use your name to start today’s lesson.':'The lab opens every day at 8:00 am and locks at 8:00 pm India Standard Time.')+
            '</p><a class="button" href="#home">Go to home</a></section>';
        return;
    }
    main.innerHTML='<section class="wrap section" role="status">Loading today’s lab…</section>';
    try {
        const payload = await lessonData();
        if (version===renderVersion) drawLesson(slot,payload);
    } catch {
        if (version===renderVersion) main.innerHTML='<section class="wrap section"><h2>Today’s lab is unavailable</h2><a href="#home">Go to home</a></section>';
    }
}
function tick() {
    const time = now();
    const slot = getDailySlot(time);
    document.querySelector('#clock').textContent = clock.format(time)+' IST';
    document.querySelector('#date').textContent = fullDate.format(time);
    if (activeKey!==route()+slot.date+slot.open) render();
}
await sync();
tick();
if (googleHere) googleClient().catch(()=>{});
setInterval(tick,1000);
addEventListener('hashchange',()=>{render();scrollTo(0,0);});
document.addEventListener('visibilitychange',()=>{if (!document.hidden) tick();});

