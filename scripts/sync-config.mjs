#!/usr/bin/env node
/**
 * Tambahkan semua video baru di folder sumber ke scripts/videos.config.json.
 * Entri yang sudah ada (judul/tipe yang sudah kamu ubah) tidak disentuh.
 * File yang tercantum di "exclude" (video yang sengaja dihapus) dilewati.
 *
 *   node scripts/sync-config.mjs
 *
 * Judul awal dibuat dari tanggal di nama file (mis. 20260525_xxx.mp4 -> "25 Mei 2026"),
 * tipe awal "Konser" — cek dan ganti ke Event / Touring / Konser sesuai isi video.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cfgPath = join(root, "scripts/videos.config.json");
const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const used = new Set([...cfg.projects, ...cfg.floaters].map((p) => p.src));
const usedProj = new Set(cfg.projects.map((p) => p.src));
const files = readdirSync(cfg.sourceDir).filter((f) => /\.(mp4|mov|webm|mkv)$/i.test(f)).sort();

let added = 0;
for (const f of files) {
  if (usedProj.has(f) || (cfg.exclude || []).includes(f)) continue;
  const r = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries",
    "stream=width,height", "-show_entries", "format=duration", "-of", "json", join(cfg.sourceDir, f)], { encoding: "utf8" });
  let w = 16, h = 9, dur = 30;
  try { const j = JSON.parse(r.stdout); w = j.streams[0].width; h = j.streams[0].height; dur = +j.format.duration; } catch {}
  const m = f.match(/^(\d{4})(\d{2})(\d{2})/);
  const title = m ? `${+m[3]} ${BULAN[+m[2] - 1]} ${m[1]}` : f.replace(/\.[^.]+$/, "");
  const type = "Konser"; // ganti manual: Event (siang), Touring (ada motor), Konser (keramaian, malam)
  const id = f.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  cfg.projects.push({ id, title, type, client: "—", src: f, start: dur > 12 ? Math.round(dur * 0.2) : 0 });
  added++;
}
// urutkan terbaru dulu
cfg.projects.sort((a, b) => b.src.localeCompare(a.src));
writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + "\n");
console.log(`+${added} video ditambahkan. Total proyek: ${cfg.projects.length}`);
