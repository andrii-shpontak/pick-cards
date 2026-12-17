import { describe, expect, it } from 'vitest';
import { stashFormSnapshot, setScanDraft, takeFormSnapshot, takeScanDraft } from './scanDraft';

describe('scanDraft', () => {
  it('hands the value over exactly once', () => {
    setScanDraft({ number: '4820000190193', format: 'ean13' });
    expect(takeScanDraft()).toEqual({ number: '4820000190193', format: 'ean13' });
    expect(takeScanDraft()).toBeNull();
  });

  it('keeps only the latest draft', () => {
    setScanDraft({ number: '1', format: 'code128' });
    setScanDraft({ number: '2', format: 'qrcode' });
    expect(takeScanDraft()?.number).toBe('2');
  });

  it('hands the stashed form over exactly once', () => {
    const values = {
      name: 'АТБ',
      number: '',
      displayNumber: '',
      color: '#E63946',
      note: '',
      favorite: false,
      format: null,
    };
    stashFormSnapshot({ values, cover: null });
    expect(takeFormSnapshot()).toEqual({ values, cover: null });
    expect(takeFormSnapshot()).toBeNull();
  });
});
