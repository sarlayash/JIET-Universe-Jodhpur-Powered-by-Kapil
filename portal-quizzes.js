
function numeric(prompt,value,why) {
    const choices=new Set([value]);
    let seed=quizHash(prompt);
    while(choices.size<4) {
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        choices.add(Math.max(0,value+(seed%15)-7));
    }
    return {prompt,options:[...choices].map(String),correct:0,why};
}
const cases = [
    a=>numeric('Four talks run ['+a+','+(a+2)+'), ['+(a+2)+','+(a+4)+'), ['+(a+4)+','+(a+6)+'), and ['+a+','+(a+8)+'). What is the maximum number you can book in one hall?',3,'The three short talks touch without overlapping. The long one uses the hall by itself.'),
    a=>numeric('Huffman coding starts with weights '+[a,2*a,4*a,8*a].join(', ')+'. What is the total merge cost?',25*a,'The two smallest weights merge into 3a, then 3a + 4a makes 7a, and 7a + 8a makes 15a. Add those three merge costs.'),
    a=>numeric('A triangle has undirected edge weights '+[a,a+2,a+5].join(', ')+'. What is its minimum spanning tree cost?',2*a+2,'Use the two cheapest edges. In a triangle those two edges already connect every vertex.'),
    a=>numeric('A knapsack holds '+(a+3)+' kg. Take from a 3 kg lot worth 7 per kg and an '+(a+8)+' kg lot worth 4 per kg. Supplies are divisible. What is the maximum value?',21+4*a,'Take the full higher-density lot and fill the remaining capacity from the cheaper lot.'),
    a=>numeric('A directed edge from S to T costs '+(2*a+8)+'. The route through V costs '+a+' from S to V and '+(a+1)+' from V to T. What is the shortest distance from S to T?',2*a+1,'Add the two edge costs through V and compare the sum with the direct route.'),
    a=>numeric('Jobs A, B and C take one slot each. Their (deadline, reward) pairs are (2,'+(a+6)+'), (1,'+(a+3)+'), and (1,'+a+'). What is the maximum reward?',2*a+9,'Put the highest reward in slot 2 to leave slot 1 available for the next highest reward.'),
    a=>numeric('A conference hall can host one talk at a time. Four proposals are ['+a+','+(a+1)+'), ['+(a+1)+','+(a+3)+'), ['+(a+2)+','+(a+3)+'), and ['+(a+3)+','+(a+4)+'). What is the largest compatible set size?',3,'Take the first talk, either of the talks ending at the third boundary, and then the last talk.'),
    a=>numeric('A freelancer has two available days. Three one-day jobs pay '+(a+20)+', '+(a+10)+', and '+a+' with respective deadlines 1, 1 and 2. What is the best total reward?',2*a+20,'Only one of the first two jobs fits before day 1 ends. Choose the higher reward and do the third job on day 2.'),
    a=>numeric('A drone can carry '+(a+2)+' kg. A 2 kg lot is worth 10 points per kilogram. A larger divisible lot is worth 3 points per kilogram. What is the highest value?',20+3*a,'Use both kilograms of the higher-value supply, then fill the remaining capacity at the lower rate.'),
    a=>numeric('An ATM has unlimited notes of 1, 3 and 4. What is the minimum number of notes to withdraw '+(4*a+2)+' exactly?',a+1,'Using a−1 notes of 4 and two notes of 3 achieves the amount. With only a notes, the most the ATM could give is 4a.'),
    a=>numeric('Merge touching or overlapping slots ['+a+','+(a+4)+'], ['+(a+2)+','+(a+7)+'] and ['+(a+7)+','+(a+9)+']. What is the end of the merged slot?',a+9,'The second slot overlaps the first and the third slot touches the merged interval.'),
    a=>numeric('Three stacks listed top first are ['+a+',3], ['+(a+1)+',3] and ['+(a+2)+',3]. What is the largest common height after removing tops?',3,'Their starting heights differ, but each stack can reach height 3 by removing its top item.')
];
const concepts=[
    ['For selecting the most non-overlapping activities, which sort is the useful greedy rule?',['Earliest finish','Earliest start','Longest duration','Latest start'],'An early finish leaves room for other activities.'],
    ['Which structure gives the next two smallest Huffman weights efficiently?',['Min-heap','FIFO queue','Stack','Hash set'],'A min-heap retrieves the least weight on each removal.'],
    ['What should Kruskal do with an edge whose endpoints are already in the same component?',['Skip it','Always take it','Double its cost','Drop both vertices'],'Taking the edge would form a cycle.'],
    ['Why can you use value per weight for fractional knapsack?',['You can split each item','Weights are always equal','Picking any item is safe','Capacity is always unlimited'],'Divisibility lets you exchange equal amounts of weight.'],
    ['Which input property supports the standard Dijkstra correctness argument?',['All edge costs are nonnegative','The graph is complete','Every vertex is reachable','There is only one edge'],'With nonnegative edges, a future route cannot lower the minimum just settled.'],
    ['Where should a profitable unit-time job go if several valid slots are free?',['The latest available slot before its deadline','The first slot every time','Any slot after its deadline','The slot next to the lowest-paying job'],'The latest valid slot preserves earlier slots for tighter deadlines.'],
    ['The hall is free exactly when a booking ends. What comparison admits the next booking?',['start ≥ previous end','start > previous end only','start < previous end','end ≤ previous start'],'Equal endpoints are compatible under the problem’s rule.'],
    ['Which change breaks the unit-time freelancer scheduling model?',['Jobs take different numbers of days','Rewards differ','Two jobs share a deadline','Deadlines are positive'],'The one-slot scheduling proof assumes every job takes one slot.'],
    ['What should the drone use to compare two divisible supplies?',['Value per kilogram','Total value only','Weight only','Alphabetical supply name'],'Value density measures what each unit of capacity earns.'],
    ['Which method works for arbitrary positive note denominations?',['Dynamic programming over amounts','Always taking the largest note','Sorting the notes without counting','Printing amount divided by the largest note'],'Trying every denomination as the last note accounts for counterexamples to greedy.'],
    ['Why do we take the larger end when merging two intervals?',['To keep the full covered range','To shorten the union','To keep only the smaller slot','To force a gap between slots'],'The larger end preserves all time covered by either interval.'],
    ['If three stack totals differ, which stack must lose height before they can agree?',['A tallest stack','The shortest stack','Always stack 1','No stack'],'Removals only decrease totals, so a tallest stack cannot remain at its current height.']
];
const followups=[
    ['Why can replacing the first activity with the earliest finisher preserve a feasible schedule?',['It ends no later than the old first choice','It always starts earlier','It has the most overlap','It makes later activities shorter'],'Everything feasible after the old finish is still feasible after an earlier finish.'],
    ['After combining two Huffman weights, what happens next?',['Put their sum back among the candidates','Discard the new sum','Freeze the smallest input forever','Remove the largest weight'],'The merged group acts as a new candidate with the sum of the two weights.'],
    ['What should a minimum spanning tree solution do on a disconnected graph under this contract?',['Print -1','Print the cost of one component','Add an imaginary edge','Print the largest edge'],'No set of the supplied edges spans all vertices.'],
    ['Where can the fractional greedy choice fail when the problem is changed?',['When every item must be taken whole','When capacity is zero','When density has ties','When weights are positive'],'The exchange proof depends on taking part of an item.'],
    ['What should the solution print for an unreachable vertex under this contract?',['-1','0','The largest tentative distance','The source vertex number'],'No finite distance was found for that vertex.'],
    ['Why is it enough to consider at most n time slots for n unit jobs?',['At most n jobs can be completed','No deadline can exceed n','Every reward equals n','All jobs must start on day n'],'Moving selected jobs earlier can only help them meet their deadlines.'],
    ['What is the count for an empty conference schedule?',['0','1','-1','It depends on the hall size'],'There are no proposals to accept.'],
    ['Why does the latest-slot rule help a second job with a tighter deadline?',['It preserves an earlier slot','It increases the reward','It changes the second deadline','It makes the second job shorter'],'Putting flexible work later keeps earlier times available.'],
    ['What should the drone return when capacity is zero?',['0.00','The value of the smallest item','-1','The highest value density'],'No supply fits, so the total delivered value is zero.'],
    ['What should an ATM solution return when the exact amount cannot be assembled?',['-1','0','The largest note available','A rounded amount'],'The contract uses -1 to signal that exact change is impossible.'],
    ['Given [1,10] followed by [3,4], what is the merged interval?',['[1,10]','[1,4]','[3,10]','[3,4]'],'A nested interval cannot shrink the union.'],
    ['If one stack is empty, what is the largest common height for nonnegative crates?',['0','1','The largest other total','It is impossible to match'],'Both remaining stacks can be emptied.']
];
const questionText = ([prompt,options,why])=>({prompt,options,correct:0,why});
function quizHash(text) {
    let hash=2166136261;
    for (const char of text) hash=Math.imul(hash^char.codePointAt(0),16777619);
    return hash>>>0;
}
function orderedOptions(question,key) {
    const order=[0,1,2,3];
    let seed=quizHash(key);
    for(let i=order.length-1;i>0;i--){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const j=seed%(i+1);
        [order[i],order[j]]=[order[j],order[i]];
    }
    return {...question,options:order.map(i=>question.options[i]),correct:order.indexOf(question.correct)};
}
function makeQuiz(uid,kind,scope) {
    let questions;
    if (kind==='daily') {
        const day=Math.floor(Date.parse(scope)/86400000);
        const offset=(day+quizHash(uid)%cases.length)%cases.length;
        const stride=[1,5,7,11][quizHash(uid+scope)%4];
        const variation=Math.max(0,day-Math.floor(Date.UTC(2026,11,6)/86400000));
        questions=Array.from({length:5},(_,i)=>cases[(offset+i*stride)%cases.length](variation*5+i+8));
    } else {
        const session=Number(scope);
        const post=kind==='post';
        const first=cases[session](4+session*3+Number(post));
        const second=questionText((post?followups:concepts)[session]);
        const third=cases[session](70+session*3+Number(post));
        questions=[first,second,third];
    }
    return questions.map((item,i)=>orderedOptions(item,uid+':'+kind+':'+scope+':'+i));
}
async function awardStats(db,uid) {
    const totals=await db.prepare("SELECT COALESCE(SUM(xp),0) AS bonus, SUM(CASE WHEN kind='daily' AND score>=4 THEN 1 ELSE 0 END) AS strong_days FROM portal_quizzes WHERE uid=?").bind(uid).first();
    const {results}=await db.prepare("SELECT completed_at FROM portal_quizzes WHERE uid=? AND kind='daily' AND score>=4 ORDER BY completed_at LIMIT 5").bind(uid).all();
    return {bonus:totals?.bonus||0,strongDays:totals?.strong_days||0,dailyMedals:results.map(row=>row.completed_at)};
}
async function quizPortal(request,db,user,url,now) {
    const kind=url.searchParams.get('kind');
    if (!['daily','pre','post'].includes(kind)) return json({error:'Unknown assessment.'},400);
    const querySession=url.searchParams.get('session');
    if (kind!=='daily' && (querySession===null || querySession==='' || !isSession(Number(querySession))))
        return json({error:'Invalid session.'},400);
    const scope=kind==='daily'?istDate(new Date(now)).date:String(Number(querySession));
    if (kind==='post' && !await db.prepare('SELECT session FROM portal_completions WHERE uid=? AND session=?').bind(user.uid,Number(scope)).first())
        return json({error:'Mark the session complete before taking its post-assessment.'},403);
    const questions=makeQuiz(user.uid,kind,scope);
    const select=()=>db.prepare('SELECT score,xp,answers FROM portal_quizzes WHERE uid=? AND kind=? AND scope=?').bind(user.uid,kind,scope).first();
    let result=await select();
    if (request.method==='POST') {
        let body;
        try {body=JSON.parse(await request.text());} catch {return json({error:'Invalid response.'},400);}
        if (body?.scope!==scope) return json({error:'This challenge has changed. Reload it before submitting.'},409);
        if (!Array.isArray(body.answers)||body.answers.length!==questions.length||
            !body.answers.every(answer=>Number.isInteger(answer)&&answer>=0&&answer<4))
            return json({error:'Choose one answer for every question.'},400);
        if (!result) {
            const score=body.answers.filter((answer,i)=>answer===questions[i].correct).length;
            const xp=score*(kind==='daily'?20:kind==='post'?10:0);
            await db.prepare('INSERT OR IGNORE INTO portal_quizzes (uid,kind,scope,score,xp,answers,completed_at) VALUES (?,?,?,?,?,?,?)')
                .bind(user.uid,kind,scope,score,xp,JSON.stringify(body.answers),now).run();
            result=await select();
        }
    } else if (request.method!=='GET') return json({error:'Method not allowed.'},405);
    return json({scope,questions:questions.map(({prompt,options})=>({prompt,options})),
        result:result?{score:result.score,xp:result.xp,answers:JSON.parse(result.answers),
            review:questions.map(({correct,why})=>({correct,why}))}:null,
        awards:result?await awardStats(db,user.uid):null});
}

