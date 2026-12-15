import { describe, expect, it } from 'vitest';
import { SPANISH, setLang, t, tn } from '../src/lib/i18n';

describe('i18n', () => {
  it('falls back to English and fills placeholders', () => {
    setLang('en');
    expect(t('Go home')).toBe('Go home');
    setLang('es');
    expect(t('Go home')).toBe('Ir al inicio');
    expect(t('No such key {x}', { x: 1 })).toBe('No such key 1');
    expect(tn(2, '{n} unit', '{n} units')).toBe('2 unidades');
    setLang('en');
  });

  it('keeps every placeholder in each Spanish entry', () => {
    const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
    const bad = Object.entries(SPANISH).filter(([en, es]) => vars(en) !== vars(es));
    expect(bad).toEqual([]);
  });

  it('has no empty translations', () => {
    expect(Object.entries(SPANISH).filter(([, es]) => !es || typeof es !== 'string')).toEqual([]);
  });
});
