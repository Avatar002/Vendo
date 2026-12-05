import '@testing-library/jest-dom/vitest';
import {afterEach,vi} from 'vitest';
import {FakeSocket} from './fakeSocket.js';
vi.stubGlobal('WebSocket',FakeSocket);
afterEach(()=>{
vi.useRealTimers();
localStorage.clear();
FakeSocket.instances.length=0;
});
