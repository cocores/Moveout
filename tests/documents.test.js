import { describe, expect, it } from 'vitest';
import { fmtBytes, parseLeaseLink } from '../src/lib/documents';

describe('parseLeaseLink', () => {
  it.each([
    ['https://app.docusign.com/documents/details/abc', 'DocuSign'],
    ['https://na3.docusign.net/Signing/abc', 'DocuSign'],
    ['https://drive.google.com/file/d/123/view', 'Google Drive'],
    ['www.dropbox.com/s/abc/lease.pdf', 'Dropbox'],
    ['https://willow.appfolio.com/occupancies/12', 'AppFolio'],
    ['https://acme.managebuilding.com/manager/app/leases/3', 'Buildium'],
    ['https://my.turbotenant.com/owners/leases/9', 'TurboTenant'],
    ['https://example.org/lease.pdf', ''],
  ])('%s → %s', (url, provider) => expect(parseLeaseLink(url).provider).toBe(provider));

  it('adds https when the scheme is missing', () => expect(parseLeaseLink('drive.google.com/x').url).toBe('https://drive.google.com/x'));
  it('does not match look-alike hosts', () => expect(parseLeaseLink('https://docusign.com.evil.example/x').provider).toBe(''));
  it.each(['', 'not a link', 'javascript:alert(1)', 'mailto:a@b.co', 'https://localhost/x'])('rejects %j', (raw) => expect(parseLeaseLink(raw).error).toBeTruthy());
});

describe('fmtBytes', () => {
  it('reads sizes in KB and MB', () => {
    expect(fmtBytes(300)).toBe('1 KB');
    expect(fmtBytes(250 * 1024)).toBe('250 KB');
    expect(fmtBytes(3.4 * 1048576)).toBe('3.4 MB');
  });
});
