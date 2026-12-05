export class FakeSocket{
static instances=[];
constructor(url){
this.url=url;
this.readyState=0;
this.sent=[];
FakeSocket.instances.push(this);
}
send(data){this.sent.push(JSON.parse(data))}
close(){this.readyState=3;this.onclose?.({code:1000})}
open(){this.readyState=1;this.onopen?.()}
receive(payload){this.onmessage?.({data:JSON.stringify(payload)})}
drop(code){this.readyState=3;this.onclose?.({code})}
}
