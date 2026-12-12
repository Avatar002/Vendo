import {screen,act} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {vi} from 'vitest';
import {failure,renderApp} from './helpers.jsx';
import {FakeSocket} from './fakeSocket.js';
const history=[{id:1,offer_id:5,sender_id:1,sender_name:'Admin',body:'Is it available?',created_at:'2026-12-04 10:00:00'}];
const incoming=(id,offerId,body)=>({event:'message',data:{id,offer_id:offerId,sender_id:1,sender_name:'Admin',body,created_at:'2026-12-04 10:05:00'}});
test('chat loads history, sends over the socket and shows live replies',async()=>{
const user=userEvent.setup();
renderApp('/offers/5/chat',{as:'user',routes:{'GET /offers/5/messages':history}});
expect(await screen.findByText('Is it available?')).toBeInTheDocument();
const socket=FakeSocket.instances[0];
act(()=>socket.open());
expect(screen.getByText('Live')).toBeInTheDocument();
await user.type(screen.getByLabelText('Message'),'Yes it is');
await user.click(screen.getByRole('button',{name:'Send'}));
expect(socket.sent).toEqual([{type:'message',offer_id:5,body:'Yes it is'}]);
act(()=>socket.receive(incoming(2,5,'Great, thanks')));
expect(await screen.findByText('Great, thanks')).toBeInTheDocument();
});
test('chat ignores messages that belong to other offers',async()=>{
renderApp('/offers/5/chat',{as:'user',routes:{'GET /offers/5/messages':history}});
await screen.findByText('Is it available?');
act(()=>FakeSocket.instances[0].receive(incoming(3,6,'Wrong thread')));
expect(screen.queryByText('Wrong thread')).not.toBeInTheDocument();
});
test('chat shows server errors from the socket',async()=>{
renderApp('/offers/5/chat',{as:'user',routes:{'GET /offers/5/messages':history}});
await screen.findByText('Is it available?');
act(()=>FakeSocket.instances[0].receive({event:'error',data:{error:'Forbidden'}}));
expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden');
});
test('pushed notifications update the unread count',async()=>{
renderApp('/',{as:'user'});
await screen.findByRole('search');
act(()=>FakeSocket.instances[0].receive({event:'notification',data:{id:1,type:'offer',body:'New cash offer',read:0,offer_id:1}}));
expect(await screen.findByRole('link',{name:'Notifications (1 unread)'})).toBeInTheDocument();
});
test('a dropped socket reconnects after a short delay',async()=>{
vi.useFakeTimers();
renderApp('/',{as:'user',routes:{'GET /users/me':{id:3,name:'user'}}});
await act(async()=>{});
act(()=>FakeSocket.instances[0].drop(1006));
await act(async()=>{await Promise.resolve();await Promise.resolve()});
act(()=>{vi.advanceTimersByTime(1000)});
expect(FakeSocket.instances).toHaveLength(2);
});
test('an invalid token is not retried',async()=>{
vi.useFakeTimers();
renderApp('/',{as:'user'});
await act(async()=>{});
act(()=>FakeSocket.instances[0].drop(4401));
act(()=>{vi.advanceTimersByTime(20000)});
expect(FakeSocket.instances).toHaveLength(1);
});
test('an unauthorized WebSocket handshake clears the expired session',async()=>{
vi.useFakeTimers();
renderApp('/',{as:'user',routes:{'GET /users/me':failure(401,'Authentication required')}});
await act(async()=>{});
act(()=>FakeSocket.instances[0].drop(1006));
await act(async()=>{await Promise.resolve();await Promise.resolve()});
expect(localStorage.getItem('vendo')).toBeNull();
act(()=>{vi.advanceTimersByTime(20000)});
expect(FakeSocket.instances).toHaveLength(1);
});
