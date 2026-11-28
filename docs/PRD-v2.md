# Tintwork — Spesifikasi

> Status: draf untuk disetujui · 2026-11-28
> Pembaca: pemilik produk (desainer) dan implementer (agen Sonnet 5.5).
> Dokumen ini menggantikan `PRD.md` untuk semua keputusan yang bertentangan.

## 0. Ringkasan

ColorMind membantu orang yang sedang mencari warna untuk website **melihat kombinasi warna bekerja di UI nyata**, lalu membawanya pulang sebagai kode atau DESIGN.md.

v1 gagal karena palet berupa 5 hex tanpa arti yang ditempel ke template berdasarkan urutan (judul biru di atas latar merah), template berisi ~420 hex hardcode, dan fitur "AI" hanyalah `if (prompt.includes('neon'))`.

v2 dibangun di atas satu model, **DesignSpec**, dengan warna **berbasis peran**:

```
DESIGN.md ─┐                           ┌─> Preview (Style Guide · Komponen · Layar)
Preset ────┼─> [Review] ─> DesignSpec ─┼─> Audit kontras & aturan
Generator ─┘                           └─> Ekspor (DESIGN.md · Tailwind v4 · CSS vars · shadcn · JSON · Figma)
```

**Bukan tujuan:** backend, akun/login, kolaborasi realtime, paywall. Semua tetap 100% frontend.

## 1. Keluhan pengguna yang wajib diselesaikan

Hasil riset (HN, forum Adobe, ulasan Coolors/Realtime Colors, DEV, issue GitHub). Setiap baris adalah **kriteria selesai** untuk v2.

| # | Keluhan | Jawaban v2 | Fase |
|---|---|---|---|
| K1 | Palet cantik sendirian, berantakan di UI; bingung warna mana untuk latar/teks/tombol | Peran warna + `on-*` otomatis; template hanya membaca peran | 1 |
| K2 | Tidak tahu kombinasi mana yang lolos kontras; elemen non-teks terlewat | Matriks kontras, Mode Audit, tombol "Perbaiki otomatis" | 1 (matriks), 3 (audit & perbaiki) |
| K3 | Mode gelap rusak bila sekadar dibalik | Nilai light & dark per peran, dicek terpisah, tampil berdampingan | 1 (nilai), 2 (berdampingan) |
| K4 | Shade tidak rata (HSL), warna dasar dipaksa jadi 500 | Skala OKLCH, jangkar bisa dipilih, `on-color` per level | 1 |
| K5 | Tidak ada netral & warna status; netral ternoda; "sukses" ikut hue brand | Netral turunan brand dengan slider kadar warna; status ber-hue tetap | 1 |
| K6 | Template generik, kaku, hanya landing page | Preview 3 lapis + layar app & mobile; impor DESIGN.md; banding A/B | 1 (preview), 2 (impor, A/B) |
| K7 | Ekspor terbatas | Tailwind v4, CSS vars, shadcn, DESIGN.md, JSON, Figma tokens | 1 (Tailwind/CSS/JSON), 2 (sisanya) |
| K8 | Paywall, batas 5 warna | Gratis, tanpa login, jumlah warna kustom bebas | 1 |
| K9 | Bingung cara pakai; paste hex/rgb sering gagal | Layar awal 3 pintu, empty state yang mengajari, parser warna fleksibel | 1 |
| K10 | Terlalu banyak pilihan, warna hampir kembar, komposisi tidak seimbang, buta warna | 3 varian berdampingan, peringatan warna mirip, tampilan proporsi 60-30-10, preset grafik aman buta warna | 1 (varian, mirip, proporsi), 3 (grafik) |

## 2. Prinsip

