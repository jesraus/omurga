---
name: omurga
description: Yapay zekaların ortak beyni ve sinir sistemi. Bir projede kod yazarken, test, belge, araştırma, inceleme veya görsel işi çıkınca işi ayarlanan yapay zekaya (Gemini, ChatGPT/Codex, DeepSeek) sormadan dağıtmak, nerede kalındığını hatırlamak, kalıcı kararı kaydetmek ve limit dolunca devretmek için kullan. "nerede kalmıştık", "devam et", "bunu hatırla", "Gemini'ye yaptır", "Codex'e devret", "limitim ne kadar", "omurga" denince de kullan.
---
# Omurga

Komut: `{{KOMUT}}`. Aşağıda kısaca `omurga` diye geçer.

## İş dağıtma

Ayar kullanıcıya ait. Hangi işi kimin yapacağını `omurga ayar` gösterir. Sormadan uygula. İş bitince kimin yaptığını tek cümleyle söyle.

```bash
omurga gorev kucuk-kod --kok "/proje" --dosya src/a.js,src/b.js --komut "npm test" <<'IS'
Ne değişecek, neden, bitti sayılması için ne olmalı. Karşıdaki bu sohbeti görmüyor.
IS
```

Türler: `kucuk-kod`, `test`, `belge`, `arastirma`, `inceleme`, `gorsel` (`--cikti klasör`), `buyuk-kod`.

- Arka planda çalıştır. O sırada başka dosyada sürdür, aynı dosyaya dokunma.
- Dönen farkı oku ve denetle. Sonucun sorumluluğu sende. Yanlışsa `omurga geri-al <iş>` ya da kendin düzelt.
- "KENDİN YAP" dönerse kendin yap. Tarifini yazmak işi yapmaktan uzun sürecekse hiç gönderme.
- Şifre, anahtar ve müşteri verisi gönderme. İş metni o yapay zekanın şirketine gider.

## Hafıza

- Oturum başında proje özeti kendiliğinden gelir. Gelmediyse `omurga oku`.
- Kalıcı karar: `omurga hatirla --karar "…"`. Her projede geçerli tercih: `omurga hatirla --genel "…"`. Not: `omurga hatirla "…"`.
- Eski bir bilgi gerekince `omurga ara "sözcük"`.
- Nerede kalındığı iş yapılan her cevaptan sonra kendiliğinden yazılır, ayrıca yazma.

## Limit ve devir

- `omurga limit` üç yapay zekanın doluluğunu gösterir.
- Claude'un limiti ayardaki sınıra gelince iş sıradaki yapay zekaya kendiliğinden geçer. Kullanıcı kendisi isterse: `omurga devret "ne yapılacak"`.
- Ayar ekranı: `omurga panel`.
