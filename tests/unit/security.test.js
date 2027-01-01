// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import { request } from 'node:http';

const require = createRequire(import.meta.url);
const app = require('../../server.cjs');
let server;
let port;

function call(path, payload, headers = {}) {
  return new Promise((resolve, reject) => {
    const body = payload === undefined ? null : JSON.stringify(payload);
    const req = request({
      hostname: '127.0.0.1', port, path,
      method: body === null ? 'GET' : 'POST',
      headers: body === null ? headers : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), ...headers }
    }, res => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { text += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

beforeAll(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  port = server.address().port;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
afterAll(() => new Promise(resolve => server.close(resolve)));

describe('Security boundaries', () => {
  it('serves a fresh script nonce with no unsafe inline scripts', async () => {
    const first = await call('/');
    const second = await call('/');
    const csp = first.headers['content-security-policy'];
    const nonce = csp.match(/'nonce-([^']+)'/)[1];
    expect(first.status).toBe(200);
    expect(first.text).toContain('nonce="' + nonce + '"');
    expect(csp.split(';').find(s => s.trim().startsWith('script-src '))).not.toContain("'unsafe-inline'");
    expect(csp).toContain("script-src-attr 'none'");
    expect(second.headers['content-security-policy']).not.toContain(nonce);
  });
  it('rejects malformed or excessive input before contacting Google', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect((await call('/chat-endpoint', { prompt: ['invalid'] })).status).toBe(400);
    expect((await call('/chat-endpoint', { prompt: 'x'.repeat(2001) })).status).toBe(400);
    expect((await call('/api/translate', { text: 'Hello', target: 'xx' })).status).toBe(400);
    expect((await call('/api/translate', { text: ['x'.repeat(1001)], target: 'hi' })).status).toBe(400);
    expect((await call('/chat-endpoint', { prompt: 'x'.repeat(33000) })).status).toBe(413);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('fails safely when API keys have not been configured', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubEnv('TRANSLATION_API_KEY', '');
    expect((await call('/chat-endpoint', { prompt: 'Hello' })).status).toBe(503);
    expect((await call('/api/translate', { text: 'Hello', target: 'hi' })).status).toBe(503);
  });
  it('does not relay error details from providers', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'fake-key-for-tests');
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({ error: 'internal provider detail' }) })));
    const result = await call('/chat-endpoint', { prompt: 'Hello' });
    expect(result.status).toBe(502);
    expect(result.text).not.toContain('internal provider detail');
    expect(result.text).not.toContain('fake-key');
  });
  it('accepts valid translation requests and the Maithili code mapping', async () => {
    vi.stubEnv('TRANSLATION_API_KEY', 'fake-key-for-tests');
    const fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: { translations: [{ translatedText: 'Translated' }] } }) }));
    vi.stubGlobal('fetch', fetch);
    const result = await call('/api/translate', { text: ['Hello'], target: 'ma' });
    expect(result.status).toBe(200);
    expect(JSON.parse(fetch.mock.calls[0][1].body).target).toBe('mai');
  });
  it('rate-limits translation calls even from a local client', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubEnv('TRANSLATION_API_KEY', '');
    let result;
    for (let i = 0; i < 31; i++) result = await call('/api/translate', { text: 'Hello', target: 'hi' });
    expect(result.status).toBe(429);
  });
});