1. **Satu sumber kebenaran.** Semua UI membaca DesignSpec. Tidak ada state warna/font/spacing di tempat lain.
2. **Peran, bukan urutan.** Kode preview tidak pernah mengakses warna berdasarkan indeks.
3. **Tidak ada hex di template.** Template hanya memakai CSS variable dari DesignSpec. Dijaga skrip pengecekan (§11).
4. **Kontras dijamin, bukan dilaporkan.** Generator menghasilkan pasangan peran yang lolos; pelanggaran yang dibuat user ditandai di tempat.
5. **Jujur.** Tidak ada fitur berlabel AI tanpa model. Tidak ada label nilai yang tidak berasal dari spec.

## 3. Model DesignSpec

Lokasi: `src/spec/types.ts`. Semua warna disimpan sebagai string OKLCH (`oklch(0.62 0.19 259)`); konversi ke hex hanya di ekspor/tampilan.

```ts
type ColorValue = string; // oklch(...) kanonik

type ColorRole =
  | 'canvas' | 'surface' | 'surface-alt' | 'border'
  | 'text' | 'text-muted' | 'text-subtle'
  | 'primary' | 'on-primary' | 'primary-hover'
  | 'accent' | 'on-accent'
  | 'success' | 'on-success' | 'warning' | 'on-warning'
  | 'error' | 'on-error' | 'info' | 'on-info'
  | 'focus-ring';

interface RoleColor {
  light: ColorValue;
  dark: ColorValue;
  name?: string;        // nama asli, mis. "Ink Black"
  source: 'generated' | 'user' | 'imported';
  locked: boolean;
}

interface Scale {           // 50..950
  id: string;               // 'brand' | 'accent' | 'neutral' | 'success' | ...
  name: string;
  anchor: { stop: Stop; value: ColorValue }; // warna input user tetap persis di stop ini
  stops: Record<Stop, ColorValue>;
}
type Stop = 50|100|200|300|400|500|600|700|800|900|950;

interface DesignSpec {
  version: 2;
  meta: { name: string; description?: string; source?: 'generator'|'preset'|'designmd' };
  color: {
    scales: Scale[];
    roles: Record<ColorRole, RoleColor>;
    custom: { id: string; name: string; value: ColorValue; role?: string }[]; // tanpa batas jumlah
    neutralTint: number;    // 0..1, kadar warna brand di netral
    chart: ColorValue[];    // palet kategori untuk grafik
  };
  type: {
    heading: FontRef; body: FontRef; mono: FontRef;
    baseSize: number; ratio: number;
    levels: Record<'xs'|'sm'|'base'|'lg'|'xl'|'2xl'|'3xl'|'4xl', { size: number; lineHeight: number; tracking: number; weight: number }>;
  };
  space: { base: number };                         // Tailwind v4: satu --spacing
  radius: { card: number; button: number; input: number; badge: number; image: number };
  shadow: { sm: string; md: string; lg: string };  // boleh 'none' bila sistem tanpa shadow
  components?: ComponentSpec[];                    // Fase 3
  rules?: RuleSpec[];                              // Fase 3
  passthrough?: string[];                          // bagian DESIGN.md yang tidak dikenali (Fase 2)
}
```

Store: satu Zustand store `useSpecStore` dengan `persist` (key `colormind-spec-v2`) dan riwayat undo/redo untuk **seluruh** spec (maks 50 langkah; ketikan beruntun digabung per 500 ms). Store lama (`palette`, `typography`, `spacing`) dihapus; data v1 di localStorage dimigrasi sekali ke spec (warna v1 → scale brand dari warna pertama, sisanya ke `custom`).

## 4. Peran warna dan syarat kontras

Kontras diukur dengan WCAG 2.x (rasio) di light **dan** dark.

| Pasangan | Minimum |
|---|---|
| `text` di `canvas`, `surface`, `surface-alt` | 7:1 |
| `text-muted` di `canvas`, `surface` | 4.5:1 |
| `text-subtle` di `canvas` | 3:1 (hanya untuk teks ≥ 18px atau placeholder) |
| `on-primary` di `primary` dan `primary-hover` | 4.5:1 |
| `on-accent` / `on-success` / `on-warning` / `on-error` / `on-info` di pasangannya | 4.5:1 |
| `primary` di `canvas` (dipakai sebagai link/ikon) | 3:1 |
| `border` di `canvas` (elemen input) | 3:1 |
| `focus-ring` di `canvas` dan `surface` | 3:1 |
| `success`, `warning`, `error` satu sama lain | beda kecerahan OKLCH L ≥ 0.08 (aman buta warna) |

