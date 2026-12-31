// Tek dosyalık Windows uygulaması üretir: node.exe + tek dosyada toplanmış Omurga + panel dosyaları.
// Kullanım: npm install && npm run exe
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as esbuild from 'esbuild';
import * as ResEdit from 'resedit';
import { SURUM } from '../src/ortam.mjs';
import { altSistem } from '../src/kur.mjs';

if (process.platform !== 'win32') { console.error('Exe yalnız Windows üzerinde derlenir.'); process.exit(1); }
const KOK = path.resolve(import.meta.dirname, '..'), GECICI = path.join(KOK, 'derleme'), SON = path.join(KOK, 'dagitim'), exe = path.join(SON, 'Omurga.exe');
fs.rmSync(GECICI, { recursive: true, force: true }); fs.mkdirSync(GECICI, { recursive: true }); fs.mkdirSync(SON, { recursive: true });

const r = await esbuild.build({ entryPoints: [path.join(KOK, 'omurga.mjs')], bundle: true, platform: 'node', target: 'node22', format: 'cjs', write: false, define: { 'import.meta.dirname': '""' }, legalComments: 'inline' });
fs.writeFileSync(path.join(GECICI, 'omurga.cjs'), r.outputFiles[0].text.replace(/^#!.*\n/, ''));

const assets = {};
for (const k of ['panel', 'skill', 'lisanslar']) for (const f of fs.readdirSync(path.join(KOK, k), { recursive: true, withFileTypes: true })) if (f.isFile()) { const p = path.join(f.parentPath, f.name); assets[path.relative(KOK, p).replace(/\\/g, '/')] = p; }
for (const f of ['LICENSE', 'UCUNCU-TARAF.md']) assets[f] = path.join(KOK, f);
fs.writeFileSync(path.join(GECICI, 'sea.json'), JSON.stringify({ main: 'omurga.cjs', output: 'omurga.blob', disableExperimentalSEAWarning: true, assets }));
// Göreli yolla çalışır: tam yol exe'nin içine yazılıp derleyenin klasör adını taşır.
execFileSync(process.execPath, ['--experimental-sea-config', 'sea.json'], { cwd: GECICI, stdio: 'ignore' });

// Simge ve ad. Node'un imzası değişen dosyada geçersiz kalacağı için atılır.
const pe = ResEdit.NtExecutable.from(fs.readFileSync(process.execPath), { ignoreCert: true }), kaynak = ResEdit.NtExecutableResource.from(pe);
const grup = ResEdit.Resource.IconGroupEntry.fromEntries(kaynak.entries)[0], simge = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(import.meta.dirname, 'omurga.ico')));
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(kaynak.entries, grup.id, grup.lang, simge.icons.map((x) => x.data));
const v = ResEdit.Resource.VersionInfo.fromEntries(kaynak.entries)[0], dil = v.getAllLanguagesForStringValues()[0], [a, b, c] = SURUM.split('.').map(Number);
v.setFileVersion(a, b, c, 0, dil.lang); v.setProductVersion(a, b, c, 0, dil.lang);
v.setStringValues(dil, { ProductName: 'Omurga', FileDescription: 'Omurga', CompanyName: 'Omurga', InternalName: 'omurga', OriginalFilename: 'Omurga.exe', LegalCopyright: 'MIT. İçindeki Node.js: Node.js contributors, MIT.', FileVersion: SURUM, ProductVersion: SURUM });
v.outputToResourceEntries(kaynak.entries);
// Node, uygulamayı bu addaki kaynakta arar ve yalnız sigortası ":1" ise çalıştırır.
const blob = fs.readFileSync(path.join(GECICI, 'omurga.blob')); kaynak.entries.push({ type: 10, id: 'NODE_SEA_BLOB', lang: 0, codepage: 0, bin: blob.buffer.slice(blob.byteOffset, blob.byteOffset + blob.byteLength) });
kaynak.outputResource(pe); const son = altSistem(Buffer.from(pe.generate()), 2), sigorta = son.indexOf('NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2:0'); if (sigorta < 0) throw new Error('Bu Node sürümünde sigorta bulunamadı');
son.write('1', sigorta + 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2:'.length); fs.writeFileSync(exe, son); fs.rmSync(GECICI, { recursive: true, force: true });
const s = execFileSync(exe, ['surum'], { encoding: 'utf8' }).trim(); if (s !== SURUM) throw new Error(`exe çalıştı ama sürüm "${s}"`);
if (son.includes(KOK) || son.includes(KOK.replace(/\\/g, '/'))) throw new Error('exe içinde bu bilgisayarın klasör yolu kaldı');
console.log(`${exe} hazır, ${Math.round(fs.statSync(exe).size / 1e6)} MB`);
