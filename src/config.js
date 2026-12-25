require('dotenv').config({ quiet: true });

const isTest = process.env.NODE_ENV === 'test';
const databaseUrl = isTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;
const jwtSecret = process.env.JWT_SECRET;

if (!databaseUrl) throw new Error('Database URL is not set (see .env.example)');
if (!jwtSecret || jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');

module.exports = {
  isTest,
  databaseUrl,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  port: Number(process.env.PORT) || 3000,
};
