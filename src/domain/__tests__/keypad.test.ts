import { appendKeypadChar } from '../keypad';

describe('AmountKeypad input logic', () => {
  it('builds valid Naira amounts with at most 2 decimal places', () => {
    let val = '';
    val = appendKeypadChar(val, '1');
    val = appendKeypadChar(val, '5');
    val = appendKeypadChar(val, '0');
    val = appendKeypadChar(val, '.');
    val = appendKeypadChar(val, '5');
    val = appendKeypadChar(val, '9');
    val = appendKeypadChar(val, '8'); // ignored: 3rd decimal digit
    expect(val).toBe('150.59');
  });

  it('prevents duplicate decimals and leading zeros', () => {
    expect(appendKeypadChar('', '.')).toBe('0.');
    expect(appendKeypadChar('12.5', '.')).toBe('12.5');
    expect(appendKeypadChar('0', '0')).toBe('0');
    expect(appendKeypadChar('0', '7')).toBe('7');
    expect(appendKeypadChar('7', 'backspace')).toBe('');
  });
});
