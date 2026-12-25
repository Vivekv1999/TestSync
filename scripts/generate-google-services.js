#!/usr/bin/env node
/**
 * Generates `android/app/google-services.json` from `.env` (or process.env in CI).
 * Zero external dependencies.
 *
 * Usage:
 *   node scripts/generate-google-services.js
 *   node scripts/generate-google-services.js --from-json "C:\path\to\google-services.json"
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT, '.env');
const OUTPUT_PATH = path.join(ROOT, 'android', 'app', 'google-services.json');

const REQUIRED_KEYS = [
  'FIREBASE_PROJECT_NUMBER',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_STORAGE_BUCKET',
  'FIREBASE_MOBILESDK_APP_ID',
  'FIREBASE_PACKAGE_NAME',
  'FIREBASE_API_KEY',
];

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const result = {};
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

function extractEnvFromJson(jsonPath) {
  const fullPath = path.resolve(jsonPath);
  if (!fs.existsSync(fullPath)) {
    console.error(`File not found: ${fullPath}`);
    process.exit(1);
  }
  const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const client = Array.isArray(data.client) ? data.client[0] : null;
  if (!data.project_info || !client) {
    console.error('Invalid google-services.json format.');
    process.exit(1);
  }

  const lines = [
    `FIREBASE_PROJECT_NUMBER=${data.project_info.project_number || ''}`,
    `FIREBASE_PROJECT_ID=${data.project_info.project_id || ''}`,
    `FIREBASE_STORAGE_BUCKET=${data.project_info.storage_bucket || ''}`,
    `FIREBASE_MOBILESDK_APP_ID=${client.client_info?.mobilesdk_app_id || ''}`,
    `FIREBASE_PACKAGE_NAME=${client.client_info?.android_client_info?.package_name || 'com.testsync'}`,
    `FIREBASE_API_KEY=${client.api_key?.[0]?.current_key || ''}`,
  ];
  if (data.project_info.firebase_url) {
    lines.push(`FIREBASE_DATABASE_URL=${data.project_info.firebase_url}`);
  }
  const oauthClientId = client.oauth_client?.[0]?.client_id;
  if (oauthClientId) {
    lines.push(`FIREBASE_OAUTH_CLIENT_ID=${oauthClientId}`);
  }

  console.log('# Paste these lines into your `.env` file:\n');
  console.log(lines.join('\n'));
}

function generateFromEnv() {
  const fileEnv = parseEnvFile(ENV_PATH);
  const get = key => (process.env[key] || fileEnv[key] || '').trim();

  if (!fs.existsSync(ENV_PATH) && !REQUIRED_KEYS.every(k => get(k))) {
    console.error(
      'Missing `.env` file. Copy `.env.example` to `.env` and fill in your Firebase values.',
    );
    process.exit(1);
  }

  const missing = REQUIRED_KEYS.filter(k => !get(k));
  if (missing.length > 0) {
    console.error(
      `Missing required Firebase env variable(s): ${missing.join(', ')}\n` +
        'Fill them in `.env` (see `.env.example`).',
    );
    process.exit(1);
  }

  const projectInfo = {
    project_number: get('FIREBASE_PROJECT_NUMBER'),
    project_id: get('FIREBASE_PROJECT_ID'),
    storage_bucket: get('FIREBASE_STORAGE_BUCKET'),
  };

  const databaseUrl = get('FIREBASE_DATABASE_URL');
  if (databaseUrl) {
    projectInfo.firebase_url = databaseUrl;
  }

  const oauthClients = [];
  const oauthClientId = get('FIREBASE_OAUTH_CLIENT_ID');
  if (oauthClientId) {
    oauthClients.push({
      client_id: oauthClientId,
      client_type: 3,
    });
  }

  const output = {
    project_info: projectInfo,
    client: [
      {
        client_info: {
          mobilesdk_app_id: get('FIREBASE_MOBILESDK_APP_ID'),
          android_client_info: {
            package_name: get('FIREBASE_PACKAGE_NAME'),
          },
        },
        oauth_client: oauthClients,
        api_key: [
          {
            current_key: get('FIREBASE_API_KEY'),
          },
        ],
        services: {
          appinvite_service: {
            other_platform_oauth_client: [],
          },
        },
      },
    ],
    configuration_version: '1',
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), {recursive: true});
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Generated ${path.relative(ROOT, OUTPUT_PATH)} from .env`);
}

// Entry point
const fromJsonIdx = process.argv.indexOf('--from-json');
if (fromJsonIdx !== -1) {
  const jsonPath = process.argv[fromJsonIdx + 1];
  if (!jsonPath) {
    console.error('Usage: node scripts/generate-google-services.js --from-json <path>');
    process.exit(1);
  }
  extractEnvFromJson(jsonPath);
} else {
  generateFromEnv();
}
