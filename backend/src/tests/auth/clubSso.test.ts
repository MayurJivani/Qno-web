import express from 'express';
import http from 'http';
import { AddressInfo } from 'net';
import { generateKeyPairSync, randomUUID, sign } from 'crypto';
import { createClubSso, STATE_COOKIE } from '../../scripts/club-sso';
import { mountClubAuth } from '../../scripts/ClubAuth';

const CLUB = 'http://club.test';
const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');

function token(state: string, claims: object = {}) {
  const now = Math.floor(Date.now() / 1000);
  const h = b64({ alg: 'EdDSA', kid: 'k1' });
  const p = b64({ iss: CLUB, aud: 'qno', sub: 'club-sub-1', email: 'a@b.c', name: 'Ada', nonce: state, iat: now, exp: now + 120, jti: randomUUID(), ...claims });
  return `${h}.${p}.${sign(null, Buffer.from(`${h}.${p}`), privateKey).toString('base64url')}`;
}

let server: http.Server;
let base: string;

beforeAll((done) => {
  const app = express();
  mountClubAuth(app, createClubSso({
    client: 'qno',
    publicUrl: 'http://localhost',
    clubUrl: CLUB,
    fetchKeys: async () => ({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] }),
  }));
  server = app.listen(0, () => {
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    done();
  });
});

afterAll((done) => { server.close(done); });

const callback = (state: string, cookie: string, tok = token(state)) =>
  fetch(`${base}/auth/club/callback?token=${tok}&state=${state}`, { redirect: 'manual', headers: { cookie: `${STATE_COOKIE}=${cookie}` } });

test('start sets the state cookie and redirects to Club', async () => {
  const res = await fetch(`${base}/auth/club/start`, { redirect: 'manual' });
  const loc = new URL(res.headers.get('location')!);
  expect(res.status).toBe(303);
  expect(loc.origin + loc.pathname).toBe(`${CLUB}/sso/authorize`);
  expect(loc.searchParams.get('client')).toBe('qno');
  expect(loc.searchParams.get('redirect_uri')).toBe('http://localhost/auth/club/callback');
  const set = res.headers.get('set-cookie')!;
  expect(set).toContain(`${STATE_COOKIE}=${loc.searchParams.get('state')}`);
  expect(set).toMatch(/HttpOnly/);
  expect(set).toMatch(/SameSite=Lax/);
  expect(set).toMatch(/Path=\/auth\/club/);
});

test('callback hands the Club player to the join screen and clears the cookie', async () => {
  const state = 'a'.repeat(32);
  const res = await callback(state, state);
  expect(res.status).toBe(303);
  const loc = res.headers.get('location')!;
  expect(loc.startsWith('/room#club=')).toBe(true);
  expect(JSON.parse(decodeURIComponent(loc.split('#club=')[1]))).toEqual({ sub: 'club-sub-1', name: 'Ada' });
  expect(res.headers.get('set-cookie')).toMatch(new RegExp(`${STATE_COOKIE}=;`));
});

test('callback rejects a state that does not match the cookie', async () => {
  const res = await callback('a'.repeat(32), 'b'.repeat(32));
  expect(res.status).toBe(303);
  expect(res.headers.get('location')).toBe('/?club=failed');
});

test('callback rejects a token for another game', async () => {
  const state = 'c'.repeat(32);
  const res = await callback(state, state, token(state, { aud: 'haggle' }));
  expect(res.headers.get('location')).toBe('/?club=failed');
});
