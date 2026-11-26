export function appendKeypadChar(current: string, key: string): string {
  if (key === 'backspace') {
    return current.length <= 1 ? '' : current.slice(0, -1);
  }
  if (key === '.') {
    if (current.includes('.')) {
      return current;
    }
    return current === '' ? '0.' : `${current}.`;
  }
  if (!/^\d$/.test(key)) {
    return current;
  }

  const dotIndex = current.indexOf('.');
  if (dotIndex !== -1 && current.length - dotIndex > 2) {
    return current;
  }

  const wholeDigits = dotIndex === -1 ? current : current.slice(0, dotIndex);
  if (dotIndex === -1 && wholeDigits.length >= 9) {
    return current;
  }

  if (current === '0') {
    return key === '0' ? '0' : key;
  }
  return `${current}${key}`;
}
