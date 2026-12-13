import { createApp } from './src/app.js';
import { env } from './src/config/env.js';
import { testDatabaseConnection } from './src/config/db.js';

const app = createApp();

async function startServer() {
  try {
    const db = await testDatabaseConnection();
    console.log(`[PartsBondhu API] Connected to MySQL database: ${db?.activeDb}`);
  } catch (err) {
    console.warn(`[PartsBondhu API] Warning: Initial MySQL ping failed (${err.message}). Make sure XAMPP MySQL is running.`);
  }

  app.listen(env.port, () => {
    console.log(`[PartsBondhu API] Server running at http://localhost:${env.port}/api/v1`);
    console.log(`[PartsBondhu TTS] Bangla Male: ${env.tts.banglaVoice} | English Male: ${env.tts.englishVoice}`);
  });
}

startServer();
