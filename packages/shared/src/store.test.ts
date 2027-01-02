import { describe, expect, it } from 'vitest';
import { storeSchema } from './store.js';

const rsPuram = {
  code: 'RSP',
  name: 'RS Puram',
  type: 'STORE',
  address: '12 DB Road, RS Puram',
  pincode: '641002',
  phone: '',
  canShip: true,
  canPickup: true,
};

/** The first message for each wrong field. */
const errorsOf = (input: unknown) => {
  const errors: Record<string, string> = {};
  for (const { path, message } of storeSchema.safeParse(input).error?.issues ?? []) {
    errors[path.join('.')] ??= message;
  }
  return errors;
};

describe('storeSchema', () => {
  it('cleans the values: trims them, puts the code in capitals, makes an empty phone null', () => {
    const typed = { ...rsPuram, code: ' rsp ', name: ' RS Puram ', pincode: ' 641002 ' };
    expect(storeSchema.parse(typed)).toEqual({ ...rsPuram, phone: null });
  });

  it('accepts its own result again, because the form sends the cleaned values', () => {
    const cleaned = storeSchema.parse(rsPuram);
    expect(storeSchema.parse(cleaned)).toEqual(cleaned);
  });

  it('saves a phone in the same form as a profile does', () => {
    expect(storeSchema.parse({ ...rsPuram, phone: '98765 43210' }).phone).toBe('+919876543210');
  });

  it.each(['AB', 'WH-01', 'ABCDEFGHIJ', '42'])('accepts the code "%s"', (code) => {
    expect(errorsOf({ ...rsPuram, code })).toEqual({});
  });

  it.each(['A', 'ABCDEFGHIJK', 'RS PURAM', '-RSP', 'RSP!'])('rejects the code "%s"', (code) => {
    expect(errorsOf({ ...rsPuram, code })).toEqual({
      code: 'Use 2 to 10 letters, digits or hyphens, for example RSP',
    });
  });

  it.each(['64100', '6410022', '041002', '64100a'])('rejects the pincode "%s"', (pincode) => {
    expect(errorsOf({ ...rsPuram, pincode })).toEqual({
      pincode: 'Enter a 6-digit pincode, for example 641002',
    });
  });

  it('treats spaces as empty, and names every empty field', () => {
    expect(errorsOf({ ...rsPuram, code: ' ', name: ' ', address: ' ', pincode: ' ' })).toEqual({
      code: 'Enter a store code',
      name: 'Enter a store name',
      address: 'Enter an address',
      pincode: 'Enter a pincode',
    });
  });

  it('names every field when nothing is sent', () => {
    expect(Object.keys(errorsOf({}))).toEqual(Object.keys(rsPuram));
  });

  it('rejects an unknown type, a line break and a text that is too long', () => {
    expect(
      errorsOf({ ...rsPuram, type: 'KIOSK', name: 'RS\nPuram', address: 'x'.repeat(301) }),
    ).toEqual({
      type: 'Choose store or warehouse',
      name: 'This contains characters that are not allowed',
      address: 'Use at most 300 characters',
    });
  });

  it('drops values that an admin may not set', () => {
    const extra = { ...rsPuram, retailerId: 'other', isActive: false, lat: 0 };
    expect(storeSchema.parse(extra)).toEqual({ ...rsPuram, phone: null });
  });
});
