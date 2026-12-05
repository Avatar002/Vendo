import {screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {renderApp,session,profile,calls,bodyOf,page} from './helpers.jsx';
const fillSignup=async user=>{
await user.type(screen.getByLabelText('Full name'),'Mona Samir');
await user.type(screen.getByLabelText('Email'),'mona@vendo.test');
await user.type(screen.getByLabelText('Password'),'Password123!');
await user.type(screen.getByLabelText('Phone number'),'010 1234 5678');
await user.selectOptions(screen.getByLabelText('Governorate'),'Giza');
await user.type(screen.getByLabelText('Address or neighborhood'),'Dokki');
};
const signIn=async(user,email)=>{
await user.type(screen.getByLabelText('Email'),email);
await user.type(screen.getByLabelText('Password'),'Password123!');
await user.click(screen.getByRole('button',{name:'Sign in'}));
};
const adminStats={metrics:{users:3,activeListings:3,soldListings:0,offers:0,acceptedOffers:0,openReports:0,averageRating:null},charts:{listingsByCategory:[],offersByStatus:[],listingsPerDay:[]}};
test('sign-up validates the phone number as you type',async()=>{
const user=userEvent.setup();
renderApp('/register');
const phone=screen.getByLabelText('Phone number');
await user.type(phone,'123');
expect(screen.getByText(/Enter a valid phone number/)).toBeInTheDocument();
expect(phone).toHaveAttribute('aria-invalid','true');
await user.clear(phone);
await user.type(phone,'01012345678');
expect(screen.queryByText(/Enter a valid phone number/)).not.toBeInTheDocument();
expect(phone).toHaveAttribute('aria-invalid','false');
});
test('sign-up refuses to submit an incomplete form',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/register');
await user.click(screen.getByRole('button',{name:'Create account'}));
expect(document.getElementById('governorate-error')).toHaveTextContent('Choose a governorate');
expect(screen.getByText('Use at least 8 characters')).toBeInTheDocument();
expect(calls(fetch,'POST','/auth/register')).toHaveLength(0);
});
test('sign-up submits the profile fields and lands on the marketplace',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/register',{routes:{'POST /auth/register':()=>session('user')}});
await fillSignup(user);
await user.click(screen.getByRole('button',{name:'Create account'}));
expect(await screen.findByRole('search')).toBeInTheDocument();
expect(bodyOf(calls(fetch,'POST','/auth/register')[0])).toEqual({name:'Mona Samir',email:'mona@vendo.test',password:'Password123!',phone:'010 1234 5678',governorate:'Giza',city_area:'Dokki'});
});
test('sign-in validates the email before contacting the server',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/login');
await user.type(screen.getByLabelText('Email'),'not-an-email');
await user.click(screen.getByRole('button',{name:'Sign in'}));
expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
expect(calls(fetch,'POST','/auth/login')).toHaveLength(0);
});
test('staff land on the moderation queue after signing in',async()=>{
const user=userEvent.setup();
renderApp('/login',{routes:{'POST /auth/login':()=>session('staff'),'GET /moderation/reports':page([])}});
await signIn(user,'staff@vendo.test');
expect(await screen.findByRole('heading',{name:'Moderation queue'})).toBeInTheDocument();
});
test('admins land on the admin dashboard after signing in',async()=>{
const user=userEvent.setup();
renderApp('/login',{routes:{'POST /auth/login':()=>session('admin'),'GET /admin/stats':adminStats,'GET /admin/users':page([]),'GET /admin/audit-logs':page([])}});
await signIn(user,'admin@vendo.test');
expect(await screen.findByRole('heading',{name:'Admin dashboard'})).toBeInTheDocument();
});
const settings=(extra={})=>({'GET /users/me':profile,'PATCH /users/me':b=>({...profile,...b}),...extra});
test('my profile shows the saved details',async()=>{
renderApp('/profile',{as:'user',routes:settings()});
expect(await screen.findByDisplayValue('+201234567890')).toBeInTheDocument();
expect(screen.getByLabelText('Governorate')).toHaveValue('Giza');
expect(screen.getByLabelText('Address or neighborhood')).toHaveValue('Dokki');
expect(screen.getByLabelText('Bio')).toHaveValue('Hello');
expect(screen.getByLabelText(/Show my phone number/)).not.toBeChecked();
});
test('profile changes and phone visibility are saved',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/profile',{as:'user',routes:settings()});
const phone=await screen.findByLabelText('Phone number');
await user.clear(phone);
await user.type(phone,'0121 234 5678');
await user.clear(screen.getByLabelText('Bio'));
await user.type(screen.getByLabelText('Bio'),'Hello again');
await user.click(screen.getByLabelText(/Show my phone number/));
await user.click(screen.getByRole('button',{name:'Save changes'}));
expect(await screen.findByText('Profile saved.')).toBeInTheDocument();
expect(bodyOf(calls(fetch,'PATCH','/users/me')[0])).toEqual({name:'user',phone:'0121 234 5678',governorate:'Giza',city_area:'Dokki',bio:'Hello again',show_phone:true});
});
test('phone sharing is unavailable without a phone number',async()=>{
renderApp('/profile',{as:'user',routes:settings({'GET /users/me':{...profile,phone:null}})});
expect(await screen.findByLabelText(/Show my phone number/)).toBeDisabled();
});
test('an invalid phone number blocks saving',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/profile',{as:'user',routes:settings()});
const phone=await screen.findByLabelText('Phone number');
await user.clear(phone);
await user.type(phone,'abc');
await user.click(screen.getByRole('button',{name:'Save changes'}));
expect(screen.getByText(/Enter a valid phone number/)).toBeInTheDocument();
expect(calls(fetch,'PATCH','/users/me')).toHaveLength(0);
});
const publicProfile={id:3,name:'Standard',created_at:'2026-01-01 00:00:00',governorate:'Giza',city_area:'Dokki',bio:'Sells electronics',phone:null,trust:{badge:'New',average:null,count:0,score:70},reviews:[]};
test('public profiles show location and bio but no phone when it is private',async()=>{
renderApp('/users/3',{routes:{'GET /users/3':publicProfile}});
expect(await screen.findByText('Dokki, Giza')).toBeInTheDocument();
expect(screen.getByText('Sells electronics')).toBeInTheDocument();
expect(screen.queryByText(/Phone:/)).not.toBeInTheDocument();
});
test('public profiles show the phone when it is shared',async()=>{
renderApp('/users/3',{routes:{'GET /users/3':{...publicProfile,phone:'+201234567890'}}});
expect(await screen.findByRole('link',{name:'+201234567890'})).toHaveAttribute('href','tel:+201234567890');
});
test('accepted offers show the counterpart contact number',async()=>{
const offer={id:5,listing_id:1,seller_id:3,buyer_id:1,buyer_name:'Admin',seller_name:'user',listing_title:'iPhone 13',type:'cash',amount:17000,status:'accepted',reviewed:1,contact_phone:'+201012345678'};
renderApp('/offers',{as:'user',routes:{'GET /offers':[offer]}});
expect(await screen.findByRole('link',{name:'+201012345678'})).toHaveAttribute('href','tel:+201012345678');
});
