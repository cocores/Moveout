// Vercel Blob (private store) behind the small interface server/vault.js uses.
import { del, get, head, list, put } from '@vercel/blob';

export const blobConfigured = () => !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);

export const blobStore = {
  async put(pathname, body) {
    await put(pathname, body, { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: typeof body === 'string' ? 'application/json' : 'application/octet-stream' });
  },
  async getStream(pathname) {
    const r = await get(pathname, { access: 'private', useCache: false });
    return r?.statusCode === 200 ? r.stream : null;
  },
  async getText(pathname) {
    const s = await this.getStream(pathname);
    return s ? new Response(s).text() : null;
  },
  async exists(pathname) {
    try {
      return !!(await head(pathname));
    } catch {
      return false;
    }
  },
  async list(prefix) {
    const out = [];
    let cursor;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      out.push(...page.blobs.map((b) => b.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return out;
  },
  async del(pathnames) {
    if (pathnames.length) await del(pathnames);
  },
};
