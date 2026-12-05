import {normalizePhone,rules} from '../src/lib/validation.js';
import {homeFor} from '../src/lib/roles.js';
test.each([['010 1234 5678','+201012345678'],['+20 10 1234 5678','+201012345678'],['0020-112-3456789','+201123456789'],['+44 20 7946 0958','+442079460958']])('%s is normalized',(input,expected)=>{expect(normalizePhone(input)).toBe(expected)});
test.each(['12345','0301234567','abc','','+0123456789'])('%s is rejected',input=>{expect(normalizePhone(input)).toBeNull()});
test('phone rules distinguish required and optional numbers',()=>{
expect(rules.phone('')).not.toBe('');
expect(rules.optionalPhone('')).toBe('');
expect(rules.optionalPhone('abc')).not.toBe('');
expect(rules.phone('01012345678')).toBe('');
});
test('governorates must come from the list',()=>{
expect(rules.governorate('Giza')).toBe('');
expect(rules.governorate('Atlantis')).not.toBe('');
});
test('each role lands on its own home page',()=>{
expect(homeFor('admin')).toBe('/admin');
expect(homeFor('staff')).toBe('/moderation');
expect(homeFor('user')).toBe('/');
});
