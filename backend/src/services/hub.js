const sockets=new Map();
export function join(userId,ws){
if(!sockets.has(userId))sockets.set(userId,new Set());
sockets.get(userId).add(ws);
}
export function leave(userId,ws){
sockets.get(userId)?.delete(ws);
}
export function push(userId,event,data){
for(const ws of sockets.get(userId)||[])if(ws.readyState===1)ws.send(JSON.stringify({event,data}));
}
