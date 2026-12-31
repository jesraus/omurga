# Omurga

**Yapay zekaların ortak beyni ve sinir sistemi.** Claude Code'a bir kez kurulur, sonra kendiliğinden çalışır.

- **Hatırlar.** Claude, ChatGPT (Codex) ve Gemini (Antigravity) aynı hafızayı okur. Nerede kaldığın her işten sonra yazılır.
- **Dağıtır.** Claude ufak kodlamayı, testi ve belgeyi arka planda Gemini Neon'a, incelemeyi ve görseli Codex'e verir. Sonucu kendisi denetler.
- **Devreder.** Claude'un limiti %99 olunca iş, sohbetle birlikte Codex'e geçer. DeepSeek tanımlıysa sıranın sonunda bekler. Limit açılınca Claude yapılanı okuyup sürdürür.
- **Denetler.** "Güvenlik incelemesi" görevi senin kendi projende açık arar (salt okunur, dosya değiştirmez). Varsayılanı DeepSeek, panelden değişir.
- **Konuşursun.** Panelin Sohbet sekmesinden doğrudan Claude, DeepSeek, Codex ya da Gemini ile konuşursun; her birinin kendi hafızası var, dosyaya dokunmaz.

![Görev dağılımı ekranı](belge/ekran.png)

## Kurulum

[Claude Code](https://claude.com/claude-code) gerekir. [Codex](https://developers.openai.com/codex/cli) ve [Antigravity](https://antigravity.google) CLI isteğe bağlıdır, hangisi varsa o kullanılır.

**Komutla** (Node.js 22 ve üstü):

```
npm install -g github:jesraus/omurga
omurga kur
```

**Uygulamayla** (Windows): [Sürümler](https://github.com/jesraus/omurga/releases) sayfasından `Omurga.exe` indir, aç, **Anladım, bağla** de. Exe imzalı olmadığı için Windows uyarı gösterebilir.

Sonra yeni bir Claude Code sohbeti aç. Başka bir şey yapman gerekmez.

DeepSeek için `DEEPSEEK_API_KEY` ortam değişkenini tanımla. Resmi DeepSeek yerine kendi uç noktanı (ör. bir vekil sağlayıcı) kullanacaksan adresi `OMURGA_DEEPSEEK_URL`, modeli `OMURGA_DEEPSEEK_MODEL`, panelde görünecek model listesini `OMURGA_DEEPSEEK_MODELLER` ile verirsin. Uç noktanın Anthropic API biçimiyle uyumlu olması gerekir. Kullanımı ücretlidir.

## Ayarlar

`omurga panel` ya da exe ile açılır. Hangi işi kimin yapacağını, modeli, ana yapay zekayı, yüzde kaçta ve kime devredileceğini buradan seçersin. Yapılan işleri görüp geri alabilirsin.

## Bilmen gerekenler

- **Verin nereye gider?** Dağıtılan işin metni ve ilgili dosyalar, seçtiğin yapay zekanın şirketine sorulmadan gider. Devirde sohbetin son bölümü de gider. İkisi de panelden kapanır. Omurga'nın kendi sunucusu yoktur, hafıza `~/.omurga` içinde kalır.
- **Şifreler:** Bilinen anahtar biçimleri metinden silinir ve `.env` gibi dosyalara dokunulmaması istenir. Bu kesin koruma değildir.
- **İzinler:** Codex ve Antigravity kendi güvenlik kutusunda çalışır. Hiçbir araç izin denetimi kapatılarak açılmaz. Devralana commit, push, yayın ve mesaj göndermemesi söylenir.
- **Geri alma:** Yalnız o işe verilen dosyaları geri alır, geri alınan hali de saklar.
- **Kendi hesabın:** Her araç senin girişini ve senin limitini kullanır.
- **Devir ne zaman çalışır?** Şimdilik yalnız ana yapay zeka Claude Code iken.
- **Denenen ortam:** Windows 11. macOS ve Linux denenmedi. DeepSeek gerçek anahtarla denenmedi.

## Komutlar

```
omurga limit                    limitlerin doluluğu
omurga isler                    yapılan işler
omurga geri-al <no>             bir işi geri al
omurga devret "<iş>"            elle devret
omurga hatirla --karar "<söz>"  hafızaya yaz
omurga kaldir                   bağlantıları sök, hafıza kalır
```

## Geliştirme

```
npm test                    testler, gerçek yapay zeka çağırmaz
npm install && npm run exe  Windows uygulamasını derler
```

## English

Omurga ("spine") gives Claude Code, Codex and Antigravity (Gemini) one shared memory. Claude delegates small tasks to the others in the background, and when Claude's usage limit reaches 99% the work is handed to Codex automatically. Task text and related files are sent to the providers you enable. Install with `npm install -g github:jesraus/omurga && omurga kur`. The interface is in Turkish. Tested on Windows 11 only.

## Lisans

[MIT](LICENSE). Çıkış noktası [Clue](https://github.com/justbiar/clue) (MIT). Diğer bildirimler: [UCUNCU-TARAF.md](UCUNCU-TARAF.md). Omurga; Anthropic, OpenAI, Google ve DeepSeek ile bağlantılı değildir.
