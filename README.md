# Gemini Helium — Live Disco Studio

استوديو ديسكو و **French House / Daft Punk** حيّ وتفاعلي بالكامل (Web Audio + 3D Neon Stage + Live Tool Calling)، مبني ليعمل فوراً بدون أي حزم خارجية أو خطوات build معقّدة.

## المميزات الأساسية
- **6 أدوات Live Coding دقيقة** (متوافقة مع وضع Gemini Helium الصامت):
  - `set_tempo_and_feel` — السرعة (BPM)، الـ swing، فلتر DJ مع resonance، قوة الـ sidechain، والطاقة.
  - `set_track_pattern` — مصفوفة إيقاع 16 خطوة (`kick`, `clap`, `hat`, `openhat`, `perc`, `arp`).
  - `set_chords_and_bass` — السلم، الكوردات، أنماط البيس العميق، مع **autoHarmonizeHum** لبناء الهارموني حول دندنتك تلقائياً.
  - `set_melody` — لحن آلي أو دندنة المستخدم مع تأثير **Vocoder Shimmer** (بدون TTS أو كلمات).
  - `set_visual_theme` — انتقال سلس بدون قطع بين 5 ثيمات 3D (`gold_neon`, `cyan_electric`, `pink_disco`, `french_sunset`, `midnight_chrome`).
  - `set_transport` — تشغيل/إيقاف (لا يتوقف أبداً أثناء التعديلات الحية).
- **محرك صوت Web Audio API أصيل**:
  - Kick 4-on-the-floor، Clap، Hi-Hats، Shaker، بيس French House ضاغط مع Sidechain Pump، Pads دافئة، Arpeggiator لامع، وVocoder Shimmer فورمانتي.
- **مسرح 3D تفاعلي (60fps)**:
  - نفق نيون لا نهائي، كرة ديسكو مرايا تعكس الإضاءة، أشعة ليزر، أرضية عاكسة، موجات صدمة مع الـ Kick، ومئات الجزيئات المتفاعلة مع الترددات.
- **التقاط الدندنة بالميكروفون (Hum → Melody → Harmony)**:
  - تحويل الدندنة مباشرة إلى نوتات ثم بناء الكوردات والبيس حولها بضغطة واحدة، أو باستخدام الكيبورد السريع.
- **مفسّر أوامر صامت بالعربية والإنجليزية** داخل الشريط السفلي، مع قبول أوامر JSON مباشرة.

## التشغيل السريع

### 1. مباشرة عبر المتصفح / GitHub Pages
ارفع المستودع إلى GitHub وفعّل **GitHub Pages** على فرع `main` (مجلد الجذر `/`) — يعمل مباشرة بدون أي build!

### 2. محلياً مع جسر الربط الحي (WebSocket + REST Bridge)
```bash
npm start
# أو:
node bridge/server.js
```
افتح `http://localhost:8787` واضغط **Connect** في قسم **ربط مباشر (WebSocket Bridge)**.

## ربط Gemini Live / Antigravity / أي سكربت خارجي

### أ) عبر REST → WebSocket
أرسل أي استدعاء أداة إلى `POST http://localhost:8787/api/tool`:
```bash
curl -X POST http://localhost:8787/api/tool \
  -H "Content-Type: application/json" \
  -d '{
    "calls": [
      { "tool": "set_tempo_and_feel", "args": { "bpm": 124, "feel": "french_house", "sidechain": 0.88 } },
      { "tool": "set_visual_theme", "args": { "theme": "pink_disco", "particleBurst": true } }
    ],
    "message": "حوّلت لـ French house 124 BPM + ثيم وردي ديسكو."
  }'
```

### ب) مباشرة من وحدة التحكم أو إضافة المتصفح
```js
window.GeminiHeliumStudio.set_tempo_and_feel({ bpm: 126, filterCutoff: 6500 });
window.GeminiHeliumStudio.set_visual_theme({ theme: 'cyan_electric', particleBurst: true });
window.GeminiHeliumStudio.command('French house + بيس أوكتاف حول دندنتي A4 C5 D5 E5 + ثيم ذهبي');
```

## ملفات الربط مع Gemini
- `bridge/tools.schema.json` — تعريف الـ JSON schema الكامل للأدوات الـ 6 لتمريره إلى Gemini Function Calling.
- `bridge/system-prompt.md` — الـ system prompt الرسمي لوضع Gemini Helium الصامت بالعربية.
- `bridge/server.js` — سيرفر Node.js خفيف (بدون أي dependencies) لربط الأوامر الحية عبر WebSocket وHTTP.

## أمثلة أوامر سريعة داخل الشريط السفلي
- `French house 124 bpm + بيس أوكتاف + ثيم ذهبي`
- `أضف كلمات غنائية` → يتحول تلقائياً إلى `vocoder_shimmer` آلي فوق الدندنة
- `A4 C5 D5 E5 G5` → يحلل النغمات ويبني الكوردات والبيس حولها فوراً
- `افتح الفلتر + طاقة عالية + ثيم سماوي`
- `غروب فرنسي هادي`

## الترخيص
MIT
