import '@testing-library/jest-dom/vitest';
import {afterEach,beforeEach,vi} from 'vitest';
import {FakeSocket} from './fakeSocket.js';
const values=new Map();
const storage={
clear:()=>values.clear(),
getItem:key=>values.has(key)?values.get(key):null,
setItem:(key,value)=>values.set(String(key),String(value)),
removeItem:key=>values.delete(String(key))
};
vi.stubGlobal('WebSocket',FakeSocket);
beforeEach(()=>vi.stubGlobal('localStorage',storage));
afterEach(()=>{
vi.useRealTimers();
storage.clear();
FakeSocket.instances.length=0;
});
