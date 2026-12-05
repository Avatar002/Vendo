import {screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {renderApp,calls,bodyOf,page} from './helpers.jsx';
const report={id:1,reporter_name:'Admin',listing_id:5,listing_title:'Fake phone',listing_status:'active',reason:'Looks like a scam',status:'open'};
const queue=(pages=1)=>({items:[report],pages,total:1,page:1,limit:10});
const modRoutes=(pages=1)=>({'GET /moderation/reports':()=>queue(pages),'PATCH /moderation/listings/5':b=>({status:b.status}),'PATCH /moderation/reports/1':b=>({...report,status:b.status})});
test('moderators can hide a reported listing',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/moderation',{as:'staff',routes:modRoutes()});
await user.click(await screen.findByRole('button',{name:'Hide'}));
await waitFor(()=>expect(bodyOf(calls(fetch,'PATCH','/moderation/listings/5')[0])).toEqual({status:'hidden'}));
});
test('moderators can dismiss a report',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/moderation',{as:'staff',routes:modRoutes()});
await user.click(await screen.findByRole('button',{name:'Dismiss'}));
await waitFor(()=>expect(bodyOf(calls(fetch,'PATCH','/moderation/reports/1')[0])).toEqual({status:'dismissed'}));
});
test('the moderation queue is paginated on the server',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/moderation',{as:'staff',routes:modRoutes(2)});
await user.click(await screen.findByRole('button',{name:'Next'}));
await waitFor(()=>expect(fetch.mock.calls.map(c=>c[0]).at(-1)).toContain('page=2'));
});
test('standard users cannot open the moderation queue',async()=>{
renderApp('/moderation',{as:'user'});
expect(await screen.findByRole('search')).toBeInTheDocument();
expect(screen.queryByRole('heading',{name:'Moderation queue'})).not.toBeInTheDocument();
});
const stats={metrics:{users:3,activeListings:3,soldListings:0,offers:1,acceptedOffers:0,openReports:0,averageRating:null},charts:{listingsByCategory:[{label:'Electronics',value:2}],offersByStatus:[],listingsPerDay:[{label:'2026-12-04',value:3}]}};
const members={items:[{id:1,name:'admin',email:'admin@vendo.test',role:'admin',listings:0},{id:3,name:'member',email:'user@vendo.test',role:'user',listings:3}],pages:1,total:2,page:1,limit:10};
const adminRoutes={'GET /admin/stats':stats,'GET /admin/users':members,'GET /admin/audit-logs':page([]),'PATCH /admin/users/3/role':b=>({id:3,role:b.role})};
test('the admin dashboard shows metrics and audit tables',async()=>{
renderApp('/admin',{as:'admin',routes:adminRoutes});
expect(await screen.findByText('Active listings')).toBeInTheDocument();
expect(screen.getByRole('region',{name:'Users'})).toBeInTheDocument();
expect(screen.getByRole('region',{name:'Audit log'})).toBeInTheDocument();
});
test('admins can change other roles but not their own',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/admin',{as:'admin',routes:adminRoutes});
expect(await screen.findByLabelText('Role for admin')).toBeDisabled();
await user.selectOptions(screen.getByLabelText('Role for member'),'staff');
await waitFor(()=>expect(bodyOf(calls(fetch,'PATCH','/admin/users/3/role')[0])).toEqual({role:'staff'}));
});
test('owners can delete a listing from my listings after confirming',async()=>{
const user=userEvent.setup();
vi.stubGlobal('confirm',vi.fn(()=>true));
const {fetch}=renderApp('/my-listings',{as:'user',routes:{'GET /listings/mine':{items:[{id:4,title:'Desk',price:100,currency:'EGP',mode:'sell',status:'active'}],pages:1},'DELETE /listings/4':()=>null}});
expect(await screen.findByRole('link',{name:'Edit'})).toHaveAttribute('href','/listings/4/edit');
await user.click(screen.getByRole('button',{name:'Delete'}));
await waitFor(()=>expect(calls(fetch,'DELETE','/listings/4')).toHaveLength(1));
});
