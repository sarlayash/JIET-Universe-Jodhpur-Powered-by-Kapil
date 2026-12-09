
import {istDate, titles, topics} from './schedule.js';

const main = document.querySelector('#main');
const escape = value => String(value).replace(/[&<>"']/g, char =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key,value) => { try { localStorage.setItem(key,value); } catch {} };
const fullDate = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata', dateStyle:'long'});
const clock = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata', timeStyle:'medium'});
let serverOffset = 0, runner = false, runnerName = '';
let name = '';
let activeKey = '', renderVersion = 0;
const now = () => new Date(Date.now()+serverOffset);
const route = () => /^#lesson(?:\/\d+)?$/.test(location.hash) || /^#quiz\/(?:pre|post)\/\d+$/.test(location.hash) || ['#path','#placements','#visual-lab','#rewards','#admin','#profile','#wheel','#notifications'].includes(location.hash) ? location.hash : '#home';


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

let profile = null, profileError = '', authenticating = false;
let offlineMode=false, offlineUid='';
const apiOrigin = location.hostname==='sarlayash.github.io' ? 'https://jiet-code-lab-by-kapil.stableflea2048.chatgpt.site' : '';
const apiUrl = path => apiOrigin+path;
async function apiRequest(path,options={},user=googleUser) {
    const token = await user.getIdToken();
    return fetch(apiUrl(path),{...options,cache:'no-store',headers:{...options.headers,Authorization:'Bearer '+token}});
}
async function apiData(path,options,user) {
    const response=await apiRequest(path,options,user);
    const data=await response.json();
    if (data.locked && profile && (!user || user===googleUser)) {
        write('jiet.offline.active','');
        profile=null;name='';profileError=data.error;
        render();
    }
    if (!response.ok) throw new Error(data.error || 'The portal request failed.');
    return data;
}
const postJson = body => ({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
async function syncGoogleUser(user) {
    if (offlineMode && !navigator.onLine) return;
    offlineMode=false;
    if (!user) {
        googleUser=null;profile=null;name='';profileError='';authenticating=false;
        if(navigator.onLine) write('jiet.offline.active','');
        if (!changingGoogleSession) render();
        return;
    }
    googleUser=user;profile=null;profileError='';authenticating=true;name='';
    if (!changingGoogleSession) render();
    try {
        const current=await apiData('/api/profile',{},user);
        if (googleUser!==user) return;
        let saved=[];
        try {saved=Object.values(JSON.parse(read('jiet.progress.google.'+user.uid)||'{}'));} catch {}
        const marker='jiet.cloudImport.'+user.uid;
        const sessions=[...new Set(saved)].filter(index=>Number.isInteger(index)&&index>=0&&index<titles.length);
        if (sessions.length && !read(marker)) {
            try {
                const migrated=await apiData('/api/progress',postJson({sessions}),user);
                current.progress=migrated.progress;
                write(marker,'yes');
            } catch {}
        }
        if (googleUser!==user) return;
        profile=current;name=current.name;syncOfflineProfile();
    } catch(error) {
        if (googleUser===user) profileError=error.message;
    } finally {
        if (googleUser===user) {
            authenticating=false;
            if (!changingGoogleSession) render();
        }
    }
}
function googleClient() {
    if (!googleClientPromise) {
        googleClientPromise = Promise.all([
            import(firebaseSdk+'firebase-app.js'),
            import(firebaseSdk+'firebase-auth.js')
        ]).then(([appSdk,authSdk])=>{
            const auth = authSdk.getAuth(appSdk.initializeApp(firebaseConfig,'jiet-code-lab'));
            if (read('jiet.pendingSignOut')==='yes') authSdk.signOut(auth).then(()=>write('jiet.pendingSignOut','')).catch(()=>{});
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
    })[error?.code] || 'Google sign-in is temporarily unavailable.';
}
async function useGoogle(button) {
    const status = document.querySelector('#google-status');
    if (offlineMode) {disableOffline();render();return;}
    const signingOut = Boolean(googleUser);
    button.disabled=true;
    status.textContent=signingOut?'Signing out…':'Opening Google sign-in…';
    changingGoogleSession=true;
    try {
        const {auth,authSdk}=await googleClient();
        if (signingOut) {
            await authSdk.signOut(auth);
            await syncGoogleUser(null);
            render();
        } else {
            const provider=new authSdk.GoogleAuthProvider();
            provider.setCustomParameters({prompt:'select_account'});
            const result=await authSdk.signInWithPopup(auth,provider);
            await syncGoogleUser(result.user);
            if (profile && route()==='#home') location.hash='path';
            else render();
        }
    } catch(error) {
        status.textContent=signingOut?'Sign-out could not finish. Try again.':googleError(error);
        button.disabled=false;
    } finally {changingGoogleSession=false;}
}
const googleButton = () => googleHere ?
    '<button class="secondary" type="button" id="google-action">'+(googleUser||offlineMode?'Sign out of Google':'Continue with Google')+'</button>' :
    '<a class="button secondary" href="'+googlePortal+'">Continue with Google on GitHub Pages</a>';

const visitorId=read('jiet.visitor') || crypto.randomUUID();
write('jiet.visitor',visitorId);
const completed=index=>Boolean(profile?.progress.some(item=>item.session===index));
const progress=()=>profile?.progress.map(item=>[istDate(new Date(item.completed_at)).date,item.session]) || [];
const todayKey=()=>istDate(now()).date;
const noteKey=index=>'jiet.notes.'+(googleUser?.uid||offlineUid)+'.'+index;
const dailyChecklist=()=>{
    const today=todayKey();
    const sessions=progress().filter(([date])=>date===today).length;
    const feedback=Boolean(googleUser&&read('jiet.feedback.'+googleUser.uid+'.'+today)==='yes');
    const wheel=Boolean(googleUser&&read('jiet.quiz.'+googleUser.uid+'.daily.'+today));
    const notes=titles.reduce((count,_,i)=>count+(read(noteKey(i))?.trim()?1:0),0);
    return {sessions,feedback,wheel,notes,ready:sessions>=2&&feedback&&wheel&&notes>=2};
};
const awards=[
    {title:'First Step',detail:'Complete 1 different lesson',threshold:1,icon:'01',type:'Achievement badge'},
    {title:'Problem Solver',detail:'Complete 6 different lessons',threshold:6,icon:'06',type:'Achievement badge'},
    {title:'JIET Code Lab Completion',detail:'Complete all 12 different lessons',threshold:12,icon:'12',type:'Completion certificate'},
    {title:'Wheel Starter',detail:'Score 4 or higher on one daily wheel',threshold:1,icon:'★',type:'Achievement badge',wheel:true},
    {title:'Wheel Champion',detail:'Score 4 or higher on five daily wheels',threshold:5,icon:'✦',type:'Achievement badge',wheel:true},
    {title:'Daily Mastery',detail:'Complete two problems, notes, the wheel and feedback today',threshold:1,icon:'◆',type:'Daily certificate',daily:true}
];
function downloadAward(award,earned) {
    const certificate=award.type==='Completion certificate';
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
    line(profile.student?.awardName || name,certificate?473:845,certificate?94:68,'#ffffff','Georgia','700');
    line(award.title,certificate?574:747,certificate?62:82,'#ffffff','Georgia','700');
    line(award.detail.replace(/^Complete /,'Completed '),certificate?652:930,36,'#d9e9de');
    line('Earned '+fullDate.format(new Date(earned)),certificate?808:1040,30,'#d6ed83');
    line('JIET CODE LAB · LEARNER PROGRESS',certificate?886:1095,24,'#d9e9de');
    canvas.toBlob(blob=>{
        if (!blob) return;
        const url=URL.createObjectURL(blob), link=document.createElement('a');
        link.href=url;link.download='JIET-Code-Lab-'+award.title.replaceAll(' ','-')+'.png';
        link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    },'image/png');
}
function drawRewards() {
    if (!profile) {
        main.innerHTML='<section class="wrap section">'+intro+'<h2>Rewards</h2><p>Sign in with Google to see your XP, badges and certificate.</p><a class="button" href="#home">Go to sign-in</a></section>';
        return;
    }
    const records=progress();
    const milestones=new Map();
    for (const [date,index] of records) if (!milestones.has(index)) milestones.set(index,date);
    const distinct=milestones.size, bonus=profile.awards?.bonus||0, xp=records.length*100+bonus;
    const wheelDates=profile.awards?.dailyMedals||[];
    const daily=dailyChecklist();
    main.innerHTML='<section class="wrap section">'+intro+'<h2>'+escape(profile.student?.awardName||name)+'’s rewards</h2><div class="reward-summary card"><div><strong>'+new Intl.NumberFormat('en-IN').format(xp)+' XP</strong><span>Includes '+bonus+' XP from assessments</span></div><div><strong>'+distinct+' / '+titles.length+'</strong><span>Different lessons completed</span></div></div>'+
        '<p class="where reward-copy">Complete every daily requirement to unlock today’s certificate. Download earned awards as PNGs to share on LinkedIn.</p>'+dailyChecklistCard(daily)+'<div class="grid">'+
        awards.map((award,i)=>{
            const unlocked=award.daily?daily.ready:(award.wheel?wheelDates.length:distinct)>=award.threshold;
            return '<article class="card reward-card"><span class="pill">'+(unlocked?'Earned':'Locked')+'</span><p class="eyebrow">'+award.type+'</p><h3>'+award.title+'</h3><p>'+award.detail+'.</p><button type="button" data-award="'+i+'"'+(unlocked?'':' disabled')+'>Download PNG</button></article>';
        }).join('')+'</div></section>';
    main.querySelectorAll('[data-award]:enabled').forEach(button=>button.onclick=()=>{
        const award=awards[Number(button.dataset.award)];
        downloadAward(award,award.wheel?wheelDates[award.threshold-1]:[...milestones.values()][award.threshold-1]+'T06:30:00Z');
    });
}
function dailyChecklistCard(daily) {
    const row=(ok,label,detail)=>'<li class="'+(ok?'done':'pending')+'"><strong>'+(ok?'✓':'○')+' '+label+'</strong><span>'+detail+'</span></li>';
    return '<section class="card daily-checklist"><h3>Today’s completion checklist</h3><p>Two problems, notes, spinning wheel and feedback are required for the daily badge and certificate.</p><ul>'+
        row(daily.sessions>=2,'Two problems','Completed '+daily.sessions+' today')+
        row(daily.notes>=2,'Learning notes','Written for '+daily.notes+' sessions')+
        row(daily.wheel,'Spinning wheel','Five shuffled MCQs completed')+
        row(daily.feedback,'Daily feedback','Content and delivery ratings submitted')+'</ul></section>';
}

function showDailyComments() {
    const list=document.querySelector('#daily-comments');
    if (!list) return;
    fetch(apiUrl('/api/feedback'),{cache:'no-store'}).then(async response=>{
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
    return '<form id="feedback-form"><p>Rate your learning experience today. 1 means poor and 5 means excellent.</p><div class="ratings">'+rating('content','Content')+rating('delivery','Delivery')+'</div>'+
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
            const response=await apiRequest('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({content:Number(data.get('content')),delivery:Number(data.get('delivery')),comment,share})});
            const result=await response.json();
            status.textContent=response.ok?'Thanks. Your feedback has been recorded.':result.error || 'Feedback could not be saved.';
            if (response.ok || response.status===409) {write('jiet.feedback.'+googleUser.uid+'.'+slot.date,'yes');button.textContent='Feedback recorded';}
            else button.disabled=false;
        } catch {status.textContent='Feedback is temporarily unavailable. Try again shortly.';button.disabled=false;}
    };
}

const intro = '<p class="eyebrow">JIET Universe · Jodhpur · Powered by Kapil</p>';
const placementProblems = [  {company:'TCS CodeVita',difficulty:'Easy',title:'First Non-Repeating Character',prompt:'Given a lowercase string, print the first character that appears exactly once, or -1.',pattern:'Frequency map',complexity:'O(n) time · O(26) space',java:'int[] f=new int[26]; for(char ch:s.toCharArray()) f[ch-\'a\']++; for(char ch:s.toCharArray()) if(f[ch-\'a\']==1){System.out.println(ch);return;} System.out.println(-1);',python:'from collections import Counter\nf=Counter(s)\nprint(next((ch for ch in s if f[ch]==1), -1))'},  {company:'HackWithInfy',difficulty:'Easy',title:'Minimum Platforms',prompt:'Given arrival and departure times, find the minimum platforms needed so no train waits.',pattern:'Sort + two pointers',complexity:'O(n log n) time · O(n) space',java:'Arrays.sort(arr); Arrays.sort(dep); int i=0,j=0,cur=0,ans=0; while(i<n){ if(arr[i]<=dep[j]){cur++;ans=Math.max(ans,cur);i++;} else {cur--;j++;} } System.out.println(ans);',python:'arr.sort(); dep.sort(); i=j=cur=ans=0\nwhile i<n:\n    if arr[i]<=dep[j]: cur+=1; ans=max(ans,cur); i+=1\n    else: cur-=1; j+=1\nprint(ans)'},  {company:'Infosys',difficulty:'Easy',title:'Move Zeroes',prompt:'Move every zero to the end of an array while preserving the order of non-zero values.',pattern:'Stable compaction',complexity:'O(n) time · O(1) space',java:'int write=0; for(int x:a) if(x!=0) a[write++]=x; while(write<n) a[write++]=0;',python:'write=0\nfor x in a:\n    if x: a[write]=x; write+=1\na[write:]=[0]*(len(a)-write)'},  {company:'Wipro',difficulty:'Medium',title:'Longest Subarray with Sum K',prompt:'Find the maximum length subarray whose values sum to k.',pattern:'Prefix sum + first index',complexity:'O(n) time · O(n) space',java:'Map<Long,Integer> first=new HashMap<>(); first.put(0L,-1); long sum=0; int best=0; for(int i=0;i<n;i++){sum+=a[i]; first.putIfAbsent(sum,i); if(first.containsKey(sum-k)) best=Math.max(best,i-first.get(sum-k));} System.out.println(best);',python:'first={0:-1}; total=best=0\nfor i,x in enumerate(a):\n    total+=x; first.setdefault(total,i)\n    if total-k in first: best=max(best,i-first[total-k])\nprint(best)'},  {company:'Cognizant',difficulty:'Medium',title:'Merge Overlapping Intervals',prompt:'Merge all overlapping intervals and print the consolidated ranges.',pattern:'Sort by start',complexity:'O(n log n) time · O(n) space',java:'Arrays.sort(a,Comparator.comparingInt(x->x[0])); List<int[]> out=new ArrayList<>(); for(int[] cur:a){if(out.isEmpty()||out.get(out.size()-1)[1]<cur[0]) out.add(cur.clone()); else out.get(out.size()-1)[1]=Math.max(out.get(out.size()-1)[1],cur[1]);}',python:'a.sort(); out=[]\nfor start,end in a:\n    if not out or out[-1][1]<start: out.append([start,end])\n    else: out[-1][1]=max(out[-1][1],end)'},  {company:'Accenture',difficulty:'Medium',title:'Top K Frequent Elements',prompt:'Return the k values with the highest frequency; ties may be returned in any order.',pattern:'Hash map + heap',complexity:'O(n log k) time · O(n) space',java:'Map<Integer,Integer> f=new HashMap<>(); for(int x:a) f.merge(x,1,Integer::sum); PriorityQueue<int[]> q=new PriorityQueue<>(Comparator.comparingInt(x->x[1])); for(var e:f.entrySet()){q.offer(new int[]{e.getKey(),e.getValue()}); if(q.size()>k) q.poll();}',python:'from collections import Counter\nimport heapq\nprint([x for x,_ in Counter(a).most_common(k)])'},  {company:'Deloitte',difficulty:'Medium',title:'Activity Selection',prompt:'Choose the maximum number of non-overlapping activities.',pattern:'Greedy earliest finish',complexity:'O(n log n) time · O(1) extra space',java:'Arrays.sort(a,Comparator.comparingInt(x->x[1])); int count=0,last=Integer.MIN_VALUE; for(int[] x:a) if(x[0]>=last){count++;last=x[1];} System.out.println(count);',python:'a.sort(key=lambda x:x[1]); last=-10**18; ans=0\nfor s,e in a:\n    if s>=last: ans+=1; last=e\nprint(ans)'},  {company:'Amazon',difficulty:'Hard',title:'Minimum Window Substring',prompt:'Find the smallest substring of s containing every character of t, including duplicates.',pattern:'Sliding window',complexity:'O(n) time · O(alphabet) space',java:'int[] need=new int[128]; for(char c:t.toCharArray()) need[c]++; int have=0,left=0,best=Integer.MAX_VALUE,bl=0; for(int right=0;right<s.length();right++){if(need[s.charAt(right)]-->0) have++; while(have==t.length()){if(right-left+1<best){best=right-left+1;bl=left;} if(++need[s.charAt(left++)]>0) have--;}} System.out.println(best==Integer.MAX_VALUE?"":s.substring(bl,bl+best));',python:'need=Counter(t); missing=len(t); left=0; best=(10**9,0,0)\nfor right,ch in enumerate(s):\n    if need[ch]>0: missing-=1\n    need[ch]-=1\n    while missing==0:\n        if right-left+1<best[0]: best=(right-left+1,left,right+1)\n        need[s[left]]+=1\n        if need[s[left]]>0: missing+=1\n        left+=1\nprint(s[best[1]:best[2]] if best[0]<10**9 else "")'},  {company:'Microsoft',difficulty:'Hard',title:'Word Ladder',prompt:'Return the shortest transformation length from beginWord to endWord, changing one letter at a time through the dictionary.',pattern:'BFS shortest path',complexity:'O(N·L²) time · O(N·L) space',java:'Queue<String> q=new ArrayDeque<>(); q.add(begin); Set<String> seen=new HashSet<>(); seen.add(begin); int level=1; while(!q.isEmpty()){for(int z=q.size();z>0;z--){String w=q.poll(); if(w.equals(end)) return level; char[] c=w.toCharArray(); for(int i=0;i<c.length;i++){char old=c[i]; for(char x=\'a\';x<=\'z\';x++){c[i]=x; String v=new String(c); if(dict.contains(v)&&seen.add(v)) q.add(v);} c[i]=old;}} level++;} return 0;',python:'q=deque([(beginWord,1)]); seen={beginWord}\nwhile q:\n    w,d=q.popleft()\n    if w==endWord: return d\n    for i in range(len(w)):\n        for ch in ascii_lowercase:\n            v=w[:i]+ch+w[i+1:]\n            if v in words and v not in seen: seen.add(v); q.append((v,d+1))\nreturn 0'},  {company:'Google',difficulty:'Hard',title:'Course Schedule II',prompt:'Return a valid order to finish all courses from prerequisite pairs, or an empty list if impossible.',pattern:'Topological sort',complexity:'O(V+E) time · O(V+E) space',java:'List<Integer>[] g=new List[n]; int[] in=new int[n]; for(int i=0;i<n;i++)g[i]=new ArrayList<>(); for(int[] p:pre){g[p[1]].add(p[0]);in[p[0]]++;} Queue<Integer> q=new ArrayDeque<>(); for(int i=0;i<n;i++)if(in[i]==0)q.add(i); int[] out=new int[n]; int k=0; while(!q.isEmpty()){int u=q.poll();out[k++]=u;for(int v:g[u])if(--in[v]==0)q.add(v);} System.out.println(k==n?Arrays.toString(out):"[]");',python:'g=[[] for _ in range(n)]; indeg=[0]*n\nfor a,b in prerequisites: g[b].append(a); indeg[a]+=1\nq=deque(i for i in range(n) if indeg[i]==0); order=[]\nwhile q:\n    u=q.popleft(); order.append(u)\n    for v in g[u]: indeg[v]-=1; q.append(v) if indeg[v]==0 else None\nprint(order if len(order)==n else [])'} ,  {company:'IBM',difficulty:'Easy',title:'Job Sequencing with Deadlines',topic:'Greedy Approach',asked:'IBM-style assessment · 2022 public pattern',prompt:'Schedule one job per slot to maximise profit before deadlines.',pattern:'Sort by profit + latest free slot',complexity:'O(n log n) time · O(n) space',tip:'Explain why placing a profitable job as late as possible protects earlier slots.',java:'Arrays.sort(jobs,(a,b)->Integer.compare(b[2],a[2])); boolean[] used=new boolean[maxDeadline+1]; int profit=0; for(int[] job:jobs) for(int slot=Math.min(maxDeadline,job[1]);slot>0;slot--) if(!used[slot]){used[slot]=true;profit+=job[2];break;} System.out.println(profit);',python:'jobs.sort(key=lambda x:-x[2]); used=[False]*(max_deadline+1); profit=0\\nfor _,deadline,value in jobs:\\n    for slot in range(min(max_deadline,deadline),0,-1):\\n        if not used[slot]: used[slot]=True; profit+=value; break\\nprint(profit)'},  {company:'Flipkart',difficulty:'Medium',title:'Maximum Non-Adjacent Sum',topic:'Dynamic Programming',asked:'Flipkart-style interview pattern · 2023 public discussion',prompt:'Choose non-adjacent values to maximise the total reward.',pattern:'1D DP / rolling states',complexity:'O(n) time · O(1) space',tip:'Define skip and take states before coding; test one item and all equal values.',java:'int skip=0,take=0; for(int value:a){int next=Math.max(skip,take); take=skip+value; skip=next;} System.out.println(Math.max(skip,take));',python:'skip=take=0\\nfor value in a:\\n    skip,take=max(skip,take),skip+value\\nprint(max(skip,take))'},  {company:'Google',difficulty:'Hard',title:'Edit Distance',topic:'Dynamic Programming',asked:'Google-style interview pattern · 2021 public discussion',prompt:'Find the minimum edits to transform one word into another.',pattern:'2D DP on prefixes',complexity:'O(mn) time · O(min(m,n)) space',tip:'State the three transitions and explain why each cell represents prefixes.',java:'int[] dp=new int[b.length()+1]; for(int j=0;j<=b.length();j++)dp[j]=j; for(int i=1;i<=a.length();i++){int prev=dp[0]; dp[0]=i; for(int j=1;j<=b.length();j++){int old=dp[j]; dp[j]=a.charAt(i-1)==b.charAt(j-1)?prev:1+Math.min(prev,Math.min(dp[j],dp[j-1])); prev=old;}} System.out.println(dp[b.length()]);',python:'dp=list(range(len(b)+1))\\nfor i,x in enumerate(a,1):\\n    prev,dp[0]=dp[0],i\\n    for j,y in enumerate(b,1):\\n        old=dp[j]; dp[j]=prev if x==y else 1+min(prev,dp[j],dp[j-1]); prev=old\\nprint(dp[-1])'},  {company:'Microsoft',difficulty:'Hard',title:'N-Queens',topic:'Backtracking',asked:'Microsoft-style interview pattern · 2020 public discussion',prompt:'Place n queens so no two queens attack each other, and count valid boards.',pattern:'Backtracking + constraint sets',complexity:'O(n!) time · O(n) space',tip:'Use columns and both diagonal sets for O(1) conflict checks; backtrack after each branch.',java:'void place(int row){if(row==n){count++;return;} for(int col=0;col<n;col++) if(!colUsed[col]&&!diag1[row-col+n]&&!diag2[row+col]){colUsed[col]=diag1[row-col+n]=diag2[row+col]=true; place(row+1); colUsed[col]=diag1[row-col+n]=diag2[row+col]=false;}}',python:'def place(row):\\n    if row==n: return 1\\n    return sum(place(row+1) for col in range(n) if col not in cols)'}];
const capstones = [
    {project:'Campus Interview Slot Optimizer',pattern:'Activity selection',objective:'Maximize non-overlapping recruiter sessions in one interview room.',contract:'Intervals (id,start,end), start < end. End-to-start equality is allowed. Return selected IDs and count.',evidence:'Show the daily schedule, rejected slots, earliest-finish proof, and empty, touching, equal-finish and nested tests.'},
    {project:'University Exam Hall Allocator',pattern:'Interval partitioning',objective:'Use the minimum number of interchangeable halls for simultaneous exams.',contract:'Exam intervals (id,start,end), start < end. Return hall count and hall assignment.',evidence:'Show the hall timetable, peak occupancy lower bound, and all-overlap, no-overlap, equal-start and touching tests.'},
    {project:'Campus Career Fair Deadline Planner',pattern:'Job sequencing with deadlines',objective:'Maximize employer-outreach benefit when each task takes one slot.',contract:'Jobs (id,deadline,profit), positive deadlines and nonnegative profit. Return scheduled jobs and total profit.',evidence:'Show the slot calendar, latest-slot invariant, deadline-one, equal-profit, zero-profit and oversized-deadline tests.'},
    {project:'Corporate Cloud Budget Allocator',pattern:'Fractional knapsack',objective:'Allocate divisible cloud capacity packages for maximum linear value.',contract:'Items (id,cost,value), cost > 0, value >= 0, budget >= 0. Return fractions and total value.',evidence:'Show budget utilization, allocation percentages, zero budget, full budget, equal ratios and fractional remainder tests.'},
    {project:'University Network Backbone',pattern:'Kruskal minimum spanning tree',objective:'Connect buildings with minimum total cable cost.',contract:'Weighted undirected edges. Return MST edges and cost, or report disconnected.',evidence:'Show selected links, cut-property reasoning, disconnected, parallel-edge, equal-weight and single-vertex tests.'},
    {project:'Corporate Service Desk Routing',pattern:'Dijkstra shortest path',objective:'Find the fastest nonnegative route for a field technician.',contract:'Weighted graph with nonnegative weights. Return shortest distance and path, or unreachable.',evidence:'Show route and travel-time summary, stale-heap handling, unreachable, zero-weight, equal-route and source=target tests.'},
    {project:'Placement Portal Data Compressor',pattern:'Huffman coding',objective:'Reduce storage for repeated placement-status symbols with prefix-free codes.',contract:'Positive symbol frequencies. Return codes and weighted bit count. One symbol uses code 0.',evidence:'Show the codebook and decode round trip, with one-symbol, tied-frequency, empty and round-trip tests.'},
    {project:'Corporate Logistics Merge Planner',pattern:'Optimal merge pattern',objective:'Merge shipment reports with minimum total processing cost.',contract:'Nonnegative file sizes. Return merge sequence and total cost.',evidence:'Show the merge tree and compare input-order merging with empty, one-file, zero-size, equal-size and large-sum tests.'},
    {project:'Campus Shuttle Dispatch',pattern:'Greedy two pointers',objective:'Minimize trips when each shuttle carries at most two students and equipment.',contract:'Positive weights, each at most the limit. Return minimum trips and pairings. Reject overweight input.',evidence:'Show the trip manifest and unused capacity for one passenger, all-fit, no-pair and exact-limit tests.'},
    {project:'Corporate Security Coverage Planner',pattern:'Minimum interval covering',objective:'Cover [0,T] with the fewest inspection windows.',contract:'Intervals (id,start,end), start < end, T >= 0. Return selected windows or impossible.',evidence:'Show the coverage frontier and uncovered gaps for gap, T=0, nested and exact-boundary tests.'},
    {project:'Consolidating Meeting Time Slots',pattern:'Interval merging',objective:'Produce a clean calendar with overlapping slots consolidated.',contract:'Start/end pairs. Touching intervals are merged.',evidence:'Show the merged timeline and test empty, nested, touching, unsorted and disjoint slots.'},
    {project:'Equal Stack Sum Game',pattern:'Greedy tallest-stack reduction',objective:'Make three stacks equal by removing from the top.',contract:'Three stacks of positive heights. Return the greatest equal sum.',evidence:'Show each reduction and test already-equal, one empty stack, repeated heights, ties and long stacks.'}
];
const handbookLinks = '<div class="handbook-links"><a class="button secondary" href="handbooks/Greedy_Activity_Selection_Handbook.pdf" download>Download activity handbook</a><a class="button secondary" href="handbooks/Greedy_Placement_Capstone_Handbook.pdf" download>Download capstone handbook</a></div>';
const handbookPanel = '<section class="report-panel handbook-panel"><div class="panel-heading"><div><p class="eyebrow">Imported learning evidence</p><h3>Greedy Algorithms command centre</h3></div><span class="report-chip">PDF handbooks integrated</span></div><div class="kpi-row"><div class="kpi"><strong>SCAN</strong><span>Sort · Compare · Accept · Next</span></div><div class="kpi"><strong>10</strong><span>Placement capstones</span></div><div class="kpi"><strong>100</strong><span>Marks per capstone</span></div><div class="kpi"><strong>6</strong><span>Activity edge cases</span></div></div><div class="handbook-grid"><article><p class="eyebrow">Activity Selection Handbook</p><h4>Seven decisions, one strategy</h4><p>Maximise compatible activities by sorting on finish time, accepting when <code>start ≥ lastEnd</code>, and updating the resource only after acceptance.</p><div class="scan-strip"><span>1 Objective</span><span>2 Sort</span><span>3 Compare</span><span>4 Accept</span><span>5 Update</span></div><p class="where">Includes the A → C → D → F dry run, exchange argument, common traps, Java revision poster and six practice cases.</p></article><article><p class="eyebrow">Placement Capstone Handbook</p><h4>From pattern to portfolio evidence</h4><p>Ten realistic projects cover activity selection, interval partitioning, deadlines, fractional knapsack, MST, shortest paths, Huffman, optimal merge, two pointers and interval covering.</p><div class="capstone-mini-list">'+capstones.slice(0,5).map((item,i)=>'<span><b>'+String(i+1).padStart(2,'0')+'</b>'+escape(item.project)+'</span>').join('')+'</div><p class="where">Every brief includes an input/output contract, acceptance tests, AI mentor prompts and viva questions.</p></article></div>'+handbookLinks+'</section>';

async function sync() {
    try {
        const response = await fetch('/api/status', {headers:{'X-Lab-Visitor':visitorId}, cache:'no-store'});
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
        const data = await response.json();
        if (!Number.isFinite(data.now)) return;
        runner = data.runner;
        runnerName = typeof data.runnerProvider==='string'?data.runnerProvider:'';
        serverOffset = data.now-Date.now();
        if (Number.isFinite(data.visitors))
            document.querySelector('#visitors').textContent = new Intl.NumberFormat('en-IN').format(data.visitors) + ' distinct browsers';
    } catch {}
}
const recentVisits = Number(read('jiet.visits') || 0) + 1;
write('jiet.visits',recentVisits);
document.querySelector('#visitors').textContent = recentVisits+' visits on this browser';


function bindGoogle() {
    document.querySelector('#google-action')?.addEventListener('click',event=>useGoogle(event.currentTarget));
}
function refreshHeader() {
    const count=document.querySelector('#notification-count'), avatar=document.querySelector('#header-avatar'), label=document.querySelector('#header-profile-name'), logout=document.querySelector('#header-logout');
    if (!count||!avatar||!label||!logout) return;
    const signed=Boolean(profile&&googleUser);
    label.textContent=signed?(profile.name||'Learner'):'Profile';
    logout.hidden=!signed;logout.onclick=()=>useGoogle(logout);
    avatar.innerHTML=signed&&profile.photo?'<img src="'+escape(profile.photo)+'" alt="" referrerpolicy="no-referrer">':'◎';
    if (!signed) {count.hidden=true;return;}
    apiData('/api/notifications').then(data=>{const unread=(data.notifications||[]).filter(item=>!item.read_at).length;count.textContent=unread;count.hidden=!unread;}).catch(()=>{count.hidden=true;});
}
function drawNotifications() {
    if (!profile) {showGoogleGate('Notifications sign-in');return;}
    main.innerHTML='<section class="wrap section inbox-page">'+intro+'<div class="inbox-heading"><div><p class="eyebrow">Inbox</p><h2>Notifications</h2><p class="lede">Welcome notes, appreciation, reminders and custom messages in one place.</p></div><div class="toolbar"><button class="secondary" type="button" id="mark-notifications-read">Mark all as read</button><a class="button secondary" href="#profile">Open profile</a></div></div><div id="notification-status" class="status" role="status"></div><div id="notification-inbox" class="mail-list"><p>Loading messages…</p></div></section>';
    const renderInbox=data=>{const list=data.notifications||[],box=document.querySelector('#notification-inbox');box.innerHTML=list.length?list.map(item=>'<article class="mail-row '+(item.read_at?'read':'unread')+'"><div class="mail-avatar">'+(item.kind==='welcome'?'✦':item.kind==='appreciation'?'♥':item.kind==='reminder'?'⏰':'✉')+'</div><div class="mail-copy"><div class="mail-meta"><strong>'+escape(item.title)+'</strong><time>'+new Date(item.created_at).toLocaleDateString('en-IN')+'</time></div><p>'+escape(item.body)+'</p><span class="mail-tag">'+escape(item.kind)+'</span></div></article>').join(''):'<div class="empty-inbox"><strong>You’re all caught up.</strong><p>No new messages yet.</p></div>';refreshHeader();};
    document.querySelector('#mark-notifications-read').onclick=async()=>{const button=document.querySelector('#mark-notifications-read'),status=document.querySelector('#notification-status');button.disabled=true;try{await apiData('/api/notifications/read',postJson({all:true}));status.textContent='All notifications marked as read.';const data=await apiData('/api/notifications');renderInbox(data);}catch(error){status.textContent=error.message;button.disabled=false;}};
    apiData('/api/notifications').then(renderInbox).catch(()=>{document.querySelector('#notification-inbox').innerHTML='<p class="where">Notifications are temporarily unavailable.</p>';});
}
const visualChallenges=[
 {image:'assets/visual-morning-real.jpg',title:'Morning Routine: Choose the Most Productive Blocks',story:'A learner chooses non-overlapping morning blocks. Finishing early leaves more room for the next useful activity.',pattern:'Activity selection',xp:60,questions:[['Which greedy rule gives the best number of compatible blocks?',['Choose the earliest finishing block','Choose the longest block','Choose the latest starting block','Choose the first listed block'],0],['What should be checked before accepting a block?',['start >= lastEnd','start <= lastEnd','end <= lastStart','duration == 0'],0],['What is the usual complexity after sorting?',['O(n log n)','O(1)','O(log n)','O(n²) always'],0]],tests:[['Input','5\\n1 3\\n2 5\\n4 6\\n6 7\\n5 9','Output','3']],solutions:{Java:`import java.io.*;\nimport java.util.*;\npublic class Solution {\n  public static void main(String[] args) throws Exception {\n    BufferedReader br=new BufferedReader(new InputStreamReader(System.in));\n    int n=Integer.parseInt(br.readLine().trim()); int[][] a=new int[n][2];\n    for(int i=0;i<n;i++){String[] p=br.readLine().trim().split("\\\\s+");a[i][0]=Integer.parseInt(p[0]);a[i][1]=Integer.parseInt(p[1]);}\n    Arrays.sort(a,Comparator.comparingInt(x->x[1])); int last=Integer.MIN_VALUE,count=0;\n    for(int[] x:a) if(x[0]>=last){count++;last=x[1];}\n    System.out.println(count);\n  }\n}` ,C:`#include <stdio.h>\n#include <stdlib.h>\ntypedef struct{int s,e;} A;\nint cmp(const void*x,const void*y){return ((A*)x)->e-((A*)y)->e;}\nint main(){int n;scanf("%d",&n);A a[n];for(int i=0;i<n;i++)scanf("%d%d",&a[i].s,&a[i].e);qsort(a,n,sizeof(A),cmp);int last=-2147483648,c=0;for(int i=0;i<n;i++)if(a[i].s>=last){c++;last=a[i].e;}printf("%d\\n",c);}` , 'C++':`#include <bits/stdc++.h>\nusing namespace std;\nint main(){int n;cin>>n;vector<pair<int,int>> a(n);for(auto&x:a)cin>>x.first>>x.second;sort(a.begin(),a.end(),[](auto&x,auto&y){return x.second<y.second;});int last=INT_MIN,c=0;for(auto x:a)if(x.first>=last){++c;last=x.second;}cout<<c<<"\\n";}` ,Python:`import sys\ndata=list(map(int,sys.stdin.read().split())); n=data[0]; a=list(zip(data[1::2],data[2::2])); a.sort(key=lambda x:x[1]); last=-10**18; ans=0\nfor start,end in a:\n    if start>=last: ans+=1; last=end\nprint(ans)`}},
 {image:'assets/visual-shopping-real.jpg',title:'Smart Shopping: Maximise Value in a Limited Basket',story:'A shopper has limited carrying capacity. Pick the most value per kilogram first; divisible items make this greedy choice safe.',pattern:'Fractional knapsack',xp:60,questions:[['What ranking should be used for divisible items?',['Value / weight descending','Weight descending','Total weight ascending','Input order'],0],['Why may an item be split?',['The contract allows fractions','All items are free','Capacity is unlimited','Every item weighs one'],0],['When should the greedy scan stop?',['When capacity becomes zero','After the first item','When value is negative only','Never'],0]],tests:[['Input','3 10\\n6 60\\n4 40\\n8 32','Output','92.00']],solutions:{Java:`import java.io.*;import java.util.*;\npublic class Solution{public static void main(String[]z)throws Exception{BufferedReader b=new BufferedReader(new InputStreamReader(System.in));String[]h=b.readLine().split("\\\\s+");int n=Integer.parseInt(h[0]);double cap=Double.parseDouble(h[1]);double[][]a=new double[n][2];for(int i=0;i<n;i++){String[]p=b.readLine().split("\\\\s+");a[i][0]=Double.parseDouble(p[0]);a[i][1]=Double.parseDouble(p[1]);}Arrays.sort(a,(x,y)->Double.compare(y[1]/y[0],x[1]/x[0]));double ans=0;for(double[]x:a){double take=Math.min(cap,x[0]);ans+=take*x[1]/x[0];cap-=take;if(cap==0)break;}System.out.printf("%.2f%n",ans);}}`,C:`#include <stdio.h>\nint main(){int n;double c;scanf("%d%lf",&n,&c);double w[100],v[100];for(int i=0;i<n;i++)scanf("%lf%lf",&w[i],&v[i]);for(int i=0;i<n;i++)for(int j=i+1;j<n;j++)if(v[i]/w[i]<v[j]/w[j]){double t=w[i];w[i]=w[j];w[j]=t;t=v[i];v[i]=v[j];v[j]=t;}double ans=0;for(int i=0;i<n&&c>0;i++){double take=w[i]<c?w[i]:c;ans+=take*v[i]/w[i];c-=take;}printf("%.2f\\n",ans);}`,'C++':`#include <bits/stdc++.h>\nusing namespace std;struct I{double w,v;};int main(){int n;double c;cin>>n>>c;vector<I>a(n);for(auto&x:a)cin>>x.w>>x.v;sort(a.begin(),a.end(),[](I x,I y){return x.v/x.w>y.v/y.w;});double ans=0;for(auto x:a){double t=min(c,x.w);ans+=t*x.v/x.w;c-=t;if(c==0)break;}cout<<fixed<<setprecision(2)<<ans<<"\\n";}` ,Python:`import sys\nd=list(map(float,sys.stdin.read().split())); n=int(d[0]); cap=d[1]; items=[(d[i],d[i+1]) for i in range(2,2*n+2,2)]\nans=0\nfor w,v in sorted(items,key=lambda x:x[1]/x[0],reverse=True):\n    take=min(cap,w); ans+=take*v/w; cap-=take\n    if cap==0: break\nprint(f"{ans:.2f}")`}},
 {image:'assets/visual-campus-real.jpg',title:'Campus Route: Reach the Class with the Cheapest Next Step',story:'A student compares routes through campus. With non-negative edges, settling the nearest unvisited point is safe.',pattern:'Dijkstra shortest path',xp:60,questions:[['Which edge property does Dijkstra require?',['Non-negative weights','All weights negative','Equal weights only','No edges'],0],['Which structure picks the next closest vertex?',['Min-priority queue','Stack','Plain set','FIFO queue'],0],['What is the first distance from the source?',['0','Infinity','-1 always','The largest edge'],0]],tests:[['Input','4 4 0 3\\n0 1 2\\n0 2 5\\n1 2 1\\n2 3 2','Output','5']],solutions:{Java:`import java.io.*;import java.util.*;\npublic class Solution{public static void main(String[]z)throws Exception{Scanner s=new Scanner(System.in);int n=s.nextInt(),m=s.nextInt(),src=s.nextInt(),dst=s.nextInt();List<int[]>[]g=new List[n];for(int i=0;i<n;i++)g[i]=new ArrayList<>();for(int i=0;i<m;i++){int u=s.nextInt(),v=s.nextInt(),w=s.nextInt();g[u].add(new int[]{v,w});}long[]d=new long[n];Arrays.fill(d,Long.MAX_VALUE);d[src]=0;PriorityQueue<long[]>q=new PriorityQueue<>(Comparator.comparingLong(x->x[0]));q.add(new long[]{0,src});while(!q.isEmpty()){long[]x=q.poll();if(x[0]!=d[(int)x[1]])continue;for(int[]e:g[(int)x[1]])if(d[e[0]]>x[0]+e[1]){d[e[0]]=x[0]+e[1];q.add(new long[]{d[e[0]],e[0]});}}System.out.println(d[dst]==Long.MAX_VALUE?-1:d[dst]);}}`,C:`#include <stdio.h>\nint main(){int n,m,s,t;scanf("%d%d%d%d",&n,&m,&s,&t);int g[50][50],d[50],v[50]={0};for(int i=0;i<n;i++)for(int j=0;j<n;j++)g[i][j]=1000000000;for(int i=0,u,w;i<m;i++){scanf("%d%d%d",&u,&w,&g[u][w]);}for(int i=0;i<n;i++)d[i]=1000000000;d[s]=0;for(int k=0;k<n;k++){int x=-1;for(int i=0;i<n;i++)if(!v[i]&&(x<0||d[i]<d[x]))x=i;if(x<0||d[x]==1000000000)break;v[x]=1;for(int y=0;y<n;y++)if(d[y]>d[x]+g[x][y])d[y]=d[x]+g[x][y];}printf("%d\\n",d[t]==1000000000?-1:d[t]);}`,'C++':`#include <bits/stdc++.h>\nusing namespace std;int main(){int n,m,s,t;cin>>n>>m>>s>>t;vector<vector<pair<int,int>>>g(n);while(m--){int u,v,w;cin>>u>>v>>w;g[u].push_back({v,w});}const long long I=1e18;vector<long long>d(n,I);d[s]=0;priority_queue<pair<long long,int>,vector<pair<long long,int>>,greater<pair<long long,int>>>q;q.push({0,s});while(!q.empty()){auto [du,u]=q.top();q.pop();if(du!=d[u])continue;for(auto [v,w]:g[u])if(d[v]>du+w)d[v]=du+w,q.push({d[v],v});}cout<<(d[t]==I?-1:d[t])<<"\\n";}` ,Python:`import sys,heapq\nd=list(map(int,sys.stdin.read().split())); n,m,s,t=d[:4]; g=[[]for _ in range(n)]; p=4\nfor _ in range(m): u,v,w=d[p:p+3];p+=3;g[u].append((v,w))\ndist=[10**18]*n;dist[s]=0;q=[(0,s)]\nwhile q:\n du,u=heapq.heappop(q)\n if du!=dist[u]: continue\n for v,w in g[u]:\n  if dist[v]>du+w: dist[v]=du+w;heapq.heappush(q,(dist[v],v))\nprint(-1 if dist[t]>=10**18 else dist[t])`}}
];
function visualProgress(){try{return JSON.parse(read('jiet.visual.progress')||'{}')}catch{return {}}}
function drawVisualLab(){
 const progress=visualProgress();
 main.innerHTML='<section class="wrap section visual-lab"><p class="eyebrow">Visual DSA Lab</p><h2>See greedy thinking in everyday decisions.</h2><p class="lede">Study the image, answer three approach questions, inspect the four-language solution, and earn XP for each completed challenge.</p><div class="visual-xp card"><strong>'+Object.values(progress).filter(Boolean).length*60+' XP</strong><span>'+Object.values(progress).filter(Boolean).length+' / 3 visual challenges complete</span></div><div class="visual-grid">'+visualChallenges.map((c,i)=>{const done=Boolean(progress[i]);return '<article class="visual-card card"><img src="'+c.image+'" alt="'+escape(c.title)+'" loading="eager"><div class="visual-card-body"><p class="eyebrow">Challenge '+(i+1)+' · '+escape(c.pattern)+'</p><h3>'+escape(c.title)+'</h3><p>'+escape(c.story)+'</p><div class="visual-quiz">'+c.questions.map((q,j)=>'<fieldset><legend>'+escape(q[0])+'</legend>'+q[1].map((o,k)=>'<label><input type="radio" name="visual-'+i+'-'+j+'" data-visual="'+i+'" data-question="'+j+'" value="'+k+'"> '+escape(o)+'</label>').join('')+'</fieldset>').join('')+'</div><p class="visual-status" id="visual-status-'+i+'" role="status">'+(done?'Challenge complete · +'+c.xp+' XP':'Answer all three questions correctly to earn +'+c.xp+' XP.')+'</p><details class="visual-solution"><summary>View solved programs and test</summary><div class="visual-tests">'+c.tests.map(t=>'<div><strong>'+escape(t[0])+'</strong><pre>'+escape(t[1])+'</pre><strong>'+escape(t[2])+'</strong><pre>'+escape(t[3])+'</pre></div>').join('')+'</div>'+Object.entries(c.solutions).map(([lang,code])=>'<details><summary>'+lang+' solution</summary><pre><code>'+escape(code)+'</code></pre></details>').join('')+'</details></div></article>'}).join('')+'</div></section>';
 main.querySelectorAll('[data-visual]').forEach(input=>input.addEventListener('change',()=>{const i=Number(input.dataset.visual),answers=[...main.querySelectorAll('[data-visual="'+i+'"]')].filter(x=>x.checked);const byQuestion=new Map(answers.map(x=>[x.dataset.question,Number(x.value)]));if(byQuestion.size!==3)return;const correct=visualChallenges[i].questions.every((q,j)=>byQuestion.get(String(j))===q[2]);const status=document.querySelector('#visual-status-'+i);if(correct){const p=visualProgress();if(!p[i]){p[i]=true;write('jiet.visual.progress',JSON.stringify(p));}const count=Object.values(p).filter(Boolean).length;document.querySelector('.visual-xp strong').textContent=count*60+' XP';document.querySelector('.visual-xp span').textContent=count+' / 3 visual challenges complete';status.textContent='Challenge complete · +'+visualChallenges[i].xp+' XP';}else status.textContent='Not yet — revisit the highlighted approach and try again.';}));
}
function drawHome() {
    main.innerHTML = '<section class="landing-hero"><div class="wrap landing-hero-grid"><div class="landing-copy"><p class="landing-kicker">JIET UNIVERSE · JODHPUR · POWERED BY KAPIL</p><h1 class="landing-title">A calmer way to become <em>placement-ready.</em></h1><p class="landing-lede">One practical problem at a time. Learn the idea, see the logic move, write the solution, and leave with evidence you can explain in an interview.</p>'+(profile?'<p class="landing-welcome">'+greet()+', '+escape(name)+'. Your next strong decision starts here.</p>':'')+'<div class="landing-actions"><a class="button" href="#path">Explore the learning path</a><a class="button secondary" href="#wheel">Try today’s wheel</a></div><div class="google-entry">'+googleButton()+'<p id="google-status" class="status" role="status">'+escape(profileError || (authenticating?'Checking your Google account…':''))+'</p></div><button class="secondary install-app" hidden data-install>Install app</button></div><div class="hero-panel"><div class="hero-panel-top"><span>Today at JIET Code Lab</span><span class="live-dot">Live</span></div><div class="hero-panel-title">Greedy Algorithms</div><p>Make the best next choice — and learn when that choice is safe.</p><div class="hero-progress"><div><strong>01</strong><span>Concept</span></div><div><strong>02</strong><span>Walkthrough</span></div><div><strong>03</strong><span>Code</span></div></div><div class="hero-mini-chart"><i style="height:34%"></i><i style="height:54%"></i><i style="height:46%"></i><i style="height:78%"></i><i style="height:63%"></i><i style="height:90%"></i><i style="height:72%"></i></div><div class="hero-panel-footer"><span>12 sessions</span><span>4 languages</span><span>5 hidden cases</span></div></div></div></section><section class="landing-trustbar"><div class="wrap trust-grid"><span>Simple explanations</span><span>HackerRank-style practice</span><span>Placement-ready thinking</span><span>Learn at your own pace</span></div></section><section class="wrap landing-section"><div class="section-intro"><p class="eyebrow">The JIET method</p><h2>Learn the pattern, not the memorised code.</h2><p>Every session moves from what → why → how → test → explain.</p></div><div class="feature-grid"><article class="feature-card"><span class="feature-index">01</span><h3>See the idea clearly</h3><p>Campus-life stories make each algorithm feel familiar before you write a line of code.</p></article><article class="feature-card"><span class="feature-index">02</span><h3>Watch the logic move</h3><p>Visual walkthroughs reveal the exact choice, state change, and output at every step.</p></article><article class="feature-card"><span class="feature-index">03</span><h3>Build interview confidence</h3><p>Compare ordinary, best, and smartest solutions across Java, C, C++ and Python.</p></article></div></section><section class="wrap landing-split"><div class="landing-quote"><p class="eyebrow">Why learners stay consistent</p><blockquote>“The goal is not to finish a chapter. It is to make one strong decision and understand why it works.”</blockquote><span>Kapil · JIET Code Lab</span></div><div class="landing-stat-card"><strong>12</strong><span>practical sessions</span><strong>4</strong><span>languages</span><strong>5</strong><span>hidden-case habits</span></div></section><section class="wrap landing-section landing-bottom">'+(profile?'<div id="learner-notifications" class="card landing-notifications"><h2>Your inbox</h2><p>Loading your reminders…</p></div>':'')+'<div class="landing-comments"><p class="eyebrow">Learner notes</p><h2>Today’s learner comments</h2><p class="where">Up to five anonymous reflections from the community.</p><div id="daily-comments" aria-live="polite">Loading comments…</div></div></section>';
    bindGoogle();
    showDailyComments();
    if (profile) showNotifications();
    bindInstall();
}
function showNotifications(){
    const box=document.querySelector('#learner-notifications'); if(!box||!googleUser)return;
    apiData('/api/notifications').then(data=>{const list=data.notifications||[];box.innerHTML='<h2>Notifications</h2>'+(data.portalOpen?'':'<p class="pill">Learner portal closed · opens 8:00 AM IST</p>')+(list.length?'<ul>'+list.map(item=>'<li><strong>'+escape(item.title)+'</strong><br>'+escape(item.body)+'</li>').join('')+'</ul>':'<p class="where">You are all caught up.</p>');}).catch(()=>{box.innerHTML='<h2>Notifications</h2><p class="where">Reminders are temporarily unavailable.</p>';});
}
function drawPlacements(){ const greedyQuestions=[{q:'Why does activity selection sort by finishing time instead of starting time?',a:'Finishing earliest leaves the largest possible remaining window. By the exchange argument, replacing any optimal schedule\'s first activity with the earliest finisher never reduces the number of activities that can follow.',tip:'Interview tip: state the greedy rule, prove the exchange argument, then give O(n log n) sorting complexity.'},{q:'When should you avoid a greedy algorithm?',a:'Avoid it when a locally best choice can block a better combination later, such as 0/1 knapsack or coin systems where denominations are irregular. Use dynamic programming or another exact method when the greedy-choice property cannot be proved.',tip:'Interview tip: always name a counterexample before claiming greedy is optimal.'}]; main.innerHTML='<section class="wrap section placement-library">'+intro+'<div class="placement-head"><div><p class="eyebrow">Placement readiness · public company-style patterns</p><h2>14 solved problems from Easy to Hard</h2><p class="lede">Practice the patterns commonly used in hiring assessments. These are public, representative problems—not leaked company questions.</p></div><span class="pill">Java + Python · complexity included</span></div><section class="card greedy-questions"><p class="eyebrow">Greedy approach questions</p><h3>Two interview questions to practise aloud</h3><div class="greedy-question-grid">'+greedyQuestions.map((item,i)=>'<article><span class="pill">Question '+(i+1)+'</span><h4>'+escape(item.q)+'</h4><p><strong>Answer:</strong> '+escape(item.a)+'</p><p class="where"><strong>Smart tip:</strong> '+escape(item.tip)+'</p></article>').join('')+'</div></section><div class="placement-grid">'+placementProblems.map((p,i)=>'<article class="card placement-card"><div class="placement-meta"><span class="pill">'+escape(p.difficulty)+'</span><strong>'+escape(p.company)+'</strong></div><h3>'+escape(p.title)+'</h3><p>'+escape(p.prompt)+'</p><p class="where"><strong>Topic:</strong> '+escape(p.topic||"Core DSA")+'<br><strong>Asked context:</strong> '+escape(p.asked||"Public representative pattern")+'<br><strong>Pattern:</strong> '+escape(p.pattern)+'<br><strong>Complexity:</strong> '+escape(p.complexity)+'</p><p class="tip"><strong>Interview tip:</strong> '+escape(p.tip||"Explain the invariant, test an edge case, and state complexity.")+'</p><details><summary>View solved approach</summary><h4>Java</h4><pre>'+escape(p.java)+'</pre><h4>Python</h4><pre>'+escape(p.python)+'</pre></details></article>').join('')+'</div></section>'; }
function dailyFlowPanel() {
    const days=['Day 1','Day 2','Day 3','Day 4','Day 5','Day 6'];
    const focus=['Exchange arguments','Scheduling choices','Greedy proof','Limits and counterexamples','Placement patterns','Final revision'];
    const uid=googleUser?.uid||offlineUid;
    const anyKey=(prefix,match)=>{try{return Object.keys(localStorage).some(key=>key.startsWith(prefix)&&(!match||match(key,read(key))));}catch{return false;}};
    const flowDone=i=>{
        if(!profile)return false;
        const quiz=(kind)=>anyKey('jiet.quiz.'+uid+'.'+kind+'.',value=>value&&value!=='[]');
        const wheel=anyKey('jiet.quiz.'+uid+'.daily.',value=>Boolean(value));
        const feedback=anyKey('jiet.feedback.'+uid+'.',value=>value==='yes');
        return completed(i)&&quiz('pre')&&quiz('post')&&wheel&&feedback&&Boolean(read(noteKey(i))?.trim());
    };
    const link=(href,label,locked)=>locked?'<span class="flow-locked" aria-label="'+label+' locked">🔒 '+label+'</span>':'<a href="'+href+'">'+label+'</a>';
    return '<section class="card daily-flow"><p class="eyebrow">Six-day mastery flow</p><h3>One focused Greedy problem every day</h3><p class="lede">Each day unlocks after the previous day’s lesson, assessments, wheel, notes and feedback are complete.</p><div class="daily-flow-legend"><span class="pill">Required path</span><span class="pill bonus">Visual Lab + company challenges = bonus XP</span></div><div class="daily-flow-grid">'+days.map((day,i)=>{const unlocked=i===0||flowDone(i-1);const done=flowDone(i);return '<article class="daily-flow-day '+(unlocked?'is-unlocked':'is-locked')+'"><div class="flow-day-head"><span class="flow-day-number">'+(i+1)+'</span><div><p class="eyebrow">'+day+(done?' · Complete':unlocked?' · Open':' · Locked')+'</p><h4>'+focus[i]+'</h4></div></div><ol><li>'+link('#quiz/pre/'+(i+1),'Pre-assessment',!unlocked)+'<span>25 fresh, shuffled MCQs</span></li><li>'+link('#lesson/'+(i+1),'Notes + problem',!unlocked)+'<span>What · why · how · one Greedy challenge</span></li><li>'+link('#quiz/post/'+(i+1),'Post-assessment',!unlocked)+'<span>25 fresh, shuffled MCQs</span></li><li>'+link('#wheel','Spinning wheel',!unlocked)+'<span>5 daily MCQs for XP</span></li><li>'+link('#rewards','Notes + feedback',!unlocked)+'<span>Complete both to unlock the daily award</span></li></ol><p class="flow-bonus"><a href="#visual-lab">Visual Lab</a> · <a href="#placements">Company challenges</a> <span>bonus XP</span></p></article>';}).join('')+'</div><p class="where">Assessments remain learner-specific and answer choices are shuffled. Existing sessions, handbooks, visual challenges, placement problems, rewards and admin tracking remain available.</p></section>';
}
function drawPath() {
    main.innerHTML = '<section class="wrap section">'+intro+'<h2>Coding syllabus</h2><p class="lede">All twelve sessions are available at any time. Start with any problem and return whenever you like.</p>'+
        handbookPanel+dailyFlowPanel()+'<section class="card concept-notes"><p class="eyebrow">Before you begin</p><h3>Understanding Greedy Algorithms</h3><div class="notes-grid"><div><h4>What</h4><p>A greedy algorithm makes the best-looking choice available right now.</p></div><div><h4>Why</h4><p>Some problems let each safe local choice build an optimal final answer.</p></div><div><h4>How</h4><p>Identify the choice rule, prove why it is safe, then repeat it on the remaining work.</p></div><div><h4>Approach</h4><p>Sort or prioritize candidates, choose one, update the state, and test the next candidate.</p></div><div><h4>Limitations</h4><p>Greedy is not universal. It can fail when an early choice blocks a better combination later.</p></div><div><h4>Placement habit</h4><p>State the rule, give an exchange argument or counterexample, then give time and space complexity.</p></div></div></section><details class="offline-guide"><summary>Study offline on your phone</summary><p>While online, sign in and choose <strong>Save this lesson offline</strong> in each session you want to keep. Use your browser’s install or Add to Home Screen option to launch JIET Code Lab later.</p></details><div class="grid">'+
        titles.map((title,i)=>'<article class="card"><p class="eyebrow">Session '+(i+1)+' · '+topics[i]+'</p><h3>'+escape(title)+'</h3><a class="button secondary" href="#lesson/'+(i+1)+'" aria-label="Open session '+(i+1)+'">'+(completed(i)?'Revisit session':'Open session')+'</a>'+
        (completed(i)?' <span class="pill">Complete</span>':'')+(hasOfflineLesson(i)?' <span class="pill">Saved offline</span>':'')+'</article>').join('')+'</div></section>';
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

function drawLesson(slot, payload) {
    const [title,goal,analogy,how,interview,tips,contract,input,expected,ordinary,best,smart,steps,trace,pseudocode,visuals] = payload.lesson;
    const cases = payload.practiceCases || [];
    const capstone = capstones[slot.index] || capstones[0];
    const moves = steps.split('|');
    const frames = trace.split('|');
    const groups = ['Ordinary','Best for general input','Smartest when conditions fit'];
    main.innerHTML = '<section class="wrap lesson-head">'+intro+'<p class="eyebrow">'+slot.topic+' · Session '+(slot.index+1)+' of '+titles.length+'</p><h1>'+escape(title)+'</h1><p class="lede">'+escape(goal)+
        '</p><p class="problem-meta"><span class="pill">'+escape(name)+'</span><span class="pill">'+fullDate.format(now())+'</span><span class="pill">'+(offlineMode?'Offline study':'Open anytime')+'</span></p>'+
        '<div class="toolbar"><a class="button secondary" href="#quiz/pre/'+(slot.index+1)+'">Pre-assessment</a><a class="button secondary" href="#quiz/post/'+(slot.index+1)+'">Post-assessment</a>'+(offlineMode?'':'<button class="secondary" type="button" id="save-offline">'+(hasOfflineLesson(slot.index)?'Saved offline':'Save this lesson offline')+'</button>')+'<span id="offline-status" role="status"></span></div></section>'+
        '<div class="wrap lesson-grid"><div class="stack">'+card('Learner notes · what, why and how',paragraph(goal)+paragraph(contract)+'<p><strong>What to remember</strong></p>'+paragraph(how)+'<p><strong>Why this matters</strong></p>'+paragraph(analogy)+'<p><strong>Placement note</strong></p>'+paragraph(interview)+'<label for="learner-notes">Your notes</label><textarea class="input" id="learner-notes" maxlength="2000" placeholder="Write the rule, one example, and one mistake to avoid.">'+escape(read(noteKey(slot.index))||'')+'</textarea><p class="where">Notes are required for the daily checklist.</p><p class="tight"><strong>Sample input</strong></p><pre>'+escape(input)+'</pre><p class="tight"><strong>Expected output</strong></p><pre>'+escape(expected)+'</pre>')+
        card('Why it matters',paragraph(analogy))+card('How to solve it',paragraph(how)+'<p><strong>How to spot the pattern</strong></p>'+paragraph(patterns[slot.index])+'<ol class="simple">'+moves.map(step=>'<li>'+escape(step)+'</li>').join('')+'</ol>')+
        card('Placement readiness',paragraph(interview)+'<p><strong>Practise saying it aloud.</strong> State the choice rule, show why it works, and give the time and space costs.</p>')+card('Capstone brief','<p class="eyebrow">'+escape(capstone.pattern)+'</p><h3>'+escape(capstone.project)+'</h3><p>'+escape(capstone.objective)+'</p><p><strong>Input and output contract</strong><br>'+escape(capstone.contract)+'</p><p><strong>Evidence to submit</strong><br>'+escape(capstone.evidence)+'</p>')+interviewCards(slot.index)+
        card('Hidden-style practice cases',practiceCaseList(cases))+
        card('Best practices and tips',paragraph(tips)+'<p>Try a tiny input by hand before coding. Use descriptive names and test the boundaries in the input contract.</p>')+'</div>'+
        '<div class="stack">'+card('Sample test case','<div class="sample-io"><div><h4>Input</h4><pre>'+escape(input)+'</pre></div><div class="io-arrow" aria-hidden="true">→</div><div><h4>Output</h4><pre>'+escape(expected)+'</pre></div></div><p class="where">This is the format used by HackerRank, LeetCode and GeeksforGeeks: read the input, apply the algorithm, and print only the output.</p>')+
        card('Input → logic → output','<div class="logic-visual" aria-label="Algorithm flow"><div class="flow-node input-node"><strong>Input</strong><span>'+escape(input.split('\\n')[0])+(input.includes('\\n')?' …':'')+'</span></div><div class="flow-line">↓</div><div class="flow-node"><strong>Choose</strong><span>'+escape(moves[0]||'Apply the rule')+'</span></div><div class="flow-line">↓</div><div class="flow-node"><strong>Update</strong><span>'+escape(moves[1]||'Update the remaining state')+'</span></div><div class="flow-line">↓</div><div class="flow-node output-node"><strong>Output</strong><span>'+escape(expected)+'</span></div></div><button type="button" class="secondary" id="play-flow">▶ Play logic animation</button><p class="where" id="flow-status" role="status">Watch the algorithm move through each decision.</p>')+
        card('Walk through the sample','<div class="stepper" aria-label="Walkthrough steps">'+frames.map((_,i)=>'<button type="button" class="secondary" data-step="'+i+'">'+(i+1)+'</button>').join('')+'</div><div class="trace" aria-live="polite"></div>')+
        card('Flowchart','<ol class="flow">'+['Start',...moves,'End'].map(step=>'<li>'+escape(step)+'</li>').join('')+'</ol>')+
        card('Pseudocode','<pre>'+escape(pseudocode)+'</pre>')+
        card('Coding workspace','<div class="toolbar"><label for="lang">Language</label><select id="lang">'+languages.map(lang=>'<option>'+escape(lang)+'</option>').join('')+
        '</select><button id="load-code" class="secondary">Load solution</button><button id="download" class="secondary">Download code</button></div><label class="sr-only" for="editor">Source code</label><textarea id="editor" class="editor" spellcheck="false" autocapitalize="off"></textarea><label for="stdin">Program input</label><textarea id="stdin" class="input" spellcheck="false">'+escape(input)+
        '</textarea><div class="toolbar"><button id="run"'+(runner&&!offlineMode?'':' disabled')+'>Run code</button><button id="sample" class="secondary">Show sample result</button></div>'+
        (offlineMode?'<p class="status where">Go online to run code.</p>':runner?'<p class="status where">Run code sends only the current source and program input to '+escape(runnerName||'the lab compiler')+'.</p>':'<p class="status where">The live compiler is temporarily unavailable. You can still edit, download and inspect the worked sample.</p>')+
        '<pre id="output" role="status">Output appears here.</pre>')+'</div>'+
        '<div class="full">'+card('Compare approaches','<div class="table-scroll"><table><thead><tr><th scope="col">Approach</th><th scope="col">Method and complexity</th></tr></thead><tbody>'+
        [ordinary,best,smart].map((item,i)=>'<tr><th scope="row">'+groups[i]+'</th><td>'+escape(item)+'</td></tr>').join('')+'</tbody></table></div>')+'</div>'+
        '<div class="full toolbar"><button id="done"'+(completed(slot.index)||offlineMode?' disabled':'')+'>'+(completed(slot.index)?'Session complete':offlineMode?'Go online to earn XP':'Mark session complete · +100 XP')+'</button>'+
        (slot.index+1<titles.length?'<a class="button secondary" href="#lesson/'+(slot.index+2)+'">Next session</a>':'')+
        '<a class="button secondary" href="#path">All sessions</a><a class="button secondary" href="#rewards">View rewards</a><span id="done-status" role="status"></span></div>'+
        '<div class="full">'+card('Daily feedback',offlineMode?'<p>Go online to send feedback.</p>':read('jiet.feedback.'+googleUser.uid+'.'+slot.date)==='yes'?'<p>Today’s feedback was recorded.</p>':feedbackForm())+'</div></div>';
    const frame = index=>{
        document.querySelector('.trace').innerHTML = '<div class="tokens">'+visuals[index].split(';').map(label=>
            '<span class="'+(label.startsWith('✓')?'selected':label.startsWith('×')?'rejected':'')+'">'+escape(label)+'</span>').join('')+
            '</div><p class="tight">'+escape(frames[index])+'</p>';
        document.querySelectorAll('[data-step]').forEach(button=>button.setAttribute('aria-current',String(Number(button.dataset.step)===index)));
    };
    document.querySelectorAll('[data-step]').forEach(button=>button.onclick=()=>frame(Number(button.dataset.step)));
    frame(0);
    const play=document.querySelector('#play-flow');
    const flowStatus=document.querySelector('#flow-status');
    const logicVisual=document.querySelector('.logic-visual');
    let animationTimer;
    play.onclick=()=>{
        clearInterval(animationTimer);
        let step=0;
        play.disabled=true;
        play.textContent='⏸ Playing…';
        logicVisual?.classList.add('is-playing');
        animationTimer=setInterval(()=>{
            frame(step);
            flowStatus.textContent='Step '+(step+1)+' of '+frames.length+': '+frames[step];
            step++;
            if(step>=frames.length){clearInterval(animationTimer);logicVisual?.classList.remove('is-playing');play.disabled=false;play.textContent='↻ Play again';}
        },1100);
    };
    const select = document.querySelector('#lang');
    const editor = document.querySelector('#editor');
    const stdin = document.querySelector('#stdin');
    const output = document.querySelector('#output');
    const run = document.querySelector('#run');
    const notes=document.querySelector('#learner-notes');
    notes?.addEventListener('input',()=>write(noteKey(slot.index),notes.value));
    for (const button of main.querySelectorAll('[data-case-input]')) {
        button.onclick=()=>{
            const [label,testInput]=cases[Number(button.dataset.caseInput)];
            stdin.value=testInput;
            document.querySelector('#loaded-case').textContent='Loaded into the editor: '+label+'.';
            stdin.focus();
        };
    }
    const draft = ()=>'jiet.draft.'+('google.'+(googleUser?.uid||offlineUid)+'.')+slot.index+'.'+select.value;
    function restoreDraft() {
    editor.value = read(draft()) ?? ({Python:'# Write your solution here.\n',Java:'import java.io.*;\nimport java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) throws IOException {\n        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));\n    }\n}\n',C:'#include <stdio.h>\nint main(void) {\n    return 0;\n}\n','C++':'#include <iostream>\nint main() {\n    return 0;\n}\n'}[select.value]);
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
        a.download = (select.value === 'Java' ? 'Solution' : 'Main')+'.'+extension[select.value];
        a.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    document.querySelector('#sample').onclick = ()=>{output.textContent='Worked sample result\n'+expected+'\n\n'+frames.at(-1);};
    run.onclick = async ()=>{
        if (!editor.value.trim()) {output.textContent='Enter source code before running.';editor.focus();return;}
        run.disabled = true;
        output.textContent = 'Compiling and running…';
        try {
            const response = await apiRequest('/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({language:select.value,code:editor.value,input:document.querySelector('#stdin').value})});
            const data = await response.json();
            output.textContent = data.error || [data.status,data.compile_output,data.stderr,data.stdout].filter(Boolean).join('\n') || 'Finished with no output.';
        } catch { output.textContent='The compiler is unavailable. Try again shortly.'; }
        finally {run.disabled = false;}
    };

    document.querySelector('#done').onclick=async event=>{
        const button=event.currentTarget,status=document.querySelector('#done-status');
        if (completed(slot.index)) return;
        button.disabled=true;status.textContent='Saving…';
        try {
            const user=googleUser;
            const saved=await apiData('/api/progress',postJson({session:slot.index}),user);
            if (googleUser!==user || !profile) return;
            profile.progress=saved.progress;syncOfflineProfile();
            button.textContent='Session complete';
            status.textContent=saved.added?'You earned 100 XP. Progress saved to your account.':'This session is already complete.';
        } catch(error) {status.textContent=error.message;button.disabled=false;}
    };
    bindFeedback(slot);
    document.querySelector('#save-offline')?.addEventListener('click',event=>saveOfflineLesson(slot.index,payload,event.currentTarget));
}



const reportNumber = new Intl.NumberFormat('en-IN');
const reportDate = new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});
function downloadCsv(filename,rows) {
    const cell=value=>{
        let text=String(value??'');
        if (/^[\s]*[=+\-@]|^[\t\r\n]/.test(text)) text="'"+text;
        return '"'+text.replaceAll('"','""')+'"';
    };
    const url=URL.createObjectURL(new Blob(['\ufeff',rows.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=filename;link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function drawAdmin() {
    if (!profile.admin) {
        main.innerHTML='<section class="wrap section">'+intro+'<h2>Admin access</h2><p>This Google account is registered as a learner. Use the authorized administrator account to open reports.</p><div class="google-entry">'+googleButton()+'<p id="google-status" role="status"></p></div></section>';
        bindGoogle();
        return;
    }
    main.innerHTML='<section class="wrap section" id="admin-panel">'+intro+'<h2>Admin dashboard</h2>'+
        '<p class="where">Learner activity refreshes every 10 seconds while this dashboard is open.</p><div id="admin-stats" class="reward-summary card"></div><section class="card management-reports"><div class="reports-heading"><div><p class="eyebrow">Management reports</p><h3>Five ready-to-share report formats</h3><p class="where">Downloads use the current learner filter. Clear the filter for the full cohort.</p></div></div><div class="report-grid"><button class="report-card" data-report="roster"><strong>01 · Learner roster</strong><span>Sign-ups, status, last activity</span></button><button class="report-card" data-report="progress"><strong>02 · Progress &amp; XP</strong><span>Sessions, completion rate, XP</span></button><button class="report-card" data-report="assessments"><strong>03 · Assessment health</strong><span>Pre, post and wheel performance</span></button><button class="report-card" data-report="sessions"><strong>04 · Session demand</strong><span>Most and least completed topics</span></button><button class="report-card" data-report="feedback"><strong>05 · Feedback &amp; operations</strong><span>Ratings, access and activity snapshot</span></button></div><p id="report-status" class="status" role="status"></p></section>'+
        '<section class="card admin-notify"><h3>Send learner message</h3><p class="where">Choose a canned email/in-app template or write a custom message. Email delivery uses the configured webhook.</p><div class="toolbar"><select id="notify-template"><option value="reminder">Task reminder</option><option value="welcome">Welcome</option><option value="appreciation">Appreciation</option><option value="custom">Custom</option></select><input id="notify-title" value="Your JIET learning reminder" placeholder="Subject / notification title" maxlength="120"><input id="notify-body" value="You have pending learning tasks. Complete your notes, two problems, daily wheel and feedback today." placeholder="Message body" maxlength="500"><select id="notify-target"><option value="">All active learners</option></select><button id="send-notify">Send message</button></div></section><div class="toolbar admin-tools"><label for="admin-filter">Find learners</label><input id="admin-filter" type="search" placeholder="Name or email" maxlength="160">'+
        '<button class="secondary" id="admin-refresh">Refresh</button><button id="learners-csv">Download learners CSV</button><button class="secondary" id="sessions-csv">Download session CSV</button></div>'+
        '<p id="admin-status" role="status"></p><div class="card"><h3>Learner accounts</h3><div class="table-scroll"><table><thead><tr><th scope="col">Learner</th><th scope="col">First sign-in</th><th scope="col">Last activity</th><th scope="col">Completion and XP</th><th scope="col">Access</th></tr></thead><tbody id="admin-rows"></tbody></table></div>'+
        '<div class="toolbar admin-tools"><button class="secondary" id="admin-prev">Previous</button><span id="admin-page"></span><button class="secondary" id="admin-next">Next</button></div></div>'+
        '<div class="grid admin-details"><section class="card"><h3>Session completions</h3><ol id="admin-sessions"></ol></section><section class="card"><h3>Assessment activity</h3><div id="admin-assessment-summary"></div></section>'+
        '<section class="card"><h3>Today’s feedback</h3><div id="admin-feedback"></div></section>'+
        '<section class="card"><h3>Recent account changes</h3><ul id="admin-audit"></ul></section></div></section>';
    const panel=document.querySelector('#admin-panel');
    const find=id=>panel.querySelector('#'+id);
    const filter=find('admin-filter'), status=find('admin-status');
    const reportUrl=(query,offset)=>'/api/admin/report?q='+encodeURIComponent(query)+'&offset='+offset;
    let offset=0, report, sequence=0, busy=false, delay;
    const perSession=(data,i)=>data.sessions.find(item=>item.session===i)?.completed || 0;
    const breakouts=data=>[
        ['Learners',data.totals.learners],['Active in last 15 min',data.totals.active],['Locked accounts',data.totals.locked],
        ['Session completions',data.sessions.reduce((sum,item)=>sum+item.completed,0)]
    ];
    const validSessions=value=>String(value??'').split(',').filter(s=>/^\d+$/.test(s)).map(Number).filter(i=>i>=0&&i<titles.length).sort((a,b)=>a-b);
    async function refresh(quiet=false) {
        if (!panel.isConnected || busy) return;
        const request=++sequence;
        try {
            const current=await apiData(reportUrl(filter.value,offset));
            if (!panel.isConnected || request!==sequence) return;
            report=current;
            const target=find('notify-target'); if(target && target.options.length===1) report.learners.forEach(row=>{const option=document.createElement('option');option.value=row.uid;option.textContent=row.name+' · '+row.email;target.append(option);});
            if (offset>0 && offset>=report.matching) {offset=Math.floor(Math.max(report.matching-1,0)/50)*50;return refresh(quiet);}
            find('admin-stats').innerHTML=breakouts(report).map(([label,count])=>'<div><strong>'+reportNumber.format(count)+'</strong><span>'+label+'</span></div>').join('');
            find('admin-rows').innerHTML=report.learners.length?report.learners.map((row,i)=>
                '<tr><td><strong>'+escape(row.name)+'</strong><br>'+escape(row.email)+'</td><td>'+reportDate.format(row.joined_at)+'</td><td>'+reportDate.format(row.last_seen)+'</td>'+
                '<td>'+row.completed+' / '+titles.length+' · '+(row.completed*100+row.quiz_xp)+' XP'+(row.completed?'<details><summary>Completed sessions</summary><ul>'+
                validSessions(row.sessions).map(index=>'<li>'+escape(titles[index])+'</li>').join('')+'</ul></details>':'')+'<details><summary>Assessments &amp; wheel</summary><ul><li>Pre: '+(row.pre_count||0)+' taken · avg '+(row.pre_avg??0)+'/25 · best '+(row.pre_best??'—')+'/25</li><li>Post: '+(row.post_count||0)+' taken · avg '+(row.post_avg??0)+'/25 · best '+(row.post_best??'—')+'/25</li><li>Wheel: '+(row.wheel_count||0)+' spins · avg '+(row.wheel_avg??0)+'/5 · best '+(row.wheel_best??'—')+'/5</li></ul></details></td>'+ 
                '<td><span class="pill">'+(row.locked?'Locked':'Active')+'</span> <button class="secondary" data-account="'+i+'">'+(row.locked?'Unlock':'Lock')+'</button></td></tr>'
            ).join(''):'<tr><td colspan="5">No learner accounts match.</td></tr>';
            find('admin-page').textContent=report.matching ? (offset+1)+'–'+Math.min(offset+50,report.matching)+' of '+report.matching : '0 results';
            find('admin-prev').disabled=offset===0;
            find('admin-next').disabled=offset+50>=report.matching;
            find('admin-sessions').innerHTML=titles.map((title,i)=>'<li>'+escape(title)+' <strong>'+perSession(report,i)+'</strong></li>').join('');
            const assessmentTotals=report.learners.reduce((totals,row)=>({pre:totals.pre+Number(row.pre_count||0),post:totals.post+Number(row.post_count||0),wheel:totals.wheel+Number(row.wheel_count||0)}),{pre:0,post:0,wheel:0});
            find('admin-assessment-summary').innerHTML='<p>Pre-assessment attempts <strong>'+assessmentTotals.pre+'</strong></p><p>Post-assessment attempts <strong>'+assessmentTotals.post+'</strong></p><p>Daily wheel spins <strong>'+assessmentTotals.wheel+'</strong></p><p class="where">Learner rows show average and best scores.</p>';
            const feedback=report.ratings;
            find('admin-feedback').innerHTML=feedback.submissions?'<p>'+feedback.submissions+' response'+(feedback.submissions===1?'':'s')+'</p><p>Content <strong>'+feedback.content+' / 5</strong></p><p>Delivery <strong>'+feedback.delivery+' / 5</strong></p>':'<p>No ratings for today yet.</p>';
            find('admin-audit').innerHTML=report.events.length?report.events.map(event=>'<li>'+escape(event.actor)+' '+(event.locked?'locked':'unlocked')+' '+escape(event.learner)+' · '+reportDate.format(event.created_at)+'</li>').join(''):'<li>No account changes.</li>';
            if (!quiet || !status.textContent) status.textContent='Updated '+reportDate.format(report.now)+'.';
        } catch(error) {if(panel.isConnected && request===sequence) status.textContent=error.message;}
    }
    panel.onclick=async event=>{
        const button=event.target.closest('[data-account]');
        if (!button || !report) return;
        const row=report.learners[Number(button.dataset.account)];
        if (!row || !confirm((row.locked?'Unlock ':'Lock ')+row.name+' in JIET Code Lab?')) return;
        busy=true;++sequence;button.disabled=true;
        try {
            await apiData('/api/admin/account',postJson({uid:row.uid,locked:!row.locked}));
            status.textContent=row.name+(row.locked?' can now access the lab.':' is now locked out of the lab.');
        } catch(error) {status.textContent=error.message;}
        finally {busy=false;await refresh(true);}
    };
    filter.oninput=()=>{offset=0;++sequence;clearTimeout(delay);delay=setTimeout(()=>refresh(),250);};
    find('admin-prev').onclick=()=>{offset=Math.max(0,offset-50);refresh();};
    find('admin-next').onclick=()=>{offset+=50;refresh();};
    find('admin-refresh').onclick=()=>refresh();
    const reportStatus=find('report-status');
    const reportNames={roster:'Learner-Roster',progress:'Progress-XP',assessments:'Assessment-Health',sessions:'Session-Demand',feedback:'Feedback-Operations'};
    const reportRows=(kind)=>{
        if(!report)return [];
        if(kind==='roster') return [['Learner','Email','Status','Joined UTC','Last activity UTC'],...report.learners.map(row=>[row.name,row.email,row.locked?'Locked':'Active',row.joined_at,row.last_seen])];
        if(kind==='progress') return [['Learner','Email','Sessions completed','Completion %','XP'],...report.learners.map(row=>[row.name,row.email,row.completed,Math.round(row.completed/titles.length*100),row.completed*100+row.quiz_xp])];
        if(kind==='assessments') return [['Learner','Pre attempts','Pre average /25','Pre best /25','Post attempts','Post average /25','Post best /25','Wheel spins','Wheel average /5','Wheel best /5'],...report.learners.map(row=>[row.name,row.pre_count||0,row.pre_avg??0,row.pre_best??'',row.post_count||0,row.post_avg??0,row.post_best??'',row.wheel_count||0,row.wheel_avg??0,row.wheel_best??''])];
        if(kind==='sessions') return [['Session','Topic','Completions'],...titles.map((title,i)=>[i+1,title,perSession(report,i)])];
        return [['Metric','Value'],['Matching learners',report.matching],['Active last 15 min',report.totals.active],['Locked accounts',report.totals.locked],['Feedback responses today',report.ratings.submissions||0],['Content rating / 5',report.ratings.content||0],['Delivery rating / 5',report.ratings.delivery||0],['Audit events',report.events.length]];
    };
    panel.querySelectorAll('[data-report]').forEach(button=>button.onclick=()=>{const kind=button.dataset.report;const rows=reportRows(kind);downloadCsv('JIET-'+reportNames[kind]+'-'+istDate(now()).date+'.csv',rows);reportStatus.textContent=reportNames[kind]+' downloaded with '+Math.max(rows.length-1,0)+' rows.';});
    const messageTemplates={
        welcome:{title:'Welcome to JIET Code Lab',body:'Welcome to JIET Code Lab. Start with your notes, then complete today’s learning checklist.'},
        appreciation:{title:'Great work in JIET Code Lab',body:'Thank you for showing up and practising today. Your consistency is building placement-ready confidence.'},
        reminder:{title:'Your JIET learning reminder',body:'You have pending learning tasks. Complete your notes, two problems, daily wheel and feedback today.'},
        custom:{title:'',body:''}
    };
    const template=find('notify-template'),titleField=find('notify-title'),bodyField=find('notify-body');
    const fillTemplate=()=>{const preset=messageTemplates[template.value]||messageTemplates.custom;titleField.value=preset.title;bodyField.value=preset.body;titleField.placeholder=preset.title||'Subject / notification title';bodyField.placeholder=preset.body||'Message body';};
    template.addEventListener('change',fillTemplate);fillTemplate();
    find('send-notify').onclick=async()=>{const button=find('send-notify');button.disabled=true;try{const result=await apiData('/api/admin/notify',postJson({template:template.value,title:titleField.value,body:bodyField.value,uid:find('notify-target').value}));const emailNote=result.emailConfigured?(' '+result.emailsSent+'/'+result.sent+' email(s) accepted by the email webhook.'):' In-app only: configure JIET_EMAIL_WEBHOOK for email delivery.';status.textContent=(result.template||'custom')+' message sent to '+result.sent+' learner(s).'+emailNote;titleField.value='';bodyField.value='';}catch(error){status.textContent=error.message;}finally{button.disabled=false;}};
    find('learners-csv').onclick=async event=>{
        const button=event.currentTarget,query=filter.value;
        button.disabled=true;
        try {
            const rows=[['Name','Google email','First sign-in (UTC)','Last activity (UTC)','Status','Sessions completed','XP','Total assessments','Pre attempts','Pre average /25','Pre best /25','Post attempts','Post average /25','Post best /25','Wheel spins','Wheel average /5','Wheel best /5','Completed sessions']];
            let cursor=0,batch;
            do {
                batch=await apiData(reportUrl(query,cursor));
                rows.push(...batch.learners.map(row=>[row.name,row.email,new Date(row.joined_at).toISOString(),new Date(row.last_seen).toISOString(),
                    row.locked?'Locked':'Active',row.completed,row.completed*100+row.quiz_xp,row.assessments,row.pre_count||0,row.pre_avg??0,row.pre_best??'',row.post_count||0,row.post_avg??0,row.post_best??'',row.wheel_count||0,row.wheel_avg??0,row.wheel_best??'',validSessions(row.sessions).map(index=>titles[index]).join(' | ')]));
                cursor+=batch.learners.length;
            } while(batch.learners.length && cursor<batch.matching);
            downloadCsv('JIET-learners-'+istDate(now()).date+'.csv',rows);
        } catch(error) {status.textContent=error.message;}
        finally {button.disabled=false;}
    };
    find('sessions-csv').onclick=()=>{if(report)downloadCsv('JIET-sessions-'+istDate(now()).date+'.csv',
        [['Session','Title','Completions'],...titles.map((title,i)=>[i+1,title,perSession(report,i)])]);};
    const interval=setInterval(()=>{
        if (!panel.isConnected) {clearInterval(interval);return;}
        if (!document.hidden && !panel.contains(document.activeElement)) refresh(true);
    },10000);
    refresh();
}



let installPrompt;
const offlineKey=(uid,index)=>'jiet.offline.lesson.'+uid+'.'+index;
const offlineSnapshot=uid=>'jiet.offline.profile.'+uid;
const offlineIdentity=()=>googleUser?.uid || offlineUid;
function offlineLesson(index) {
    const uid=offlineIdentity();
    if(!uid)return null;
    try {return JSON.parse(read(offlineKey(uid,index))||'null');} catch {return null;}
}
const hasOfflineLesson=index=>Boolean(offlineLesson(index));
function syncOfflineProfile() {
    if (!profile||!googleUser||offlineMode) return;
    const uid=googleUser.uid;
    if (read('jiet.offline.active')!==uid && !read(offlineSnapshot(uid))) return;
    const snapshot={name:profile.name,photo:profile.photo,admin:false,progress:profile.progress,awards:profile.awards,student:profile.student};
    write(offlineSnapshot(uid),JSON.stringify(snapshot));
    write('jiet.offline.active',uid);
}
function saveOfflineLesson(index,payload,button) {
    const status=document.querySelector('#offline-status');
    if (!('serviceWorker' in navigator)) {status.textContent='Offline installation is unavailable in this browser.';return;}
    const uid=googleUser.uid;
    write(offlineKey(uid,index),JSON.stringify(payload));
    if (!offlineLesson(index)) {status.textContent='Your browser could not save this lesson.';return;}
    write('jiet.offline.active',uid);syncOfflineProfile();
    button.textContent='Saved offline';status.textContent='This lesson is saved on this device.';
}
function enterOffline() {
    const uid=read('jiet.offline.active');
    if (!uid) return;
    try {
        const saved=JSON.parse(read(offlineSnapshot(uid))||'null');
        if (saved?.name && Array.isArray(saved.progress)) {offlineMode=true;offlineUid=uid;profile=saved;name=saved.name;}
    } catch {}
}
function disableOffline() {
    write('jiet.offline.active','');
    write('jiet.pendingSignOut','yes');
    offlineMode=false;offlineUid='';profile=null;googleUser=null;name='';
    if(googleClientPromise)googleClientPromise.then(({auth,authSdk})=>authSdk.signOut(auth)).catch(()=>{});
}
function bindInstall() {
    const button=document.querySelector('[data-install]');
    if(!button)return;
    button.hidden=!installPrompt;
    button.onclick=async()=>{
        if(!installPrompt)return;
        const event=installPrompt;installPrompt=undefined;button.hidden=true;
        await event.prompt();
    };
}
function initializeOffline() {
    if(!navigator.onLine)enterOffline();
    if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
    addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;bindInstall();});
    addEventListener('appinstalled',()=>{installPrompt=undefined;bindInstall();});
    addEventListener('offline',()=>{enterOffline();render();});
    addEventListener('online',async()=>{
        if (!googleHere) return;
        offlineMode=false;offlineUid='';
        try {
            const {auth,authSdk}=await googleClient();
            if(read('jiet.pendingSignOut')==='yes') {await authSdk.signOut(auth);write('jiet.pendingSignOut','');}
            await auth.authStateReady();
            await syncGoogleUser(auth.currentUser);
        } catch {render();}
    });
}

const greetingClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'numeric',hourCycle:'h23'});
function greet() {
    const hour=Number(greetingClock.format(now()));
    return hour<12?'Good morning':hour<17?'Good afternoon':'Good evening';
}
function drawProfile() {
    const student=profile.student||{}, disabled=offlineMode?' disabled':'';
    const input=(key,label,limit)=>'<label for="'+key+'">'+label+'</label><input id="'+key+'" name="'+key+'" maxlength="'+limit+'" value="'+escape(student[key]||'')+'"'+disabled+'>';
    main.innerHTML='<section class="wrap section simple">'+intro+'<h2>Learner profile</h2><div class="card profile-head">'+
        (profile.photo?'<img src="'+escape(profile.photo)+'" alt="Google profile picture" referrerpolicy="no-referrer" width="72" height="72">':'')+
        '<div><h3>'+escape(name)+'</h3><p class="where tight">'+greet()+', '+escape(name)+'.'+(profile.photo?' Picture synced from Google.':'')+'</p></div></div>'+
        '<form class="card profile-form" id="student-profile">'+input('awardName','Name on certificates and badges',80)+
        input('linkedin','LinkedIn handle or profile URL',200)+input('hackerrank','HackerRank handle or profile URL',200)+
        '<p class="where">Leave the award name blank to use your Google display name.</p><button'+disabled+'>Save profile</button><p id="profile-status" role="status">'+
        (offlineMode?'Go online to edit profile settings.':'')+'</p></form><div class="google-entry">'+googleButton()+'<p id="google-status" class="status" role="status"></p></div></section>';
    bindGoogle();
    document.querySelector('#student-profile').onsubmit=async event=>{
        event.preventDefault();
        const form=event.currentTarget,button=form.querySelector('button'),status=document.querySelector('#profile-status');
        button.disabled=true;status.textContent='Saving…';
        try {
            const data=await apiData('/api/profile',postJson(Object.fromEntries(new FormData(form))));
            profile.student=data.student;
            Object.entries(data.student).forEach(([field,value])=>{form.elements[field].value=value;});
            syncOfflineProfile();status.textContent='Profile saved.';
        } catch(error) {status.textContent=error.message;}
        finally {button.disabled=false;}
    };
}
const quizTitles={daily:'Daily MCQ wheel',pre:'Pre-assessment',post:'Post-assessment'};
function drawQuiz(kind,index) {
    const daily=kind==='daily';
    const detail=daily?'Spin to reveal five questions. Earn 20 XP per correct answer.':
        kind==='pre'?'Answer 25 unique questions to see what to focus on before studying.':'Answer 25 unique questions to check what you learned. Earn 10 XP per correct answer.';
    main.innerHTML='<section class="wrap section simple">'+intro+'<h2>'+quizTitles[kind]+(daily?'':' · Session '+(index+1))+'</h2><p class="lede">'+detail+
        '</p><p><a href="'+(daily?'#path':'#lesson/'+(index+1))+'">Back to '+(daily?'sessions':'session')+'</a></p>'+
        '<div id="quiz-panel" class="card" aria-live="polite">'+(offlineMode?'Go online to take scored assessments.':'Loading questions…')+'</div></section>';
    const panel=document.querySelector('#quiz-panel');
    if (offlineMode) return;
    const path='/api/quiz?kind='+kind+(daily?'':'&session='+index);
    apiData(path).then(data=>{if (panel.isConnected) renderQuiz(panel,kind,path,data);})
        .catch(error=>{if(panel.isConnected)panel.textContent=error.message;});
}
function renderQuiz(panel,kind,path,data) {
    const daily=kind==='daily', key='jiet.quiz.'+googleUser.uid+'.'+kind+'.'+data.scope;
    let answers=[];
    try {answers=JSON.parse(read(key)||'[]');} catch {}
    if (!Array.isArray(answers)||answers.length>data.questions.length||answers.some(a=>!Number.isInteger(a)||a<0||a>3)) answers=[];
    if (data.result) {
        const result=data.result;
        if (data.awards&&profile) {profile.awards=data.awards;syncOfflineProfile();}
        panel.innerHTML='<h3>'+result.score+' / '+data.questions.length+' correct</h3><p>'+result.xp+' XP earned</p>'+
            (daily&&result.score>=4?'<p class="pill">This result counts toward your Daily Wheel badges.</p>':'')+
            data.questions.map((q,i)=>{
                const review=result.review[i];
                return '<section class="quiz-review"><h3>'+escape(q.prompt)+'</h3><p>Your answer <strong>'+escape(q.options[result.answers[i]])+
                    '</strong> · Correct answer <strong>'+escape(q.options[review.correct])+'</strong></p><p>'+escape(review.why)+'</p></section>';
            }).join('')+'<a class="button secondary" href="#rewards">View rewards</a>';
        return;
    }
    function choices(q,i) {
        return '<fieldset class="quiz-item"><legend>'+escape(q.prompt)+'</legend>'+q.options.map((option,j)=>
            '<label><input type="radio" name="q'+i+'" value="'+j+'" required'+(answers[i]===j?' checked':'')+'> '+escape(option)+'</label>').join('')+'</fieldset>';
    }
    async function submit(button,status) {
        button.disabled=true;status.textContent='Scoring…';
        try {const result=await apiData(path,postJson({scope:data.scope,answers}));if(panel.isConnected)renderQuiz(panel,kind,path,result);}
        catch(error) {if(panel.isConnected){status.textContent=error.message;button.disabled=false;}}
    }
    if (!daily) {
        panel.innerHTML='<form>'+data.questions.map(choices).join('')+'<button>Submit assessment</button><p role="status"></p></form>';
        const form=panel.firstElementChild;
        form.onsubmit=event=>{
            event.preventDefault();
            const values=new FormData(form);
            answers=data.questions.map((_,i)=>Number(values.get('q'+i)));write(key,JSON.stringify(answers));
            submit(form.querySelector('button'),form.querySelector('[role=status]'));
        };
        return;
    }
    panel.innerHTML='<div class="wheel-wrap" aria-hidden="true"><div class="wheel-pointer"></div><div class="daily-wheel">'+
        [1,2,3,4,5].map((n,i)=>'<span style="--turn:'+(i*72+36)+'deg">'+n+'</span>').join('')+
        '</div></div><p id="wheel-progress"></p><div id="wheel-stage"></div><p id="wheel-status" role="status"></p>';
    const stage=panel.querySelector('#wheel-stage'),status=panel.querySelector('#wheel-status'),label=panel.querySelector('#wheel-progress');
    const disk=panel.querySelector('.daily-wheel');
    let rotation=0;
    function next() {
        const i=answers.length;
        label.textContent=i+' of 5 answered';
        if (i===5) {
            stage.innerHTML='<button>Submit five answers</button>';
            stage.firstElementChild.onclick=event=>submit(event.currentTarget,status);
            return;
        }
        stage.innerHTML='<button>Spin for question '+(i+1)+'</button>';
        stage.firstElementChild.onclick=event=>{
            event.currentTarget.disabled=true;
            rotation=rotation-(rotation%360)+1080+(360-(i*72+36));
            disk.style.transform='rotate('+rotation+'deg)';
            setTimeout(()=>{
                if(!panel.isConnected)return;
                stage.innerHTML='<form>'+choices(data.questions[i],i)+'<button>Save answer</button></form>';
                const form=stage.firstElementChild;
                form.onsubmit=event=>{
                    event.preventDefault();
                    answers.push(Number(new FormData(form).get('q'+i)));write(key,JSON.stringify(answers));next();
                    stage.querySelector('button')?.focus();
                };
                form.querySelector('input')?.focus();
            },matchMedia('(prefers-reduced-motion: reduce)').matches?0:560);
        };
    }
    next();
}
const judgeCases = [
    'Empty input, adjacent meetings, and a long meeting that blocks shorter meetings.',
    'One symbol, equal frequencies, and a merge total requiring a wide integer.',
    'Disconnected graphs, parallel edges, tied weights, and cycles.',
    'Zero capacity, exact fit, and fractional value rounded to two decimals.',
    'Unreachable vertices, zero-cost edges, and duplicate edges.',
    'Repeated deadlines, deadlines larger than n, and zero reward.',
    'Adjacent talks, ties in end times, and no proposals.',
    'Competing tasks with the same deadline and high-profit late tasks.',
    'Zero capacity, fractional loading, and equal value density.',
    'Zero amount, an unreachable amount, and denominations where greedy fails.',
    'Empty input, nested intervals, duplicate intervals, and touching endpoints.',
    'An empty stack, zero-height crates, and stacks already equal.'
];
const whyMethod = [
    'Finishing first gives every remaining talk at least as much room as any later first choice.',
    'The two lightest weights can be siblings at the deepest level of an optimal Huffman tree.',
    'A cheapest crossing edge can safely join two separate components.',
    'Because cargo is divisible, swapping equal weights for higher-value cargo improves the result.',
    'Nonnegative edges ensure no later path can improve the nearest distance you have settled.',
    'Schedule high rewards in the latest available slot to preserve earlier slots for tighter deadlines.',
    'Finishing a talk early preserves every option available after a later finish.',
    'Booking flexible work as late as possible protects earlier slots.',
    'A higher-value kilogram can replace a lower-value one without changing the load.',
    'Largest-note-first can fail. Dynamic programming compares all possible final notes for each exact amount.',
    'Sorting puts potential overlaps next to each other, so a single scan can track the furthest end.',
    'A tallest stack must lose height before all three can have the same total.'
];
function interviewCards(index) {
    return card(index===9||index===10?'Why this approach?':'Why greedy?',paragraph(whyMethod[index])+
        '<p><strong>Why DSA?</strong> Choose a structure that keeps the information you need and an algorithm that uses it without repeating work.</p>'+
        '<p><strong>Relevance to placements</strong> State your rule, explain why it works, test an edge case, then give time and space complexity.</p>')+
        card('HackerRank-style submission','<p>Read from standard input and print only the result in the format shown. If the test provides a starter function, keep its signature and adapt the logic to it.</p><p><strong>Hidden-case practice</strong></p>'+paragraph(judgeCases[index]));
}
function practiceCaseList(cases) {
    if (!cases.length) return '<p>Open this session online to load its practice cases. Save the lesson again to keep them offline.</p>';
    return '<p>Try these edge cases in your editor before you submit to a judge.</p>'+
        cases.map(([title,input,expected,why],i)=>'<details class="practice-case"><summary>'+escape(title)+'</summary>'+
            '<p>'+escape(why)+'</p><div class="practice-io"><div><strong>Input</strong><pre>'+escape(input)+'</pre></div>'+
            '<div><strong>Expected output</strong><pre>'+escape(expected)+'</pre></div></div>'+
            '<button type="button" class="secondary" data-case-input="'+i+'">Load input in editor</button></details>').join('')+
        '<p class="status where" id="loaded-case" role="status"></p>';
}

function showGoogleGate(title) {
    main.innerHTML='<section class="wrap section simple">'+intro+'<h2>'+title+'</h2><p>'+escape(profileError || (authenticating?'Checking your Google account…':'Use your Google account to continue.'))+'</p>'+
        '<div class="google-entry">'+googleButton()+'<p id="google-status" class="status" role="status"></p></div></section>';
    bindGoogle();
}
async function render() {
    const version=++renderVersion;
    const current=route();
    const date=istDate(now()).date;
    activeKey=current+date;
    const navRoute=current.startsWith('#lesson')?'#path':current;
    document.querySelectorAll('nav a').forEach(a=>a.hash===navRoute ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
    document.querySelector('#admin-link').hidden=!profile?.admin;
    refreshHeader();
    if (current==='#home') { drawHome(); return; }
    if (current==='#path') { drawPath(); return; }
    if (current==='#placements') { drawPlacements(); return; }
    if (current==='#visual-lab') { drawVisualLab(); return; }
    if (!profile) {showGoogleGate(current==='#admin'?'Admin sign-in':'Sign in with Google');return;}
    if (current==='#rewards') {drawRewards();return;}
    if (current==='#profile') {drawProfile();return;}
    if (current==='#notifications') {drawNotifications();return;}
    if (current==='#wheel') {drawQuiz('daily');return;}
    if (current.startsWith('#quiz/')) {
        const [,kind,session]=current.split('/');const index=Number(session)-1;
        if(index<0||index>=titles.length){drawPath();return;}
        drawQuiz(kind,index);return;
    }
    if (current==='#admin') {drawAdmin();return;}
    const index=current==='#lesson' ? Math.max(0,titles.findIndex((_,i)=>!completed(i))) : Number(current.split('/')[1])-1;
    if (!Number.isInteger(index)||index<0||index>=titles.length) {drawPath();return;}
    main.innerHTML='<section class="wrap section" role="status">Loading session…</section>';
    try {
        const payload=offlineMode?offlineLesson(index):await apiData('/api/lesson?session='+index);
        if(!payload) throw new Error('Save this session while online before opening it offline.');
        if (version===renderVersion) drawLesson({index,date,topic:payload.topic},payload);
    } catch(error) {
        if (version===renderVersion) main.innerHTML='<section class="wrap section"><h2>Session unavailable</h2><p>'+escape(error.message)+'</p><a href="#path">Back to sessions</a></section>';
    }
}
function tick() {
    const time=now();
    document.querySelector('#clock').textContent=clock.format(time)+' IST';
    document.querySelector('#date').textContent=fullDate.format(time);
    if (activeKey!==route()+istDate(time).date) render();
}
initializeOffline();
if(navigator.onLine) await sync();
tick();
if (googleHere && navigator.onLine) googleClient().catch(()=>{});
setInterval(tick,1000);
setInterval(()=>{
    if (profile && googleUser && !document.hidden) { apiData('/api/profile',{},googleUser).catch(()=>{}); showNotifications(); }
},60000);
setInterval(()=>{
    if (profile && googleUser && !document.hidden) apiData('/api/notifications',{},googleUser).catch(()=>{});
},300000);
addEventListener('hashchange',()=>{render();scrollTo(0,0);});
document.addEventListener('visibilitychange',()=>{if (!document.hidden) tick();});