## 5. Generator (OKLCH)

Library: `culori` (versi tetap, mis. `4.0.1`) untuk konversi, gamut mapping, dan `differenceEuclidean('oklch')`.

**Skala dari satu warna**
- Target L per stop (dapat disetel): `50:0.97 100:0.94 200:0.89 300:0.82 400:0.72 500:0.63 600:0.54 700:0.46 800:0.38 900:0.30 950:0.22`.
- Jangkar: warna input tetap persis di stop yang dipilih user (default: stop dengan target L terdekat, **bukan** selalu 500). Stop lain diinterpolasi dari jangkar ke ujung terang/gelap supaya L monoton.
- Chroma mengikuti kurva lonceng (puncak di sekitar 500–600, mengecil ke 50 dan 950), lalu di-gamut-map ke sRGB.
- Hue boleh bergeser sedikit (≤ 6°) ke arah gelap untuk kuning/oranye agar tidak keruh.
- Setiap stop menyimpan `on-color` (putih atau `neutral-950`) yang lolos 4.5:1.

**Netral:** hue = hue brand, chroma = `0.005 + neutralTint * 0.03`. `neutralTint` default 0.3.

**Status:** hue tetap (OKLCH): success 150, warning 75, error 27, info 245. Chroma dan L disesuaikan agar setara dengan brand dan memenuhi §4.

**Turunan peran (light):** `canvas = neutral.50` (atau putih), `surface = putih`, `surface-alt = neutral.100`, `border = neutral.300` (naik sampai lolos 3:1), `text = neutral.950`, `text-muted = neutral.600`, `primary = brand` di stop yang lolos §4, `primary-hover = stop berikutnya`, `accent = accent.500`, `focus-ring = brand.500`. Dark: dibangun ulang dari skala yang sama (`canvas = neutral.950`, `surface = neutral.900`, `text = neutral.50`, `primary` dinaikkan L-nya sampai lolos), **tidak** sekadar dibalik.

**Penegakan kontras:** bila pasangan gagal, geser L warna latar/foreground yang tidak terkunci secara biner sampai lolos. Peran yang dikunci user tidak disentuh; pelanggarannya ditandai saja.

**Mode generate:** harmoni (analog, komplementer, split, triadik, mono) menentukan hue `accent` relatif terhadap brand. Tombol "Generate" menghasilkan **3 varian** yang ditampilkan berdampingan (kartu mini: canvas + teks + tombol + aksen); user memilih satu. Spasi = generate ulang varian; peran terkunci dipertahankan.

**Warna mirip:** peringatan bila dua peran berbeda (selain pasangan hover) berjarak OKLCH < 0.04.

**Parser input warna** (`src/spec/parseColor.ts`): terima `#rgb`, `#rrggbb`, `#rrggbbaa`, tanpa `#`, `rgb()`, `hsl()`, `oklch()`, `oklab()`, nama CSS, dan angka hasil copy dari devtools Figma (`255, 99, 71`). Input tidak valid tidak pernah ditulis ke store; tampilkan pesan error di bawah field.

## 6. Preview

Dirender di dalam **iframe** (`srcdoc` + React portal atau entri Vite terpisah) yang menerima spec lewat `postMessage`. Alasan: breakpoint template mengikuti lebar frame (mobile benar-benar mobile), dan ekspor PNG bisa menangkap preview. Spec diterjemahkan menjadi CSS variable (`--color-canvas`, `--radius-card`, …) yang dipakai template.

