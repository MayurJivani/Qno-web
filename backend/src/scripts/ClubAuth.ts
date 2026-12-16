// "Sign in with Futile Club" (FRC/Club/SSO.md, room-only games). Qno keeps no accounts: the
// callback hands { sub, name } to the client, which keeps it in localStorage and fills the join name in.
import { Express, Request, Response } from 'express';
import { createClubSso, STATE_COOKIE } from './club-sso';
import { Logger } from '../utils/Logger';

type ClubSso = ReturnType<typeof createClubSso>;

const cookie = (req: Request, name: string) =>
  req.headers.cookie?.split(';').map((c) => c.trim().split('=')).find(([k]) => k === name)?.[1];

const isHttps = (req: Request) => req.secure || req.headers['x-forwarded-proto'] === 'https';

export function mountClubAuth(app: Express, club: ClubSso) {
  app.get('/auth/club/start', (req: Request, res: Response) => {
    const { url, state } = club.start();
    res.cookie(STATE_COOKIE, state, { httpOnly: true, secure: isHttps(req), sameSite: 'lax', maxAge: 600_000, path: '/auth/club' });
    res.redirect(303, url);
  });

  app.get('/auth/club/callback', async (req: Request, res: Response) => {
    res.clearCookie(STATE_COOKIE, { path: '/auth/club' });
    try {
      const { sub, name } = await club.finish(req.query, cookie(req, STATE_COOKIE));
      // Fragment, so it stays out of server logs and the Referer.
      res.redirect(303, `/room#club=${encodeURIComponent(JSON.stringify({ sub, name }))}`);
    } catch (err) {
      Logger.info('CLUB_SSO', `Club sign-in failed: ${(err as Error).message}`);
      res.redirect(303, '/?club=failed');
    }
  });
}
