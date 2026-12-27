import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ensureWebCrypto, normalizeTextForSpeech } from '../src/services/tts.service.js';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');

test('TTS-COMPAT-01: package.json engines and .node-version pin Node >= 20 for Railway/Nixpacks', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(BACKEND_ROOT, 'package.json'), 'utf8'));
  assert.ok(pkg.engines?.node, 'Expected engines.node in backend/package.json');
  const match = String(pkg.engines.node).match(/(\d+)/);
  assert.ok(match && Number(match[1]) >= 20, `Expected engines.node >= 20, got ${pkg.engines.node}`);

  const nodeVersion = fs.readFileSync(path.join(BACKEND_ROOT, '.node-version'), 'utf8').trim();
  const nvMatch = nodeVersion.match(/^(\d+)/);
  assert.ok(nvMatch && Number(nvMatch[1]) >= 20, `Expected .node-version >= 20, got ${nodeVersion}`);
});

test('TTS-COMPAT-02: ensureWebCrypto polyfills missing global crypto without overriding existing crypto', () => {
  const mockMissing = {};
  assert.equal(ensureWebCrypto(mockMissing), true);
  assert.equal(typeof mockMissing.crypto.getRandomValues, 'function');
  assert.equal(typeof mockMissing.crypto.subtle.digest, 'function');

  const sentinel = {
    getRandomValues() {},
    subtle: { digest() {} },
  };
  const mockExisting = { crypto: sentinel };
  assert.equal(ensureWebCrypto(mockExisting), false);
  assert.equal(mockExisting.crypto, sentinel);
});

test('TTS-COMPAT-03: Bangla and English synthesis work even when globalThis.crypto starts undefined (Node 18 simulation)', async () => {
  const script = `
    Object.defineProperty(globalThis, 'crypto', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    const { synthesizeMekuSpeech } = await import('./src/services/tts.service.js');
    const bn = await synthesizeMekuSpeech({
      text: 'আপনার গাড়ির engine overheating হচ্ছে। প্রথমে coolant level পরীক্ষা করুন।',
      lang: 'bn-BD',
    });
    const en = await synthesizeMekuSpeech({
      text: 'Please check your engine oil level and cooling fan.',
      lang: 'en',
    });
    console.log(JSON.stringify({
      bnVoice: bn.profile.voiceId,
      bnBytes: bn.buffer.length,
      enVoice: en.profile.voiceId,
      enBytes: en.buffer.length,
      hasCryptoNow: typeof globalThis.crypto?.subtle?.digest === 'function',
    }));
  `;

  const { stdout } = await execFileAsync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: BACKEND_ROOT,
    timeout: 30000,
  });

  const result = JSON.parse(stdout.trim());
  assert.equal(result.hasCryptoNow, true);
  assert.equal(result.bnVoice, 'bn-BD-PradeepNeural');
  assert.ok(result.bnBytes > 5000, `Expected valid Bangla MP3 > 5000B, got ${result.bnBytes}`);
  assert.equal(result.enVoice, 'en-IN-PrabhatNeural');
  assert.ok(result.enBytes > 5000, `Expected valid English MP3 > 5000B, got ${result.enBytes}`);
});

test('TTS-COMPAT-04: normalizeTextForSpeech transliterates mixed Bangla-English terms cleanly', () => {
  const mixed = normalizeTextForSpeech('আপনার **engine overheating** হচ্ছে। `coolant level` দেখুন।', true);
  assert.match(mixed, /ইঞ্জিন/);
  assert.match(mixed, /ওভারহিটিং/);
  assert.match(mixed, /কুল্যান্ট লেভেল/);
  assert.doesNotMatch(mixed, /\*\*|`/);
});