**Tiga lapis (tab di atas preview):**
1. **Style Guide** — kartu peran (nama, nilai light/dark, rasio kontras pasangannya), matriks kontras, skala shade dengan jangkar, spesimen tipografi per level, spacing, radius, shadow. Tampilan **proporsi 60-30-10**: satu bar yang menunjukkan porsi luas canvas/surface vs primary vs accent di layar contoh yang aktif.
2. **Komponen** — button (primary, secondary, ghost, destructive) × (default, hover, focus, active, disabled, loading); input (kosong, terisi, fokus, error, disabled); select, checkbox, switch; card; badge (netral + 4 status); alert (4 status); tabel kecil; navigasi atas; tabs; toast. Semua state ditampilkan statis berdampingan, bukan hanya lewat hover.
3. **Layar** — Landing lengkap (nav, hero, 3 langkah cara kerja, pricing, FAQ, footer), Login, Dashboard (angka utama, satu grafik dengan **satu** warna sorotan di atas seri netral, tabel), dan satu layar Mobile app. Nama brand diambil dari `meta.name`; teks netral, satu bahasa (Inggris).

**Kontrol preview:** viewport (desktop 1280 / tablet 768 / mobile 390), light/dark/berdampingan, simulasi buta warna (tetap ada), Mode Audit (Fase 3), klik untuk inspeksi (Fase 3: klik elemen → panel menunjukkan peran yang dipakai dan bisa diganti).

**Dihapus:** template Poster, template Cards, semua teks/brand "Steep", nama pribadi di template, `ContrastBadge` tunggal yang mengukur pasangan salah.

## 7. Impor DESIGN.md (Fase 2)

- Masukan: paste teks, upload `.md`, atau URL (raw GitHub/Gist; ambil via `fetch`, tampilkan error CORS dengan jelas).
- Parser (`src/spec/designmd/parse.ts`, tanpa LLM): pecah per heading; klasifikasikan bagian dari kata kunci judul (color/colour/palette, typography/type/font, spacing/layout, radius, shadow/elevation, component). Baca tabel markdown, baris `key: value`, dan pola (`#hex`, `rgb()`, `oklch()`, `\d+px`, nama font yang ada di daftar Google Fonts).
- Peran ditebak dari kolom Role/deskripsi (kata kunci: background/canvas/page → canvas; card/surface → surface; text/body/ink → text; muted/secondary text → text-muted; CTA/button/primary → primary; accent/highlight → accent; border/divider → border; success/warning/error/danger/info). Setiap hasil membawa `confidence: 'high' | 'guess' | 'unknown'`.
- **Layar Review Impor** sebelum diterapkan: daftar warna dengan dropdown peran dan tanda keyakinan, font, radius, spacing; peran yang kosong diisi generator dan ditandai "dibuat otomatis". Tombol Batal / Terapkan.
- Bagian yang tidak dikenali disimpan di `passthrough` dan dikembalikan apa adanya saat ekspor DESIGN.md.
- Fixture uji: `DESIGN.md` milik repo ini + minimal 3 contoh berformat lain di `src/spec/designmd/__fixtures__/`.

## 8. Ekspor

| Format | Isi | Fase |
|---|---|---|
| Tailwind v4 | `@theme { --color-<peran>; --color-<skala>-<stop>; --font-*; --spacing: <base>px; --radius-*; --shadow-* }` + blok `.dark { … }` + `@import` Google Fonts | 1 |
| CSS variables | `:root { … }` + `[data-theme="dark"] { … }` | 1 |
| JSON | Format W3C Design Tokens (`$value`, `$type`) | 1 |
| shadcn | Variabel tema shadcn (`--background`, `--foreground`, `--primary`, `--primary-foreground`, `--muted`, `--border`, `--ring`, `--destructive`, …) light + dark | 2 |
| DESIGN.md | Format kanonik (tabel Name / Value / Role per bagian, seperti `DESIGN.md` repo ini) + `passthrough` | 2 |
| Figma Tokens | JSON Tokens Studio | 2 |
| PNG | Tangkapan preview aktif (via `html-to-image` dari iframe) | 2 |

