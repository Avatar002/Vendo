import {isEqualValue,formatMoney} from '../src/lib/value.js';
test('values within five percent count as equal',()=>{
expect(isEqualValue(10000,10400)).toBe(true);
expect(isEqualValue(10000,10500)).toBe(true);
expect(isEqualValue(10000,10600)).toBe(false);
});
test('money is formatted with grouping and currency',()=>{expect(formatMoney(18000,'EGP')).toBe('18,000 EGP')});
