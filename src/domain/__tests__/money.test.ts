import { formatNaira, koboToInputString, nairaInputToKobo } from '../money';

describe('money domain (kobo integer precision)', () => {
  it('parses integer and decimal Naira inputs into exact integer kobo', () => {
    expect(nairaInputToKobo('0')).toBe(0);
    expect(nairaInputToKobo('1500')).toBe(150000);
    expect(nairaInputToKobo('1,500.50')).toBe(150050);
    expect(nairaInputToKobo('19.99')).toBe(1999);
    expect(nairaInputToKobo('0.5')).toBe(50);
    expect(nairaInputToKobo('12.')).toBe(1200);
  });

  it('rejects invalid or negative Naira strings', () => {
    expect(nairaInputToKobo('')).toBeNull();
    expect(nairaInputToKobo('-500')).toBeNull();
    expect(nairaInputToKobo('12.345')).toBeNull();
    expect(nairaInputToKobo('abc')).toBeNull();
  });

  it('converts kobo back to clean editable input strings', () => {
    expect(koboToInputString(150000)).toBe('1500');
    expect(koboToInputString(150050)).toBe('1500.50');
    expect(koboToInputString(5)).toBe('0.05');
  });

  it('formats Naira cleanly for outdoor readability', () => {
    expect(formatNaira(150000)).toBe('₦1,500');
    expect(formatNaira(150050)).toBe('₦1,500.50');
    expect(formatNaira(-25000)).toBe('-₦250');
    expect(formatNaira(25000, { signed: true })).toBe('+₦250');
    expect(formatNaira(0, { signed: true })).toBe('₦0');
    expect(formatNaira(10000, { showKobo: true })).toBe('₦100.00');
  });
});
