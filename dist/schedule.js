
export const titles = ['Activity Selection','Huffman Coding','Minimum Spanning Tree','Fractional Knapsack','Dijkstra’s Algorithm','Job Sequencing'];
const parts = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
export function istDate(time) {
    const values = Object.fromEntries(parts.formatToParts(time).map(({type,value})=>[type,value]));
    return {date:[values.year,values.month,values.day].join('-'),hour:Number(values.hour)};
}
export function getDailySlot(time) {
    const {date,hour} = istDate(time);
    const days = Math.floor((Date.parse(date)-Date.UTC(2026,11,6))/86_400_000);
    return {date,index:((days%titles.length)+titles.length)%titles.length,open:hour>=8 && hour<20};
}

