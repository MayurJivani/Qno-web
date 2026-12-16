// app.ts
import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import path from 'path';
import dotenv from 'dotenv';
import { setupWebSocketServer } from './scripts/WebSocket';
import { Logger } from './utils/Logger';
import { createClubSso } from './scripts/club-sso';
import { mountClubAuth } from './scripts/ClubAuth';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');

// No CORS and no body parsers: the only traffic is the static app and its
// same-origin socket, so there is nothing for another origin to call.
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.set({
    'Content-Security-Policy':
      "default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; " +
      "object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  next();
});

const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');
app.use(express.static(frontendDistPath));

// Middleware, routes, and other Express configurations
// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

mountClubAuth(app, createClubSso({
  client: 'qno',
  publicUrl: process.env.PUBLIC_URL || `http://localhost:${PORT}`,
  clubUrl: process.env.CLUB_URL || undefined,
}));

// Serve frontend app for all non-API routes
app.get('/{*path}', (_req: Request, res: Response) => {
  res.sendFile(path.join(frontendDistPath, 'index.html'));
});

// Initialize WebSocket server
setupWebSocketServer(server);

server.listen(PORT, () => {
  Logger.info('SERVER_START', `Server is running on port ${PORT}`);
});
