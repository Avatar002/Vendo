import {render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {vi} from 'vitest';
import Pager from '../src/components/Pager.jsx';
import TrustBadge from '../src/components/TrustBadge.jsx';
import BarChart from '../src/components/BarChart.jsx';
import SampleShowcase from '../src/components/SampleShowcase.jsx';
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
test('sample product photos are clearly marked as not for sale',()=>{
render(<SampleShowcase/>);
expect(screen.getByRole('heading',{name:'Sample product photos'})).toBeInTheDocument();
expect(screen.getAllByRole('img')).toHaveLength(9);
expect(screen.getAllByText('Sample · Not for sale')).toHaveLength(9);
expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
