#!/usr/bin/env node
// scripts/generate-video-posters.js — extract still WebP posters and 240x150
// thumbnails for any video card in data/ms_prompts_merged.json that lacks a
// poster_rel. Requires ffmpeg and ffprobe on PATH.
//
// Usage:
//   node scripts/generate-video-posters.js [--dry-run] [--force]

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const MERGED_PATH = path.join(ROOT, 'data', 'ms_prompts_merged.json');
const THUMBS_DIR = path.join(ROOT, 'assets', 'thumbs');
const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.m4v']);

const DRY_RUN = process.argv.includes('--dry-run');
const FORCE = process.argv.includes('--force');

function sanitizeId(id) {
  return String(id).replace(/[^A-Za-z0-9._-]/g, '_');
}

function probeDuration(videoPath) {
  try {
    const out = execFileSync(
      'ffprobe',
      [
        '-v', 'error',
        '-show_entries', 'format=duration',
        '-of', 'default=noprint_wrappers=1:nokey=1',
        videoPath,
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim();
    const sec = Number.parseFloat(out);
    return Number.isFinite(sec) && sec > 0 ? sec : 0;
  } catch {
    return 0;
  }
}

function encodeWebpFromPng(pngPath, webpPath, quality) {
  execFileSync(
    'cwebp',
    ['-quiet', '-q', String(quality), '-m', '6', pngPath, '-o', webpPath],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
}

function extractFrame(videoPath, posterPath, seekSec, quality = 82) {
  const tmpPng = path.join(os.tmpdir(), `ms-poster-${process.pid}-${Date.now()}.png`);
  try {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-v', 'error',
        '-ss', seekSec.toFixed(2),
        '-i', videoPath,
        '-frames:v', '1',
        '-c:v', 'png',
        tmpPng,
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    encodeWebpFromPng(tmpPng, posterPath, quality);
  } finally {
    if (fs.existsSync(tmpPng)) fs.unlinkSync(tmpPng);
  }
}

function extractThumb(posterPath, thumbPath) {
  // Match scripts/build_thumbs.py: center-cropped 240x150 WebP at quality 62.
  const tmpPng = path.join(os.tmpdir(), `ms-thumb-${process.pid}-${Date.now()}.png`);
  try {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-v', 'error',
        '-i', posterPath,
        '-frames:v', '1',
        '-vf', 'scale=240:150:force_original_aspect_ratio=increase:flags=lanczos,crop=240:150',
        '-c:v', 'png',
        tmpPng,
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    encodeWebpFromPng(tmpPng, thumbPath, 62);
  } finally {
    if (fs.existsSync(tmpPng)) fs.unlinkSync(tmpPng);
  }
}

function main() {
  const raw = fs.readFileSync(MERGED_PATH, 'utf8').replace(/^\uFEFF/, '');
  const merged = JSON.parse(raw);

  const targets = [];
  for (const record of merged) {
    const rel = String(record.local_rel || '');
    const ext = path.extname(rel).toLowerCase();
    if (!VIDEO_EXTS.has(ext)) continue;
    if (record.poster_rel && !FORCE) continue;
    const posterRel = rel.slice(0, -ext.length) + '.webp';
    targets.push({ record, videoRel: rel, posterRel });
  }

  console.log(`video poster targets: ${targets.length}${DRY_RUN ? ' (dry-run)' : ''}`);
  if (DRY_RUN) {
    for (const item of targets.slice(0, 10)) {
      console.log(`  ${item.record.id}: ${item.videoRel} -> ${item.posterRel}`);
    }
    return;
  }

  fs.mkdirSync(THUMBS_DIR, { recursive: true });
  let postersWritten = 0;
  let thumbsWritten = 0;
  const failures = [];

  for (const item of targets) {
    const videoAbs = path.join(ROOT, item.videoRel);
    const posterAbs = path.join(ROOT, item.posterRel);
    const thumbAbs = path.join(THUMBS_DIR, sanitizeId(item.record.id) + '.webp');

    if (!fs.existsSync(videoAbs)) {
      failures.push(`${item.record.id}: missing video ${item.videoRel}`);
      continue;
    }

    try {
      const duration = probeDuration(videoAbs);
      // Sample around 35% into the clip (capped at 1.8s) to skip dark intro fade-ins.
      const primarySeek = duration > 0 ? Math.min(1.8, Math.max(0.2, duration * 0.35)) : 0.5;
      extractFrame(videoAbs, posterAbs, primarySeek, 82);

      // verify-assets.js enforces >= 2048 B; retry at midpoint / higher quality if frame is tiny (e.g. blank).
      if (!fs.existsSync(posterAbs) || fs.statSync(posterAbs).size < 2048) {
        const midSeek = duration > 0 ? duration * 0.5 : 1.0;
        extractFrame(videoAbs, posterAbs, midSeek, 92);
      }
      if (!fs.existsSync(posterAbs) || fs.statSync(posterAbs).size < 2048) {
        extractFrame(videoAbs, posterAbs, 0, 95);
      }
      const posterSize = fs.statSync(posterAbs).size;
      if (posterSize < 2048) {
        failures.push(`${item.record.id}: poster too small (${posterSize} B)`);
        fs.unlinkSync(posterAbs);
        continue;
      }

      item.record.poster_rel = item.posterRel;
      postersWritten += 1;

      if (!fs.existsSync(thumbAbs) || FORCE) {
        extractThumb(posterAbs, thumbAbs);
        thumbsWritten += 1;
      }
    } catch (error) {
      failures.push(`${item.record.id}: ${error.message}`);
    }
  }

  if (postersWritten > 0) {
    fs.writeFileSync(MERGED_PATH, JSON.stringify(merged, null, 2) + '\n', 'utf8');
  }

  console.log(`posters written: ${postersWritten}, thumbs written: ${thumbsWritten}, failed: ${failures.length}`);
  if (failures.length) {
    for (const line of failures) console.error('  FAIL ' + line);
    process.exit(1);
  }
}

main();
