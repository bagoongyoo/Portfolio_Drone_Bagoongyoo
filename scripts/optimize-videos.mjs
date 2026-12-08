#!/usr/bin/env node
/**
 * Kompres video dari folder sumber menjadi versi web yang ringan.
 *
 *   node scripts/optimize-videos.mjs           -> proses yang belum ada saja
 *   node scripts/optimize-videos.mjs --force   -> proses ulang semuanya
 *
 * Membaca scripts/videos.config.json, lalu menulis:
 *   media/preview/<id>.mp4   klip 4 detik, tanpa suara, 480px (untuk thumbnail & hero)
 *   media/poster/<id>.webp   gambar sampul
 *   media/full/<id>.mp4      video lengkap, sisi pendek 720px (dibuka di modal)
 *   assets/js/projects.js    data yang dibaca situs
 * Butuh ffmpeg di PATH.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(join(root, "scripts/videos.config.json"), "utf8"));
const force = process.argv.includes("--force");
for (const d of ["media/preview", "media/poster", "media/full"]) mkdirSync(join(root, d), { recursive: true });

function ff(args) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg gagal: " + args.join(" "));
}
function probe(file) {
  const r = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries",
    "stream=width,height", "-show_entries", "format=duration", "-of", "json", file], { encoding: "utf8" });
  const j = JSON.parse(r.stdout);
  return { w: j.streams[0].width, h: j.streams[0].height, dur: parseFloat(j.format.duration) };
}
const kb = (f) => Math.round(statSync(f).size / 1024) + " KB";

function make(item, { full }) {
  const src = join(cfg.sourceDir, item.src);
  if (!existsSync(src)) { console.warn("! tidak ditemukan:", src); return null; }
  const { w, h, dur } = probe(src);
  const start = Math.min(item.start ?? 0, Math.max(0, dur - 4));
  const portrait = h > w;
  const out = {
    preview: `media/preview/${item.id}.mp4`,
    poster: `media/poster/${item.id}.webp`,
    full: full ? `media/full/${item.id}.mp4` : null,
    ratio: +(w / h).toFixed(3),
  };
  const P = (p) => join(root, p);

  if (force || !existsSync(P(out.preview))) {
    ff(["-ss", String(start), "-t", "4", "-i", src, "-an",
      "-vf", `scale=${portrait ? "-2:480" : "480:-2"}:flags=lanczos,fps=24`,
      "-c:v", "libx264", "-preset", "slow", "-crf", "30", "-profile:v", "main",
      "-pix_fmt", "yuv420p", "-movflags", "+faststart", P(out.preview)]);
  }
  if (force || !existsSync(P(out.poster))) {
    ff(["-ss", String(start + 0.5), "-i", src, "-frames:v", "1",
      "-vf", `scale=${portrait ? "-2:720" : "720:-2"}:flags=lanczos`,
      "-c:v", "libwebp", "-quality", "70", P(out.poster)]);
  }
  if (full && (force || !existsSync(P(out.full)))) {
    ff(["-i", src,
      "-vf", `scale=${portrait ? "720:-2" : "-2:720"}:flags=lanczos`,
      "-c:v", "libx264", "-preset", "medium", "-crf", "28", "-maxrate", "2000k", "-bufsize", "4000k",
      "-profile:v", "high", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "96k", "-ac", "2", "-movflags", "+faststart", P(out.full)]);
  }
  console.log(`✓ ${item.id}  preview ${kb(P(out.preview))}` + (full ? `  full ${kb(P(out.full))}` : ""));
  return out;
}

const floaters = cfg.floaters.map((f) => make(f, { full: false })).filter(Boolean)
  .map(({ preview, poster, ratio }) => ({ preview, poster, ratio }));
const projects = cfg.projects.map((p, i) => {
  process.stdout.write(`[${i + 1}/${cfg.projects.length}] `);
  const o = make(p, { full: true });
  return o && { id: p.id, title: p.title, type: p.type, client: p.client, ...o };
}).filter(Boolean);

writeFileSync(join(root, "assets/js/projects.js"),
  "// Dibuat otomatis oleh scripts/optimize-videos.mjs — ubah scripts/videos.config.json, bukan file ini.\n" +
  "window.FLOATERS = " + JSON.stringify(floaters, null, 2) + ";\n" +
  "window.PROJECTS = " + JSON.stringify(projects, null, 2) + ";\n");
console.log(`\nSelesai: ${projects.length} proyek, ${floaters.length} klip hero.`);