Ekspor ditampilkan di panel dengan blok kode yang bisa disalin dan tombol unduh file.

**Share link:** seluruh spec dikompres `lz-string` ke hash URL (`#s=…`). Saat dibuka: tampilkan banner "Kamu membuka sistem desain bersama — Terapkan / Abaikan", jangan menimpa spec lokal tanpa konfirmasi.

## 9. Shell aplikasi

- **Layar awal** (saat belum ada spec, atau lewat tombol "Baru"): tiga pintu — Impor DESIGN.md · Mulai dari preset · Generate dari satu warna.
- **Desktop (≥ 1024px):** header, panel kontrol kiri 340px, preview kanan. **Tablet/mobile:** preview penuh, panel kontrol menjadi bottom sheet dengan tab; header meringkas aksi sekunder ke menu.
- **Panel kontrol:** tab Warna (brand, accent, netral tint, status, peran, warna kustom), Tipografi, Bentuk (spacing, radius, shadow), Ekspor.
- **Dihapus:** tab "AI" palsu (`utils/ai.ts`), template Poster & Cards, `PaperBgControl` (digantikan peran `canvas`), polling bintang GitHub tiap 1 menit (cache minimal 1 jam).
- **Token app sendiri** didefinisikan di `src/index.css` dengan `@theme` (warna, radius, easing, durasi). Komponen app tidak memakai hex langsung.

### Aturan polish (dari audit UI)

- Transisi menyebut properti, bukan `transition-all`.
- Tekan tombol: `enabled:active:scale-[0.96]`, 150 ms ease-out, seragam.
- Easing: `--ease-out: cubic-bezier(0.2, 0, 0, 1)`. Interaksi yang sering (tab, hover baris, ganti viewport) tanpa animasi atau ≤ 150 ms opacity/warna. Jangan animasikan width/height.
- Semua gerakan dibungkus `motion-safe:`; untuk reduced-motion pakai cross-fade opacity.
- Modal/drawer/bottom sheet: masuk opacity + blur 4px + translateY 12px, 300 ms; keluar 150 ms; `overscroll-behavior: contain`.
- Radius bersarang: radius luar = radius dalam + padding.
- Ikon lucide `strokeWidth={1.75}` seragam.
- Tooltip muncul juga saat `:focus-visible`; tooltip pertama berjeda, berikutnya langsung.
- Ikon copy → check: cross-fade (scale 0.25→1, opacity, blur 4px→0, 300 ms).

### Bahasa (i18n)

- UI app tersedia dalam **Inggris (default)** dan **Indonesia**. Bahasa dipilih otomatis dari `navigator.languages` (`id*` → Indonesia, selain itu Inggris), bisa diganti manual dari menu, dan pilihan disimpan di localStorage.
- Semua teks UI app lewat satu kamus (`src/i18n/en.ts`, `src/i18n/id.ts`) dengan hook `useT()`; tidak ada string UI yang ditulis langsung di komponen. Kunci yang hilang di `id` jatuh ke `en`.
- `<html lang>` mengikuti bahasa aktif.
- Teks di dalam template preview **tidak** diterjemahkan (selalu Inggris), karena itu konten contoh, bukan UI.
- Nama app diambil dari satu konstanta `APP_NAME` (`src/config.ts`) supaya ganti nama cukup di satu tempat (termasuk `index.html`, `manifest.json`, dan meta SEO saat build).

### Aksesibilitas app

- `focus-visible` ring 2px di semua elemen interaktif; tidak ada `outline-none` tanpa pengganti.
- Semua tombol ikon punya `aria-label`.
- Ukuran teks UI minimum 12px; teks sekunder lolos 4.5:1.
- Swatch warna adalah `<button>`, bisa dioperasikan keyboard.

## 10. Fase dan kriteria selesai

