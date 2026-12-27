import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const rootDir = process.cwd();
const profilePath = path.resolve(rootDir, 'src', 'data', 'profile.json');

function extractGoogleDriveId(url) {
  if (!url) return null;
  const matchFile = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchFile) return matchFile[1];
  const matchId = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchId) return matchId[1];
  return null;
}

/**
 * Directly stream and parse JSON data from Google Drive URL into memory
 */
async function streamJsonFromDrive(driveUrl) {
  const fileId = extractGoogleDriveId(driveUrl);
  if (!fileId) {
    throw new Error(`Unable to extract Google Drive file ID from URL: ${driveUrl}`);
  }

  const downloadUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
  console.log(`📡 Streaming certificates directly from Google Drive (${fileId})...`);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  const res = await fetch(downloadUrl, { signal: controller.signal, redirect: 'follow' });
  clearTimeout(timeout);

  if (!res.ok) {
    throw new Error(`Google Drive stream failed with HTTP status ${res.status}`);
  }

  const text = await res.text();
  const parsed = JSON.parse(text);

  if (!Array.isArray(parsed.certifications)) {
    throw new Error('Streamed JSON does not contain a "certifications" array.');
  }

  console.log(`✅ Successfully streamed ${parsed.certifications.length} certificates into memory.`);
  return parsed.certifications;
}

function isPublicCredentialUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const lower = url.toLowerCase();
  return !lower.includes('drive.google.com') && /^https?:\/\//.test(lower);
}

function parseIssueDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return 0;
  const parsed = Date.parse(`1 ${dateStr}`);
  return Number.isNaN(parsed) ? 0 : parsed;
}

async function syncCertificates() {
  const driveUrl = process.env.CERTIFICATES_DRIVE_URL;
  if (!driveUrl) {
    console.error('❌ CERTIFICATES_DRIVE_URL is not set in environment or .env');
    process.exit(1);
  }

  try {
    const certsFromDb = await streamJsonFromDrive(driveUrl);

    const profile = fs.existsSync(profilePath)
      ? JSON.parse(fs.readFileSync(profilePath, 'utf8'))
      : {};

    // Treat Drive JSON as the single source of truth, sorted newest-first
    const deduped = new Map();
    const sorted = [...certsFromDb].sort(
      (a, b) => parseIssueDate(b.issue_date) - parseIssueDate(a.issue_date)
    );

    for (const c of sorted) {
      const title = String(c.name || '').trim();
      if (!title) continue;
      const issuer = c.issuer ? String(c.issuer).trim() : '';
      const issueDate = c.issue_date ? String(c.issue_date).trim() : '';
      const publicUrl = isPublicCredentialUrl(c.credential_url) ? c.credential_url.trim() : '';

      const key = `${title.toLowerCase()}::${issuer.toLowerCase()}`;
      if (deduped.has(key)) continue;

      if (publicUrl || issueDate) {
        const entry = { title };
        if (issuer) entry.issuer = issuer;
        if (issueDate) entry.issueDate = issueDate;
        if (publicUrl) entry.credentialUrl = publicUrl;
        deduped.set(key, entry);
      } else {
        deduped.set(key, issuer ? `${title} (${issuer})` : title);
      }
    }

    const synced = Array.from(deduped.values());
    profile.certifications = synced;
    fs.writeFileSync(profilePath, JSON.stringify(profile, null, 2) + '\n', 'utf8');

    console.log(`✅ Synced ${synced.length} certifications from Drive into src/data/profile.json (newest first)`);
  } catch (err) {
    console.error('❌ Certificate streaming error:', err.message);
    process.exit(1);
  }
}

syncCertificates();
