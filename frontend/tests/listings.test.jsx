import {screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {renderApp,listingItem,page,calls} from './helpers.jsx';
const listUrls=fetch=>fetch.mock.calls.map(c=>c[0]).filter(u=>u.startsWith('/api/v1/listings?'));
test('browse shows listings with price and trust badge',async()=>{
renderApp('/',{routes:{'GET /listings':()=>page([listingItem])}});
expect(await screen.findByRole('link',{name:'iPhone 13'})).toBeInTheDocument();
expect(screen.getByRole('link',{name:'iPhone 13'})).toHaveAttribute('href','/listings/1');
expect(screen.getByText('18,000 EGP')).toBeInTheDocument();
expect(screen.getByText('Electronics · For sale · used')).toBeInTheDocument();
expect(screen.getByText('Trusted · 4.8/5 from 6')).toBeInTheDocument();
expect(screen.getByText('Featured')).toBeInTheDocument();
expect(screen.getByText(/Product details, prices, locations, and trade requests are fictional/)).toBeInTheDocument();
});
test('opening a listing shows its product page and category',async()=>{
const user=userEvent.setup();
renderApp('/',{routes:{'GET /listings':()=>page([listingItem]),'GET /listings/1':listingItem}});
await user.click(await screen.findByRole('link',{name:'iPhone 13'}));
expect(await screen.findByRole('heading',{name:'iPhone 13'})).toBeInTheDocument();
expect(screen.getByText(/Electronics · Giza · used · For sale/)).toBeInTheDocument();
expect(screen.getAllByRole('link',{name:'Sign in'}).at(-1)).toHaveAttribute('href','/login');
expect(screen.getByText('to make an offer.')).toBeInTheDocument();
});
test('filters are sent to the server',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/',{routes:{'GET /listings':()=>page([listingItem])}});
await screen.findByRole('link',{name:'iPhone 13'});
await user.type(screen.getByLabelText('Min price (EGP)'),'100');
await user.selectOptions(screen.getByLabelText('Governorate'),'Giza');
await waitFor(()=>{
const url=listUrls(fetch).at(-1);
expect(url).toContain('min_price=100');
expect(url).toContain('governorate=Giza');
});
});
test('pagination requests the next page',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/',{routes:{'GET /listings':()=>page([listingItem],2)}});
await screen.findByRole('link',{name:'iPhone 13'});
await user.click(screen.getByRole('button',{name:'Next'}));
await waitFor(()=>expect(listUrls(fetch).at(-1)).toContain('page=2'));
});
test('signed-in users can save a listing',async()=>{
const user=userEvent.setup();
const {fetch}=renderApp('/',{as:'user',routes:{'GET /listings':()=>page([listingItem]),'PUT /favorites/1':()=>null}});
await user.click(await screen.findByRole('button',{name:/^Save/}));
expect(await screen.findByRole('button',{name:/^Saved/,pressed:true})).toBeInTheDocument();
expect(calls(fetch,'PUT','/favorites/1')).toHaveLength(1);
});
test('guests do not see the save button',async()=>{
renderApp('/',{routes:{'GET /listings':()=>page([listingItem])}});
await screen.findByRole('link',{name:'iPhone 13'});
expect(screen.queryByRole('button',{name:/^Save/})).not.toBeInTheDocument();
});

test('category strip renders only labeled category actions',async()=>{
const user=userEvent.setup();
renderApp('/',{routes:{'GET /listings':()=>page([listingItem]),'GET /categories':[ {id:1,name:'Electronics'}, {id:3,name:'Furniture'} ]}});
expect(await screen.findByRole('button',{name:'All Listings'})).toBeInTheDocument();
expect(screen.getByRole('button',{name:'Filter by Electronics'})).toBeInTheDocument();
expect(screen.getByRole('button',{name:'Filter by Furniture'})).toBeInTheDocument();
await user.click(screen.getByRole('button',{name:'Filter by Electronics'}));
expect(screen.getByRole('button',{name:'Filter by Electronics'})).toHaveAttribute('aria-pressed','true');
});
