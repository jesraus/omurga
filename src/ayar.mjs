// Ayarlar: kim hangi işi yapar, limit kaçta kime devredilir.
import fs from 'node:fs';
import path from 'node:path';
import { EV, okuJson, yazJson } from './ortam.mjs';

export const DOSYA = path.join(EV, 'ayar.json');
export const MOTOR_ADLARI = { claude: 'Claude', codex: 'ChatGPT (Codex)', gemini: 'Gemini (Antigravity)', deepseek: 'DeepSeek' };
// yazar: dosya değiştirir. Diğerleri yalnız okur.
export const GOREVLER = {
  'kucuk-kod': { ad: 'Ufak kodlama', ne: 'Tek ya da birkaç dosyalık küçük düzeltme ve ekleme', yazar: true },
  test: { ad: 'Test', ne: 'Test yazma, çalıştırma ve bozulanı onarma', yazar: true },
  belge: { ad: 'Belge ve metin', ne: 'README, açıklama, çeviri, düzenleme', yazar: true },
  arastirma: { ad: 'Araştırma', ne: 'Projede arama, okuma, özet çıkarma', yazar: false },
  inceleme: { ad: 'Kod inceleme', ne: 'Yazılan kodu ikinci bir gözle denetleme', yazar: false },
  guvenlik: { ad: 'Güvenlik incelemesi', ne: 'Projenin kendi kodunda açık arama: enjeksiyon, sızan anahtar, yol geçişi, zayıf yetki', yazar: false },
  gorsel: { ad: 'Görsel üretimi', ne: 'Resim, ikon, kapak', yazar: true },
  'buyuk-kod': { ad: 'Büyük kodlama', ne: 'Mimari, çok dosyalı özellik, zor hata', yazar: true },
};
const VARSAYILAN = {
  surum: 1,
  ana: 'claude',
  dagitim: true,
  gorevler: {
    'kucuk-kod': { motor: 'gemini', model: 'gemini-4-neon-medium' },
    test: { motor: 'gemini', model: 'gemini-4-neon-medium' },
    belge: { motor: 'gemini', model: 'gemini-4-neon-medium' },
    arastirma: { motor: 'gemini', model: 'gemini-4-neon-high' },
    inceleme: { motor: 'codex', model: '' },
    guvenlik: { motor: 'deepseek', model: '' },
    gorsel: { motor: 'codex', model: '' },
    'buyuk-kod': { motor: 'ana', model: '' },
  },
  devir: { acik: true, esik: 99, sira: ['codex', 'deepseek'] },
  beyin: '',
};
const motorMu = (m) => Object.hasOwn(MOTOR_ADLARI, m);
const modelMi = (m) => typeof m === 'string' && /^[\w.:/@[\]-]{0,80}$/.test(m);

// Bozuk ya da eksik alan varsayılana döner, tanınmayan alan atılır.
export function duzelt(g) {
  g = g && typeof g === 'object' ? g : {};
  const a = structuredClone(VARSAYILAN);
  if (motorMu(g.ana)) a.ana = g.ana;
  if (typeof g.dagitim === 'boolean') a.dagitim = g.dagitim;
  for (const k of Object.keys(GOREVLER)) {
    const x = g.gorevler?.[k];
    if (x && (x.motor === 'ana' || motorMu(x.motor))) a.gorevler[k] = { motor: x.motor, model: modelMi(x.model) ? x.model : '' };
  }
  const d = g.devir || {};
  if (typeof d.acik === 'boolean') a.devir.acik = d.acik;
  if (Number.isFinite(d.esik)) a.devir.esik = Math.min(100, Math.max(50, Math.round(d.esik)));
  if (Array.isArray(d.sira)) a.devir.sira = [...new Set(d.sira.filter(motorMu))];
  if (typeof g.beyin === 'string' && (g.beyin === '' || path.isAbsolute(g.beyin))) a.beyin = g.beyin;
  return a;
}
// Dosya var ama okunamıyorsa kullanıcının ne seçtiği bilinmez: o zaman hiçbir şey dışarı gönderilmez.
const bozukMu = () => fs.existsSync(DOSYA) && !okuJson(DOSYA);
export function ayarOku() { const a = duzelt(okuJson(DOSYA)); if (bozukMu()) { a.dagitim = false; a.devir.acik = false; } return a; }
export function ayarYaz(g) { const a = duzelt(g); if (bozukMu()) fs.copyFileSync(DOSYA, DOSYA + '.bozuk'); yazJson(DOSYA, a); return a; }
// Bir iş türünü kimin yapacağı. "ana" o işi ana yapay zekanın kendisi yapar demektir.
export function kimYapar(tur, a = ayarOku()) {
  const g = a.gorevler[tur]; if (!g) return null;
  return { motor: g.motor === 'ana' ? a.ana : g.motor, model: g.motor === 'ana' ? '' : g.model, ana: g.motor === 'ana' || g.motor === a.ana };
}
