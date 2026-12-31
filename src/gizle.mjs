// Başka yapay zekaya giden metinden ve kayıtlardan bilinen anahtar biçimlerini siler. Kasa değildir, son süzgeçtir.
const KALIPLAR = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '[gizlendi]'],
  [/\b(?:sk|pk|rk)[-_](?:ant-|proj-|live[-_]|test[-_])?[A-Za-z0-9_-]{16,}/g, '[gizlendi]'],
  [/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|glpat-[A-Za-z0-9_-]{16,}|npm_[A-Za-z0-9]{20,}|hf_[A-Za-z0-9]{20,}|nvapi-[A-Za-z0-9_-]{16,})/g, '[gizlendi]'],
  [/\bAIza[A-Za-z0-9_-]{30,}/g, '[gizlendi]'],
  [/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, '[gizlendi]'],
  [/\bxox[abeprs]-[A-Za-z0-9-]{10,}/g, '[gizlendi]'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g, '[gizlendi]'],
  [/(\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:)[^\s@/]{3,}(@)/gi, '$1[gizlendi]$2'],
  [/(\bBearer\s+)[A-Za-z0-9._~+/=-]{16,}/gi, '$1[gizlendi]'],
  [/((?:api[_-]?key|secret|token|password|passwd|parola|şifre|sifre)["']?\s*[:=]\s*["']?)(?!\[gizlendi\])[^\s"',;]{6,}/gi, '$1[gizlendi]'],
];
export const gizle = (s) => KALIPLAR.reduce((m, [k, y]) => m.replace(k, y), String(s ?? ''));

// İçeriği okunmayan, yedeklenmeyen ve başka yapay zekaya "açma" denen dosyalar.
export const GIZLI_DOSYA = /(^|[\\/])(\.env(\.[^\\/]*)?|\.netrc|\.npmrc|\.pypirc|id_(rsa|dsa|ecdsa|ed25519)[^\\/]*|credentials(\.json)?|auth\.json|service-account[^\\/]*\.json|[^\\/]*\.(pem|key|p12|pfx|jks|keystore|kdbx))$/i;
export const GIZLILIK_NOTU = 'Şu dosyaları açma, okuma ve içeriğini yazma: .env dosyaları, anahtar ve sertifikalar (.pem, .key), credentials ve auth.json.';
