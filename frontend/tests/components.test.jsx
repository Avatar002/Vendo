import {render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {vi} from 'vitest';
import Pager from '../src/components/Pager.jsx';
import TrustBadge from '../src/components/TrustBadge.jsx';
import BarChart from '../src/components/BarChart.jsx';
import DemoNotice from '../src/components/DemoNotice.jsx';
test('pager disables previous on the first page and advances',async()=>{
const onChange=vi.fn();
render(<Pager page={1} pages={3} onChange={onChange}/>);
expect(screen.getByRole('button',{name:'Previous'})).toBeDisabled();
await userEvent.click(screen.getByRole('button',{name:'Next'}));
expect(onChange).toHaveBeenCalledWith(2);
});
test('trust badge shows the rating summary',()=>{
render(<TrustBadge trust={{badge:'Trusted',average:4.8,count:6}}/>);
expect(screen.getByText('Trusted · 4.8/5 from 6')).toBeInTheDocument();
});
test('trust badge shows only the label for new users',()=>{
render(<TrustBadge trust={{badge:'New',average:null,count:0}}/>);
expect(screen.getByText('New')).toBeInTheDocument();
});
test('chart bars are keyboard focusable and announce their values',async()=>{
render(<BarChart title="Listings" data={[{label:'Electronics',value:2},{label:'Furniture',value:1}]}/>);
await userEvent.tab();
expect(screen.getByText('Electronics: 2')).toBeInTheDocument();
await userEvent.tab();
expect(screen.getByText('Furniture: 1')).toBeInTheDocument();
});
test('demo notice makes fictional listings and offer tools clear',()=>{
render(<DemoNotice/>);
expect(screen.getByText(/Product details, prices, locations, and trade requests are fictional/)).toBeInTheDocument();
expect(screen.getByText(/These listings belong to the admin profile shown as seller/)).toBeInTheDocument();
expect(screen.getByText(/use offers to test the workflow only/)).toBeInTheDocument();
});
