import {screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {renderApp,session,calls,bodyOf,failure} from './helpers.jsx';
test('guests are redirected from protected pages to sign in',async()=>{
renderApp('/sell');
expect(await screen.findByRole('heading',{name:'Sign in'})).toBeInTheDocument();
});
test('signing in stores the session and updates the header',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/login',{routes:{'POST /auth/login':()=>session('user')}});
await user.type(screen.getByLabelText('Email'),'user@vendo.test');
await user.type(screen.getByLabelText('Password'),'Password123!');
await user.click(screen.getByRole('button',{name:'Sign in'}));
expect(await screen.findByRole('button',{name:/Sign out/})).toBeInTheDocument();
expect(bodyOf(calls(fetch,'POST','/auth/login')[0])).toEqual({email:'user@vendo.test',password:'Password123!'});
expect(JSON.parse(localStorage.getItem('vendo')).token).toBe('token');
});
test('failed sign in shows the server error',async()=>{
const user=userEvent.setup();
renderApp('/login',{routes:{'POST /auth/login':()=>failure(401,'Invalid credentials')}});
await user.type(screen.getByLabelText('Email'),'user@vendo.test');
await user.type(screen.getByLabelText('Password'),'wrong-password');
await user.click(screen.getByRole('button',{name:'Sign in'}));
expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials');
});
test.each([['user',false,false],['staff',true,false],['admin',true,true]])('%s sees the right role links',async(role,moderation,admin)=>{
renderApp('/',{as:role});
await screen.findByRole('search');
expect(!!screen.queryByRole('link',{name:'Moderation'})).toBe(moderation);
expect(!!screen.queryByRole('link',{name:'Admin'})).toBe(admin);
});
test('standard users are redirected away from the admin dashboard',async()=>{
renderApp('/admin',{as:'user'});
expect(await screen.findByRole('search')).toBeInTheDocument();
expect(screen.queryByRole('heading',{name:'Admin dashboard'})).not.toBeInTheDocument();
});
