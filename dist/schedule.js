
export const titles = [
    'Activity Selection', 'Huffman Coding', 'Minimum Spanning Tree',
    'Fractional Knapsack', 'Dijkstra’s Algorithm', 'Job Sequencing',
    'Conference Hall Manager: Optimal Activity Scheduling',
    'Freelancer Task Scheduler: Maximizing Profit with Deadlines',
    'Emergency Supply Drone: Maximizing Resource Value Delivery',
    'ATM Cash Dispenser Optimization: Minimum Notes for a Given Amount',
    'Consolidating Meeting Time Slots',
    'Equal Stack Sum Game'
];
export const topics = ['Greedy Algorithms', 'Greedy Algorithms', 'Greedy Algorithms', 'Greedy Algorithms',
    'Greedy Algorithms', 'Greedy Algorithms', 'Interval Scheduling', 'Job Sequencing',
    'Fractional Knapsack', 'Dynamic Programming', 'Interval Merging', 'Greedy Algorithms'];
const parts = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'});
export function istDate(time) {
    const values = Object.fromEntries(parts.formatToParts(time).map(({type,value})=>[type,value]));
    return {date:[values.year,values.month,values.day].join('-')};
}

