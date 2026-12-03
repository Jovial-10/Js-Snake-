// Netlify Function: the online leaderboard at /api/scores.
// Scores live in Netlify Blobs (one JSON list per mode), no database needed.
import { getStore } from '@netlify/blobs';
import { handleScores } from '../../server/leaderboard.js';

export default async (request) => {
  const store = getStore({ name: 'leaderboard', consistency: 'strong' });
  return handleScores(request, store);
};

export const config = { path: '/api/scores' };
