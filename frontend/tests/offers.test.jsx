import {screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {renderApp,listingItem,page,calls,bodyOf} from './helpers.jsx';
const target={...listingItem,id:9,price_egp:10000,price:10000};
const detailRoutes=(ownListings,extra={})=>({
'GET /listings/9':target,
'GET /listings':()=>page([]),
'GET /listings/mine':(body,query)=>ownListings(query.get('page')),
...extra,
});
test('swap proposals load every page and offer only active listings within five percent',async()=>{
const user=userEvent.setup();
const firstPage=page([{id:19,title:'Too pricey',status:'active',price_egp:20000}],2);
const secondPage=page([
{id:20,title:'Close match',status:'active',price_egp:10200},
{id:21,title:'Inactive exact match',status:'sold',price_egp:10000},
{id:22,title:'Too pricey',status:'active',price_egp:20000},
{id:23,title:'Exact match',status:'active',price_egp:10000},
],2);
const {fetch}=renderApp('/listings/9',{as:'user',routes:detailRoutes(pageNumber=>pageNumber==='2'?secondPage:firstPage)});
await user.click(await screen.findByLabelText('Equal-value swap'));
expect(await screen.findByRole('option',{name:'Close match'})).toBeInTheDocument();
expect(screen.getByRole('option',{name:'Close match'})).toHaveValue('20');
expect(screen.getByRole('option',{name:'Exact match'})).toHaveValue('23');
expect(screen.queryByRole('option',{name:'Too pricey'})).not.toBeInTheDocument();
expect(screen.queryByRole('option',{name:'Inactive exact match'})).not.toBeInTheDocument();
await waitFor(()=>{
const requests=calls(fetch,'GET','/listings/mine');
expect(requests).toHaveLength(2);
expect(requests[0][1].headers.Authorization).toBe('Bearer token');
});
});
test('a cash offer is submitted with its currency',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/listings/9',{as:'user',routes:detailRoutes(()=>page([]),{'POST /listings/9/offers':()=>({id:1})})});
await user.type(await screen.findByLabelText('Amount'),'500');
await user.selectOptions(screen.getByLabelText('Currency'),'USD');
await user.click(screen.getByRole('button',{name:'Send offer'}));
expect(await screen.findByText(/Offer sent/)).toBeInTheDocument();
expect(bodyOf(calls(fetch,'POST','/listings/9/offers')[0])).toEqual({type:'cash',amount:500,currency:'USD'});
});
test('a swap proposal is submitted with the chosen listing',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/listings/9',{as:'user',routes:detailRoutes(()=>page([{id:20,title:'Close match',status:'active',price_egp:10000}]),{'POST /listings/9/offers':()=>({id:2})})});
await user.click(await screen.findByLabelText('Equal-value swap'));
await user.selectOptions(await screen.findByLabelText(/Your listing/),'20');
await user.click(screen.getByRole('button',{name:'Send offer'}));
await waitFor(()=>expect(bodyOf(calls(fetch,'POST','/listings/9/offers')[0])).toEqual({type:'swap',swap_listing_id:20}));
});
test('sellers cannot make offers on their own listing',async()=>{
renderApp('/listings/9',{as:'user',routes:detailRoutes(()=>page([]),{'GET /listings/9':{...target,seller_id:3}})});
await screen.findByRole('heading',{name:'iPhone 13'});
expect(screen.queryByRole('button',{name:'Send offer'})).not.toBeInTheDocument();
});
test('swap listing fetch errors are displayed instead of appearing as an empty list',async()=>{
const user=userEvent.setup();
renderApp('/listings/9',{as:'user',routes:detailRoutes(()=>({__status:500,error:'Database unavailable'}))});
await user.click(await screen.findByLabelText('Equal-value swap'));
expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your listings: Database unavailable');
});
test('no matching active listing explains the equal-value requirement',async()=>{
const user=userEvent.setup();
renderApp('/listings/9',{as:'user',routes:detailRoutes(
()=>page([{id:20,title:'Different value',status:'active',price_egp:20000}]),
)});
await user.click(await screen.findByLabelText('Equal-value swap'));
expect(await screen.findByText(/No active listing is within 5%/)).toBeInTheDocument();
});
const offer={id:5,listing_id:1,seller_id:3,buyer_id:1,buyer_name:'Admin',seller_name:'user',listing_title:'iPhone 13',type:'cash',amount:17000,status:'pending',reviewed:0};
test('sellers can accept a pending offer',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/offers',{as:'user',routes:{'GET /offers':[offer],'PATCH /listings/1/offers/5':b=>({...offer,status:b.status})}});
await user.click(await screen.findByRole('button',{name:'Accept'}));
await waitFor(()=>expect(bodyOf(calls(fetch,'PATCH','/listings/1/offers/5')[0])).toEqual({status:'accepted'}));
});
test('buyers can cancel their pending offers',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/offers',{as:'admin',routes:{'GET /offers':[offer],'PATCH /listings/1/offers/5':b=>({...offer,status:b.status})}});
await user.click(await screen.findByRole('button',{name:'Cancel'}));
await waitFor(()=>expect(bodyOf(calls(fetch,'PATCH','/listings/1/offers/5')[0])).toEqual({status:'cancelled'}));
});
test('accepted offers prompt for a review until one is submitted',async()=>{
const user=userEvent.setup();
let reviewed=0;
const {fetch}=renderApp('/offers',{as:'user',routes:{'GET /offers':()=>[{...offer,status:'accepted',reviewed}],'POST /offers/5/reviews':()=>{reviewed=1;return {id:1}}}});
expect(await screen.findByRole('heading',{name:'Rate your deal with Admin'})).toBeInTheDocument();
await user.selectOptions(screen.getByLabelText('Rating'),'4');
await user.click(screen.getByRole('button',{name:'Submit review'}));
await waitFor(()=>expect(screen.queryByRole('heading',{name:/Rate your deal/})).not.toBeInTheDocument());
expect(bodyOf(calls(fetch,'POST','/offers/5/reviews')[0])).toEqual({rating:4,body:''});
});
