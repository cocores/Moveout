// Reads when a photo was actually taken: EXIF DateTimeOriginal (JPEG), falling back to the file's
// modified time. Used to tell a live camera capture apart from an older photo picked from the library.

function readExifDate(buf) {
  const v = new DataView(buf);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
  let off = 2;
  while (off + 4 < v.byteLength) {
    const marker = v.getUint16(off);
    const len = v.getUint16(off + 2);
    if (marker === 0xffe1 && v.getUint32(off + 4) === 0x45786966) return parseTiff(v, off + 10);
    if ((marker & 0xff00) !== 0xff00) break;
    off += 2 + len;
  }
  return null;
}

function parseTiff(v, start) {
  const le = v.getUint16(start) === 0x4949;
  const u16 = (o) => v.getUint16(start + o, le);
  const u32 = (o) => v.getUint32(start + o, le);
  const readAscii = (o, n) => {
    let s = '';
    for (let i = 0; i < n - 1; i++) s += String.fromCharCode(v.getUint8(start + o + i));
    return s;
  };
  const findTag = (ifd, tag) => {
    const n = u16(ifd);
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12;
      if (u16(e) === tag) return e;
    }
    return null;
  };
  try {
    const ifd0 = u32(4);
    const exifPtr = findTag(ifd0, 0x8769);
    const tryDate = (ifd, tag) => {
      const e = ifd != null && findTag(ifd, tag);
      if (!e) return null;
      const raw = readAscii(u32(e + 8), u32(e + 4)); // "YYYY:MM:DD HH:MM:SS"
      const m = raw.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
      return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : null;
    };
    const exifIfd = exifPtr ? u32(exifPtr + 8) : null;
    return tryDate(exifIfd, 0x9003) || tryDate(exifIfd, 0x9004) || tryDate(ifd0, 0x0132);
  } catch {
    return null;
  }
}

export const LIVE_WINDOW_MS = 10 * 60 * 1000;

/** Returns { takenAt, origin: 'camera' | 'imported', basis: 'exif' | 'file' }. */
export async function inspectCapture(file) {
  let takenAt = null;
  let basis = 'file';
  try {
    takenAt = readExifDate(await file.slice(0, 256 * 1024).arrayBuffer());
    if (takenAt) basis = 'exif';
  } catch {
    /* unreadable: fall back */
  }
  if (!takenAt && file.lastModified) takenAt = file.lastModified;
  const age = takenAt ? Date.now() - takenAt : 0;
  return { takenAt, basis, origin: age > LIVE_WINDOW_MS ? 'imported' : 'camera' };
}