### Fase 1 — Fondasi
- DesignSpec + store tunggal + migrasi v1 + undo/redo seluruh spec.
- Generator OKLCH (§5), parser warna, 3 varian, peringatan warna mirip.
- Preview iframe dengan Style Guide, Komponen, dan Layar (Landing, Login, Dashboard, Mobile); light/dark; viewport benar.
- Ekspor Tailwind v4, CSS vars, JSON; share link lz-string.
- Layar awal 3 pintu (pintu Impor menampilkan "segera hadir" sampai Fase 2).
- Layout responsif, token app di `@theme`, aturan polish & aksesibilitas §9.
- i18n Inggris/Indonesia dengan deteksi otomatis dan konstanta `APP_NAME` (§9).
- Selesai bila: K1, K4, K5, K8, K9 terpenuhi; matriks kontras (K2) dan nilai dark (K3) ada; `grep` hex di `src/preview/` = 0; build & lint bersih; tes unit generator/kontras/parser hijau; screenshot desktop 1440 dan mobile 390 tanpa elemen terpotong atau meluber.

### Fase 2 — Impor/Ekspor DESIGN.md
- Parser + Review Impor + passthrough; ekspor DESIGN.md, shadcn, Figma tokens, PNG; tampilan light/dark berdampingan; banding A/B dua spec.
- Selesai bila: `DESIGN.md` repo ini terimpor dengan ≥ 90% warna memiliki peran `high`; impor → ekspor → impor menghasilkan spec yang sama; K3, K6, K7 terpenuhi.

### Fase 3 — Komponen dan aturan
- `components` dan `rules` dari DESIGN.md dirender/ditegakkan; Mode Audit; klik untuk inspeksi; "Perbaiki otomatis"; preset grafik aman buta warna (Okabe-Ito).
- Peran baru `divider` untuk garis dekoratif (pemisah, tepi kartu): tanpa syarat kontras, boleh setipis aslinya. `border` tetap 3:1 dan hanya dipakai untuk batas input/kontrol. Impor DESIGN.md memetakan garis tipis/hairline ke `divider`.
- Selesai bila: K2 dan K10 terpenuhi sepenuhnya.

### Fase 4 — AI (opsional, keputusan terpisah)
- Membaca aturan prosa dan DESIGN.md berformat bebas. Butuh keputusan: API key milik user atau satu fungsi serverless.

## 11. Catatan untuk implementer

- Baca dokumen ini sampai habis sebelum mulai. Kerjakan **satu fase per tugas**.
- **Jangan commit.** Siapkan perubahan, laporkan, tunggu instruksi pemilik.
- Tambah `vitest` untuk `src/spec/**` (generator, kontras, parser warna, parser DESIGN.md).
- Tambah skrip `npm run check:no-hex` yang gagal bila ada literal hex di `src/preview/**` atau `src/components/**` (kecuali file token).
- Sebelum melapor: `npm run build`, `npm run lint`, `npm test`, `npm run check:no-hex`, lalu satu screenshot desktop (1440×900) dan satu mobile (390×844) untuk tiap layar preview.
- Laporan akhir: daftar file berubah, kriteria selesai yang terpenuhi/tidak, dan hal yang belum diverifikasi.

## 12. Keputusan dan pertanyaan terbuka

**Sudah diputuskan (2026-11-28)**
- Nama produk **diganti** menjadi **Tintwork** (bentrok dengan colormind.io). Tagline kerja: "See your colors work." Dipakai lewat konstanta `APP_NAME`. Domain (`colormind.web.id`), URL repo GitHub, dan sitemap **belum** diubah sampai domain baru tersedia.
- Bahasa UI: Inggris default + Indonesia, deteksi otomatis (§9).

**Masih terbuka**
1. Ketersediaan domain dan handle `@tintwork` belum dicek (cadangan nama: Chromaspec).
2. Fase 4 (AI): pemilik masih mencari provider. Fase 4 ditunda sampai ada keputusan.
