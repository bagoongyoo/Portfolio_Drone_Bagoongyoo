# bagoongyoo — portfolio drone FPV

Situs statis (HTML/CSS/JS murni, tanpa framework) siap deploy ke Vercel.

## Jalankan lokal
    npm run dev        # http://localhost:3000

## Menambah / mengganti video
1. Edit `scripts/videos.config.json` — tiap proyek: `id`, `title`, `type`, `src` (nama file di D:\Portfolio Drone), `start` (detik awal klip preview).
2. Jalankan `npm run videos` (butuh ffmpeg). Hasilnya ke `media/` dan `assets/js/projects.js` dibuat ulang otomatis.
   Pakai `--force` untuk memproses ulang semua.

## Deploy ke Vercel
    npx vercel         # preview
    npx vercel --prod  # produksi
Tidak perlu build command; output directory = root.

## Yang perlu diganti
- Teks biografi di info.html (opsional)
