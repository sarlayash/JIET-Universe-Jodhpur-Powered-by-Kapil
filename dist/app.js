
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
const route = () => ['#lesson','#path'].includes(location.hash) ? location.hash : '#home';
const completed = date => read('jiet.done.'+date) === 'yes';
const message = slot => slot.open ? 'Open now · Locks at 8:00 pm IST' : 'Lab closed · Opens at 8:00 am IST';
const intro = '<p class="eyebrow">JIET Universe · Jodhpur · Powered by Kapil</p>';

async function sync() {
    try {
        const id = read('jiet.visitor') || crypto.randomUUID();
        write('jiet.visitor',id);
        const response = await fetch('/api/status', {headers:{'X-Lab-Visitor':id}, cache:'no-store'});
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
        '<a class="button" href="#lesson">Open daily lab</a> <button class="secondary" id="rename" type="button">Change name</button>' :
        '<form class="join" id="join"><label class="sr-only" for="learner">Your name</label><input id="learner" name="learner" placeholder="Enter your name" maxlength="60" autocomplete="given-name" required><button>Begin the journey</button></form>';
    main.innerHTML = '<section class="hero"><div class="wrap hero-grid"><div>'+intro+
        '<h1>One day.<br>One problem.<br><em>One learning.</em></h1><p class="lede">Build your problem-solving skills one day at a time. Start with a familiar situation, see the idea in action, then try it in code.</p>'+
        (name ? '<p>Welcome, '+escape(name)+'.</p>' : '')+join+'<p class="status">'+message(slot)+'</p></div>'+
        '<figure><img src="assets/hero.jpg" alt="Engineering students working together at a laptop"><figcaption>Data structures &amp; advanced coding</figcaption></figure></div></section>'+
        '<section class="wrap section"><div class="today"><div><p class="eyebrow">Today’s problem</p><h2>'+escape(titles[slot.index])+'</h2><p class="where">'+slot.topic+' · '+fullDate.format(now())+'</p></div><a class="button secondary" href="#lesson">'+(slot.open?'View today’s lab':'View lab hours')+'</a></div>'+
        '<div class="grid"><article class="card"><h3>Understand the problem</h3><p>Use a campus example to see what you’re solving and why it matters.</p></article><article class="card"><h3>Follow the decisions</h3><p>Step through an example and compare three ways to solve it.</p></article><article class="card"><h3>Practise for placements</h3><p>Write code in Java, C, C++ or Python and rehearse your interview explanation.</p></article></div></section>'+
        '<aside class="wrap banner"><img src="assets/jodhpur.jpg" alt="Jodhpur rooftops at dawn with a laptop and notebook in the foreground" loading="lazy"><div><h2>Start with Greedy Algorithms</h2><p>Six sessions that show when a good choice now leads to the best result overall.</p><p><a href="#path">Explore the syllabus</a></p></div></aside>';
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
        '<div class="full toolbar"><button id="done">'+(completed(slot.date)?'Completed today':'Mark today complete')+'</button><span id="done-status" role="status"></span></div></div>';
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
    const draft = ()=>'jiet.draft.'+slot.date+'.'+select.value;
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
        write('jiet.done.'+slot.date,'yes');
        event.target.textContent = 'Completed today';
        document.querySelector('#done-status').textContent = 'Progress saved on this browser.';
    };
}

async function render() {
    const version = ++renderVersion;
    const slot = getDailySlot(now());
    const current = route();
    activeKey = current+slot.date+slot.open;
    document.querySelectorAll('nav a').forEach(a=>a.hash===current ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
    if (current==='#home') {drawHome(slot); return;}
    if (current==='#path') {drawPath(slot); return;}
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
setInterval(tick,1000);
addEventListener('hashchange',()=>{render();scrollTo(0,0);});
document.addEventListener('visibilitychange',()=>{if (!document.hidden) tick();});

