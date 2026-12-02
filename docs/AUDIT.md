# ممیزی فنی muis — مرحلهٔ صفر

تاریخ بررسی: 2026-11-29  
مخزن: `ambking2/muse-harmony-36`  
شاخهٔ ممیزی: `audit/phase-0-2026-11-29`  
مبنای بررسی: شاخهٔ `main` در commit `1ca20a31b835813c688b09fcfa8ddc6fafde2871`

> این سند گزارش ممیزی است، نه مجوز اجرای اصلاحات. در مرحلهٔ صفر هیچ کد اجرایی، داده یا تنظیم استقرار تغییر نکرده است. شماره‌خط‌ها به نسخهٔ مبنای بالا اشاره دارند. «قطعی» یعنی رفتار مستقیماً از کد خوانده شده؛ «نیازمند تکمیل» یعنی برای نتیجهٔ نهایی باید محیط اجرا، فایل‌های دیگر یا پیکربندی خارج مخزن هم بررسی شود.

## خلاصهٔ مدیریتی

بالاترین ریسک‌های تأییدشده:

1. **P0 — ارتقای دسترسی ادمین با نام کاربری قابل ثبت‌نام:** احراز ادمین به `username === "amb"` متکی است؛ نقش ذخیره‌شده یا secret وجود ندارد.
2. **P1 — از دست رفتن داده در ذخیره‌سازی:** کل دادهٔ حساب‌ها در یک سند JSON ذخیره می‌شود؛ هر عملیات آن را کامل می‌خواند و در عملیات تغییردهنده کامل بازنویسی می‌کند. نوشتن هم‌زمان می‌تواند تغییرات دیگری را حذف کند.
3. **P1 — failover به حافظه پس از خطای backend:** با نخستین خطای backend، store به حافظه تغییر مسیر می‌دهد؛ نوشتن‌های بعدی ممکن است موفق به نظر برسند اما پس از restart از بین بروند.
4. **P1 — قفل‌کردن حساب از راه دور:** محدودیت تلاش ورود/بازیابی بر اساس نام کاربری است، نه IP+نام کاربری، و فقط در حافظهٔ isolate نگه‌داری می‌شود.
5. **P1 — پروکسی عمومی بدون کنترل مصرف:** مسیر GD پارامترهای درخواست را بدون allowlist به سرویس بیرونی منتقل می‌کند؛ rate limit، سقف اندازه و timeout مشخصی در این handler دیده نمی‌شود.
6. **P2 — بازیابی رمز باطل‌کردن همهٔ کدها:** استفاده از یک کد، کل فهرست کدهای بازیابی را خالی می‌کند.
7. **P1/P2 — همگام‌سازی کتابخانه بدون نسخه و ادغام:** دو دستگاه می‌توانند آخرین تغییر یکدیگر را بازنویسی کنند؛ خروج از صفحه می‌تواند تغییر در صف ۸۰۰ میلی‌ثانیه را حذف کند و خطاها به کاربر نشان داده نمی‌شوند.

نتیجهٔ معماری: README یک سیستم طراحی iOS را به‌عنوان قرارداد اصلی معرفی می‌کند، اما Liquid Glass و shadcn/Radix نیز در کد حضور دارند. این‌ها الزاماً سه پالت کاملاً مستقل نیستند؛ توکن‌های semantic مانند `--primary` در CSS به توکن‌های `--ios-*` نگاشت شده‌اند. مسئلهٔ واقعی، تعدد primitiveها و مرزهای مسئولیت است، نه صرفاً نام کلاس‌ها.

## ۱. امنیت و درستی

### ۱.۱. دسترسی ادمین با نام کاربری ثابت

**شدت: بحرانی (P0) — قطعی**

- `src/routes/api/admin.ts:20-25`: تابع `admin()` هر کاربری را که `currentUser()` آن `"amb"` برگرداند، مدیر می‌داند.
- `src/lib/server/auth.ts:35-46,108-130`: نام کاربری `amb` با قواعد عمومی نام کاربری معتبر است و `register()` مسیر ثبت‌نام عمومی است؛ نقش یا شرط ممنوعیت نام ادمین در آن دیده نمی‌شود.
- `src/routes/api/admin.ts:112-123`: محافظت از حساب مدیر نیز صرفاً بر همان رشتهٔ `amb` تکیه دارد.

**سناریوی سوءاستفاده:** در دیتابیس تازه، پس از failover به حافظه یا هر محیطی که حساب `amb` وجود ندارد، مهاجم می‌تواند آن نام را ثبت کند و پس از دریافت session به API مدیریت دسترسی بگیرد. در صورت وجود حساب قبلی، ثبت‌نام duplicate شکست می‌خورد؛ بنابراین خطر دقیقاً به نبودن/حذف‌شدن حساب محافظت‌شده وابسته است، نه اینکه هر ثبت‌نامی فوراً ادمین شود.

**پیشنهاد:** مدل نقش صریح و غیرقابل‌تغییر از مسیر ثبت‌نام عمومی، یا bootstrap ادمین با secret محیطی یک‌بارمصرف. نقش باید سمت سرور و در رکورد کاربر اعتبارسنجی شود. مهاجرت حساب موجود `amb` به نقش مدیر باید با اسکریپت و مرحلهٔ بازگشت انجام شود.

### ۱.۲. دیتابیس تک‌سندی و رقابت نوشتن

**شدت: بحرانی (P1) — قطعی**

- `src/lib/server/document.ts:19-28`: تمام users، sessions، playlists، libraries و featured در یک `Snapshot` هستند.
- `src/lib/server/document.ts:41-60`: خود فایل توضیح می‌دهد هر عملیات سند را مجدداً می‌خواند و دو نوشتن هم‌زمان همچنان می‌توانند race کنند.
- `src/lib/server/document.ts:62-80`: هر بار کل Snapshot بارگذاری و پس از پاک‌سازی sessionها کامل ذخیره می‌شود.
- `src/lib/server/document.ts:83-178`: حتی خواندن کاربر، session و کتابخانه از مسیر `load()` عبور می‌کند؛ عملیات تغییردهنده نیز سند کامل را بازنویسی می‌کنند.
- `src/lib/server/d1.ts:32-47,85-96`: D1 فقط یک ردیف با کلید ثابت `muis` و ستون `body` دارد و UPSERT کل JSON را جایگزین می‌کند.
- `migrations/0001_document.sql`: migration فعلی فقط جدول سند را ایجاد می‌کند؛ schema رابطه‌ای وجود ندارد.

**پیامد:** هزینهٔ خواندن/نوشتن با رشد داده بالا می‌رود، همهٔ عملیات به یک نقطهٔ contention وابسته‌اند و دو درخواست هم‌زمان می‌توانند تغییر یکدیگر را حذف کنند. محدودیت اندازهٔ ردیف نیز ریسک رشد است؛ سقف دقیق و رفتار خطا باید در مستندات/محیط فعلی D1 جداگانه تأیید شود و در این گزارش عددی برای آن فرض نشده است.

**پیشنهاد معماری:** حفظ interface فعلی `Store` و جایگزینی backend با جدول‌های مستقل:
- `users`: username کلید یکتا، password hash/salt، role، disabled، created_at، recovery hashes یا جدول جدا.
- `sessions`: session hash کلید یکتا، user_id، created_at، expires_at؛ index روی user_id.
- `playlists`: id، owner_id، name، public، timestamps و payload/track references با schema روشن.
- `libraries`: user_id، document/version، updated_at؛ در فاز نخست می‌توان payload هر کاربر را JSON نگه داشت تا مهاجرت رفتاری کوچک بماند.
- `featured_playlists`: id، ترتیب، enabled و فیلدهای محتوایی.
- `schema_migrations`: نسخهٔ migration.

**مهاجرت پیشنهادی بدون حذف داده:** backup کامل و checksum از سند فعلی؛ migration ایجاد جدول‌ها؛ اسکریپت idempotent انتقال Snapshot با شمارش رکوردها؛ اجرای dry-run و مقایسهٔ تعداد/کلیدها؛ انتقال نهایی در پنجرهٔ نگهداری یا dual-write کنترل‌شده؛ read-after-write verification؛ سپس تغییر backend؛ نگه‌داشتن سند قدیمی فقط‌خواندنی تا پایان دورهٔ rollback. حذف جدول/سند قدیمی در همین تغییر مجاز نیست.

### ۱.۳. failover به حافظه و خطر موفقیت کاذب

**شدت: بحرانی (P1) — قطعی در کد، اثر عملیاتی وابسته به وقوع خطا**

- `src/lib/server/db.ts`: تابع `failover()` پس از خطای primary مقدار `usingSpare` را فعال می‌کند و همهٔ عملیات بعدی را به spare می‌فرستد.
- توضیح همان فایل می‌گوید backend جایگزین حافظه است و `storageMode()` باید وضعیت degraded را گزارش کند.

**پیامد:** اگر D1 موقتاً unavailable شود، حساب/کتابخانهٔ تازه در حافظه نوشته می‌شود؛ پس از restart آن داده از دست می‌رود. مهم‌تر اینکه عملیات write می‌تواند در backend جایگزین موفق شود و از دید کاربر صرفاً خطای SQL دیده نشود.

**پیشنهاد:** در production، fail-closed برای عملیات نوشتن حساب و کتابخانه؛ یا صف durable با retry و اعلام واضح حالت فقط‌خواندنی/اختلال. هرگز write موفق در حافظه را معادل ذخیرهٔ پایدار نشان ندهید. بازگشت خودکار به primary فقط پس از health check و reconciliation مجاز باشد.

### ۱.۴. بازیابی رمز و rate limit

**شدت: P1 برای قفل حساب؛ P2 برای چرخهٔ کد بازیابی — قطعی**

- `src/lib/server/auth.ts:55-88`: شمارندهٔ تلاش ناموفق در `Map` محلی، با کلید username و آستانهٔ ۸ در ۵ دقیقه است.
- `src/lib/server/auth.ts:133-148`: ورود ناموفق شمارندهٔ username را زیاد می‌کند.
- `src/lib/server/auth.ts:165-182`: بازیابی نیز همان قفل و همان شمارنده را استفاده می‌کند.
- `src/lib/server/auth.ts:185-194`: پس از پذیرش یک کد، `recoveryHashes: []` ذخیره می‌شود.
- `src/lib/server/auth.ts:56-62` صراحتاً محدودیت حافظه‌ای و reset شدن آن بین isolateها را توضیح می‌دهد.

**پیامد:** مهاجم می‌تواند با هشت درخواست ناموفق، حساب هدف را برای پنجرهٔ زمانی قفل کند؛ IP در کلید دخیل نیست. این کنترل در چند isolate نیز یکپارچه نیست. مصرف یک کد بازیابی، تمام کدهای باقی‌مانده را هم باطل می‌کند و مسیر صدور مجدد کد در این تابع وجود ندارد.

**پیشنهاد:** rate limit پایدار و اتمیک با کلید ترکیبی IP معتبر از Cloudflare + username canonical؛ محدودیت جداگانه برای IP و username، پاسخ یکنواخت برای جلوگیری از enumeration، ثبت رخداد و TTL. در recovery فقط hash همان کد حذف شود؛ پس از مصرف آخرین کد، صدور کد جدید در نشست احرازشده یا فرایند بازیابی امن ارائه شود.

### ۱.۵. کوکی نشست و CSRF

**شدت: P2 — قطعی دربارهٔ ویژگی کوکی، نیازمند تست محیطی برای exploitability**

- `src/routes/api/auth.ts:21-31`: کوکی `HttpOnly` و `SameSite=Lax` است؛ صفت `Secure` در Set-Cookie و Clear-Cookie وجود ندارد.
- `src/routes/api/auth.ts:55-95`: عملیات تغییردهندهٔ احراز هویت با POST انجام می‌شوند؛ بررسی صریح Origin/Referer یا CSRF token در این handler دیده نمی‌شود.

**پیشنهاد:** `Secure` در production، اعتبارسنجی Origin برای درخواست‌های تغییردهنده و در صورت نیاز CSRF token. `SameSite=Lax` لایهٔ دفاعی مفیدی است اما جایگزین سیاست صریح CSRF نیست. باید روی دامنهٔ واقعی و subdomainها تست شود.

### ۱.۶. پروکسی GD Studio

**شدت: P1 — قطعی**

- `src/routes/api/gd.$.ts:3-8`: upstream ثابت است، اما کل query string ورودی بدون allowlist به آن منتقل می‌شود.
- `src/routes/api/gd.$.ts:19-22`: fetch بدون timeout یا سقف اندازهٔ پاسخ دیده می‌شود.
- `src/routes/api/gd.$.ts:27-45`: پاسخ‌ها با CORS باز `*` برگردانده می‌شوند؛ خطاهای upstream به HTTP 200 تبدیل می‌شوند.
- `src/routes/api/gd.$.ts:55-60`: هر دو GET و POST به یک proxy handler می‌رسند؛ body درخواست POST استفاده نمی‌شود.

**دقت امنیتی:** چون hostname مقصد در کد ثابت است، در این handler شاهد مستقیم SSRF به مقصد دلخواه کاربر نیستم. ریسک تأییدشده، proxy عمومی با پارامترهای کنترل‌نشده، مصرف سهمیه/منابع، پاسخ بزرگ/کند، و وابستگی availability به سرویس ثالث است.

**پیشنهاد:** allowlist برای `types`، `source`، `name`، `id`، `br`، `count`، `pages` و `size` با نوع و سقف مستقل؛ GET-only در صورت عدم نیاز به POST؛ timeout، محدودیت پاسخ، cache مناسب و rate limit per-IP؛ CORS فقط برای originهای محصول؛ خطای upstream با status معنادار. لاگ‌ها نباید URL یا دادهٔ غیرضروری کاربر را ثبت کنند.

### ۱.۷. سرویس Shazam و SSRF

**شدت: بررسی تکمیلی لازم**

- `services/shazam/main.py:14-20,34-46`: سرویس کلید `SHAZAM_API_KEY` را در endpoint تشخیص صدا اجباری می‌کند و CORS را به `ALLOWED_ORIGINS` محدود می‌کند.
- `services/shazam/main.py:119-134`: endpoint فایل صوتی سقف ۱۲ MiB و بررسی Content-Type دارد.
- `services/shazam/main.py:80-110`: تبدیل با ffmpeg دارای timeout پانزده ثانیه است.
- `wrangler.jsonc`: فقط `SHAZAM_SERVICE_URL` به‌عنوان var دیده می‌شود؛ secret در این فایل تعریف نشده است (که برای secret رفتار درست‌تری است).

**محدودیت نتیجه:** فایل caller سمت Worker که URL را مصرف و header احراز هویت را ارسال می‌کند در شواهد خوانده‌شده به‌طور کامل راستی‌آزمایی نشده است. بنابراین نمی‌توانم بگویم کل مسیر Shazam حتماً احراز هویت end-to-end دارد یا ندارد. اگر `SHAZAM_SERVICE_URL` صرفاً پیکربندی ثابت deployment باشد SSRF مستقیم اثبات نشده؛ اگر از ورودی کاربر قابل override باشد، SSRF جدی است. باید caller و secret binding بررسی شود.

### ۱.۸. آرشیو و فایل‌های پیکربندی

**شدت: P2 برای جداسازی tooling؛ افشای secret تأیید نشد**

- `wrangler.jsonc`: شامل D1 database ID و URL سرویس Railway است. این مقادیر شناسه/آدرس سرویس‌اند، نه credential محرمانه به‌خودی‌خود.
- `.mcp.json`: کلید 21st از `TWENTYFIRST_API_KEY` در محیط خوانده می‌شود و مقدار secret در فایل نیست؛ دو MCP server با `npx` اجرا می‌شوند و نسخهٔ `@magicuidesign/mcp@latest` شناور است.
- `data/muis-data.json`: نسخهٔ فعلی فقط آرشیو خالی است؛ users و playlists هر دو خالی‌اند و note فایل می‌گوید password hash، recovery code و session token عمداً حذف شده‌اند.
- `README.md` بخش «آرشیو متنی» خطر commit شدن credentialها را درست توضیح می‌دهد.

**تاریخچهٔ Git:** ۱۰۰ commit اخیر از ۶ تا ۲۹ نوامبر ۲۰۲۶ بررسی شد؛ تاریخچهٔ مسیرهای `.mcp.json` و `data/muis-data.json` نیز در دسترس بررسی شد. این بررسی، کل تاریخچهٔ مخزن از ابتدا را پوشش نمی‌دهد؛ بنابراین نتیجه «secret در کل تاریخچه وجود ندارد» قابل اعلام نیست. در فایل‌های فعلی بررسی‌شده secret واقعی پیدا نشد. برای نتیجهٔ قطعی باید secret scanning روی همهٔ refها و کل تاریخچه اجرا شود و هر credential مشکوک rotate شود، نه صرفاً از فایل حذف شود.

**پیشنهاد:** انتقال MCP config به محیط توسعه/فایل شخصی خارج از محصول یا pin کردن نسخه‌ها؛ نگه‌داشتن database ID و URL عمومی قابل قبول است؛ secretها فقط در Worker secrets/secret manager باشند. فایل data فقط archive عمومی بدون credential باقی بماند.

## ۲. همگام‌سازی کتابخانه

### ۲.۱. overwrite و از دست رفتن تغییرات

**شدت: P1 — قطعی**

- `src/lib/library-sync.ts:14-19`: قرارداد فعلی صراحتاً «حساب برنده است» و replace به‌جای merge را تعریف می‌کند.
- `src/lib/library-sync.ts:81-105`: `send(username, document)` و `receive(username)` پارامتر username را مصرف نمی‌کنند؛ درخواست به session cookie تکیه دارد و خطاها به false/null تبدیل می‌شوند.
- `src/lib/library-sync.ts:123-147`: pull در ورود انجام می‌شود و ذخیره پس از ۸۰۰ms زمان‌بندی می‌شود.
- `src/lib/library-sync.ts:152-156`: cleanup تایمر را clear می‌کند، بدون flush کردن سند pending.
- `src/routes/api/library.ts:127-130`: هر PUT/POST سند normalize شده را بدون version/ETag به‌طور کامل ذخیره می‌کند.

**پیامد:** دو دستگاه با snapshot قدیمی می‌توانند دادهٔ جدید دستگاه دیگر را حذف کنند. بسته‌شدن tab در بازهٔ ۸۰۰ms، navigation یا unmount می‌تواند آخرین تغییر را ارسال‌نشده باقی بگذارد. خطای شبکه یا 401 به وضعیت قابل مشاهده در UI تبدیل نمی‌شود.

### ۲.۲. حذف خاموش داده در سقف‌ها

**شدت: P1 — قطعی**

- `src/routes/api/library.ts:21-24`: سقف‌های track، ID، playlist و name تعریف شده‌اند.
- `src/routes/api/library.ts:60-107`: آرایه‌ها با `slice()` و cache با break محدود می‌شوند؛ ورودی فراتر از سقف بدون خطا حذف می‌شود.
- `src/routes/api/library.ts:127-130`: پاسخ موفق پس از normalize و ذخیره برمی‌گردد؛ client از truncation آگاه نمی‌شود.

**پیشنهاد طراحی:** هر سند `version` و `updatedAt` داشته باشد؛ write با `expectedVersion` یا ETag انجام شود و conflict به 409 برگردد. ادغام باید بر اساس entity ID و timestamp باشد؛ حذف playlist/track با tombstone تا حذف روی دستگاه دیگر به‌عنوان دادهٔ قدیمی دوباره زنده نشود. هنگام خروج از صفحه از `pagehide` همراه `sendBeacon` یا fetch با `keepalive` استفاده شود، ولی آن را تضمین صددرصدی ندانید. وضعیت «در حال همگام‌سازی / همگام‌شده / خطا / تعارض» در UI نمایش داده شود. عبور از سقف باید 413/422 با پیام روشن بدهد، نه حذف خاموش.

## ۳. UI، طراحی و عملکرد

### ۳.۱. سیستم‌های طراحی

**شدت: P2 — حضور چند primitive قطعی؛ میزان استفادهٔ همهٔ فایل‌ها نیازمند تکمیل**

- `README.md` بخش طراحی: سیستم اصلی را `src/components/ios` و توکن‌های `src/styles.css` معرفی می‌کند.
- `src/styles.css:106-124,151-174,203-239,292-311`: توکن‌های رنگ iOS تعریف شده‌اند و semantic tokenهای shadcn مانند `--primary` به `--ios-tint` و سایر توکن‌های iOS متصل‌اند.
- `src/routes/__root.tsx:46,76`: صفحه‌های not-found/error از کلاس‌های semantic مانند `bg-primary` استفاده می‌کنند. این نام‌گذاری shadcn است، اما چون `--primary` در CSS به `--ios-tint` متصل است، به‌تنهایی اثبات وجود پالت رنگ دوم نیست.
- `src/components/liquid-glass/engine.ts`: حدود ۲۷۹۹ خط و ۱۳۶٫۷ KB.
- `src/components/liquid-glass/glass-popup.tsx`: حدود ۱۶۰۳ خط و ۸۸٫۱ KB.
- `src/components/liquid-glass/glass-search.tsx`: حدود ۶۷۰ خط و ۳۱٫۹ KB و وابسته به `@ui-sdk/react/command` است.

**تصمیم پیشنهادی:** iOS tokens و کامپوننت‌های پایه به‌عنوان قرارداد UI بمانند؛ Liquid Glass به‌عنوان material/primitive تخصصی نگه داشته شود، نه سیستم طراحی موازی. فقط کامپوننت‌های Radix/shadcn که مصرف واقعی و نیاز accessibility مشخص دارند حفظ شوند. قبل از حذف، import graph واقعی و route coverage باید کامل استخراج شود؛ از روی نام پوشه یا اندازه نمی‌توان فایل را unused اعلام کرد.

**هزینهٔ عملکرد:** Liquid Glass engine یک WebGL2 context مشترک و canvasهای سطحی دارد. اندازهٔ source بالا به‌تنهایی bundle size یا runtime cost را تعیین نمی‌کند. باید gzip/brotli bundle، تعداد surface فعال، frame time، GPU memory و مصرف موبایل واقعی اندازه‌گیری شود. حذف یا ساده‌سازی بدون profiling توصیه نمی‌شود.

### ۳.۲. Root و PWA

**شدت: P2 — قطعی**

- `src/routes/__root.tsx:113-115`: سه meta tag با نام یکسان `google-site-verification` وجود دارد. ممکن است برای مالکیت‌های متفاوت باشند؛ مالک هر token باید تأیید شود، نه اینکه کورکورانه حذف شوند.
- `src/routes/__root.tsx:129-131`: `apple-touch-icon` به `/favicon.ico` اشاره می‌کند؛ باید PNG مناسب iOS و اندازه‌های لازم ارائه شود.
- `src/routes/__root.tsx:180-317`: WebAppInstallPrompt در root تعریف شده و حدود ۱۳۷ خط دارد.
- `src/routes/__root.tsx:225-236`: listenerهای install در effect نصب و cleanup می‌شوند.
- `src/routes/__root.tsx:231`: اعلان بعد از ۱۸۰۰ms نمایش داده می‌شود.
- `src/routes/__root.tsx:263-315`: dialog سفارشی ساخته شده؛ در کد خوانده‌شده مدیریت focus trap، بازگرداندن focus و Escape handler مشخصی دیده نشد.

**پیشنهاد:** انتقال کامپوننت به فایل مستقل؛ نمایش اعلان بعد از چند بار استفاده یا از تنظیمات، نه اولین ورود؛ پیاده‌سازی مدیریت focus و Escape؛ بررسی manifest/icon sizes و مالکیت verification tokens.

### ۳.۳. انیمیشن و اسکرول

**شدت: P2 — بخشی قطعی، مصرف کل پروژه نیازمند import graph**

- `package.json`: هر سه dependency یعنی `framer-motion`، `gsap` و `lenis` نصب‌اند.
- `src/lib/design/motion-gsap.ts`: لایهٔ مستقل GSAP حدود ۴۱۳ خط است.
- `src/components/SmoothScroll.tsx:9-61`: Lenis در root نصب می‌شود و حلقهٔ `requestAnimationFrame` بدون توقف دائمی اجرا می‌شود؛ حتی وقتی `smoothWheel` به‌خاطر touch یا reduced-motion خاموش است، حلقه همچنان `lenis.raf()` را فراخوانی می‌کند.
- `src/routes/__root.tsx:341-345`: MotionConfig، SmoothScroll و GlassDefs در سطح root mount می‌شوند.

**پیشنهاد:** حلقهٔ RAF فقط وقتی smooth wheel واقعاً فعال است اجرا شود؛ در غیر این صورت native scroll حفظ شود. استفادهٔ واقعی GSAP و Framer Motion باید از import graph استخراج شود؛ حذف dependency بدون بررسی routeها و animationهای studio مجاز نیست.

### ۳.۴. دسترس‌پذیری، RTL و وضعیت‌ها

**شواهد مثبت:**
- `src/routes/__root.tsx:154`: ریشهٔ سند `lang="fa"` و `dir="rtl"` دارد.
- `src/styles.css:433,469,678`: چند بلوک `prefers-reduced-motion` وجود دارد.
- `src/styles.css:499`: قاعدهٔ `:focus-visible` وجود دارد.
- README هدف لمسی ۴۴pt را اعلام می‌کند؛ این یک قرارداد مستندشده است، نه اثبات اینکه تمام کنترل‌های runtime به آن می‌رسند.

**نیازمند تست runtime:** اندازهٔ واقعی targetها، کنتراست در حالت روشن/تاریک/شیشه‌ای، ترتیب focus در dialogها، screen reader labels، keyboard navigation، zoom متن، landscape موبایل و reduced motion. از بررسی استاتیک به‌تنهایی نمی‌توان pass/fail دسترس‌پذیری اعلام کرد.

## ۴. پخش‌کننده و مدیریت منابع

### ۴.۱. AudioEngine

**شدت: P2 — یافتهٔ بهبودپذیری، نه اثبات memory leak**

- `src/hooks/use-audio-engine.tsx:42-82`: audio element یک بار ساخته می‌شود و event listenerهای اصلی در cleanup حذف می‌شوند؛ این بخش الگوی cleanup مناسبی دارد.
- `src/hooks/use-audio-engine.tsx:96-109`: خطاهای Promise مربوط به `audio.play()` با catch خالی نادیده گرفته می‌شوند.
- `src/hooks/use-audio-engine.tsx:169-192`: Media Session metadata و action handlerها ثبت می‌شوند، اما cleanup متناظر در effect دیده نمی‌شود.

**نتیجه:** در این فایل نشتی واضح event listener مربوط به audio اثبات نشد. بااین‌حال play rejectionها تشخیص‌پذیر نیستند و handlerهای Media Session باید هنگام نبود track/unmount پاک‌سازی یا reset شوند. برای memory leak واقعی باید playback طولانی، تغییر مکرر track، route navigation و IndexedDB/object URL در مرورگر profile شود.

## ۵. تکرار، نام‌گذاری، فرمت و تست

### ۵.۱. تکرار API helperها و TTL

**شدت: P3 — قطعی**

- `src/routes/api/admin.ts:7-18` و `src/routes/api/library.ts:26-40` helperهای `json()` و `readToken()` را جداگانه تعریف کرده‌اند؛ `src/routes/api/auth.ts:14-39` نیز نسخهٔ مشابه دارد.
- `src/lib/server/auth.ts:31-33` مقدار `SESSION_TTL_MS` را export می‌کند.
- `src/lib/server/document.ts:30-31` همان مقدار را دوباره تعریف می‌کند.
- `src/routes/api/admin.ts` در بخش‌های مختلف خطوط بسیار طولانی و قالب‌بندی نامنظم دارد؛ lint/prettier باید اجرا شود تا تعداد واقعی خطاها مشخص شود.

**پیشنهاد:** ماژول مشترک برای cookie parsing، JSON response، request validation و error response؛ TTL واحد در یک فایل config؛ اعمال formatter فقط پس از ثبت baseline و در commit جدا.

### ۵.۲. نام‌گذاری

**شدت: P3 — قطعی**

- `package.json:2`: package name برابر `tanstack_start_ts` است.
- `README.md`: نام محصول `muis` است.
- نام repository برابر `muse-harmony-36` است.

این الزاماً باگ runtime نیست؛ تغییر package name باید با lockfile و هر import/tooling متصل هماهنگ شود. نام محصول در UI می‌تواند muis بماند و نام repository توصیفی باشد؛ پیشنهاد من تغییر صرفاً برای یکسان‌سازی ظاهری نیست. نام داخلی package را به `muis` تغییر دهید اگر در ابزارها یا انتشار مصرف می‌شود و پس از بررسی lockfile.

### ۵.۳. تست و کیفیت

**شواهد مخزن:**
- `package.json`: scriptهای `lint`، `test` و `build` وجود دارند؛ script جداگانهٔ `type-check` تعریف نشده است.
- تست‌های موجود در tree شامل geometry، lyric، search، share-link، server D1/document/hash/KV و player store هستند.
- تست مستقلی برای `library-sync`، routeهای API احراز هویت/admin/library/GD، و AudioEngine در فهرست فایل‌های تست دیده نشد.
- ESLint از `eslint-plugin-prettier/recommended` استفاده می‌کند؛ پس lint احتمالاً بخشی از ناهماهنگی format را آشکار می‌کند، اما نتیجهٔ واقعی بدون اجرا معلوم نیست.

**محدودیت محیط ممیزی:** اجرای `bun run lint`، `bun test src`، `bun run build` و `tsc --noEmit` از محیط متصل GitHub در این مرحله انجام نشده است. بنابراین هیچ ادعایی مبنی بر سبز بودن آن‌ها ندارم. دستور `type-check` نیز script package نیست و باید مستقیماً با تنظیمات TypeScript پروژه اجرا شود.

## ۶. اولویت‌بندی ریسک

| اولویت | مورد | دلیل |
|---|---|---|
| P0 | ثبت‌نام نام `amb` و دسترسی ادمین | تصاحب کامل پنل مدیریت در محیط فاقد حساب محافظت‌شده |
| P1 | failover به حافظه و ذخیره‌سازی تک‌سندی | از دست رفتن داده و race بین نوشتن‌ها |
| P1 | rate limit مبتنی بر username | امکان قفل‌کردن حساب قربانی |
| P1 | proxy GD عمومی | مصرف منابع، upstream abuse و نبود کنترل ورودی |
| P1 | sync بدون version و flush | overwrite و از دست رفتن کتابخانه |
| P2 | recovery code list reset | از دست رفتن تمام کدهای باقی‌مانده |
| P2 | cookie Secure/CSRF policy | سخت‌سازی نشست و کنترل درخواست cross-origin |
| P2 | Lenis RAF دائمی و PWA prompt | هزینهٔ runtime و تجربهٔ ورود |
| P2 | دسترس‌پذیری و UI primitive sprawl | ریسک regression و ناسازگاری رفتاری |
| P3 | helperهای تکراری، TTL، format و package name | هزینهٔ نگه‌داری و احتمال drift |

## ۷. نقشهٔ اجرایی پیشنهادی پس از تأیید

1. **Containment امنیتی:** bootstrap امن ادمین، ممنوعیت ثبت‌نام عمومی نام/نقش مدیر، rate limit پایدار، hardening cookie/Origin، allowlist و محدودیت‌های proxy. برای هر مورد تست regression.
2. **پایداری داده:** جلوگیری از write موفق در memory failover، telemetry و رفتار degraded واضح.
3. **Sync v2:** version/ETag، conflict response، merge/tombstone، flush و UI status؛ همراه تست دو-device و offline.
4. **مهاجرت D1:** طراحی schema و migration، export/backup، انتقال idempotent، verify و rollback؛ پس از تأیید جداگانهٔ کاربر.
5. **معماری و cleanup:** import graph کامل، helperهای مشترک، TTL واحد، formatter و package naming.
6. **UI و عملکرد:** تثبیت iOS tokens + primitive policy، تعیین تکلیف Liquid Glass با profiling، کاهش RAF بی‌دلیل، PWA prompt و خطا/empty/loading مشترک.
7. **QA:** تست‌های unit/integration و اجرای کامل lint، tsc، bun test و build؛ تست دستی موبایل، RTL، accessibility، playback و offline.
8. **مستندات:** CONVENTIONS، README و AGENTS پس از تثبیت قراردادها.

## ۸. مواردی که هنوز برای ممیزی کامل نیاز به تکمیل دارند

- استخراج کامل import graph برای تک‌تک فایل‌های `src/components/ios`، `src/components/ui` و `src/components/liquid-glass`؛ در این گزارش هیچ فایل صرفاً بر اساس نام یا اندازه «unused» اعلام نشده است.
- caller سمت Worker برای Shazam، نحوهٔ ارسال API key و امکان override کردن URL.
- بررسی کامل `src/stores/library.ts` و تمام چرخهٔ IndexedDB/object URL دانلودها.
- مرور کامل تمام routeها و تعامل‌های آن‌ها با keyboard/screen reader.
- اجرای ابزارها و تست‌های واقعی در محیط Bun/Cloudflare.
- secret scanning کل تاریخچهٔ Git و تمام branch/tagها؛ بررسی ۱۰۰ commit اخیر به‌تنهایی کافی نیست.
- profiling واقعی bundle و موبایل؛ اندازهٔ source جایگزین اندازه‌گیری bundle و frame-time نیست.

## جمع‌بندی تصمیم

اصلاح فوری باید از کنترل دسترسی ادمین، رفتار failover و rate limiting شروع شود. مهاجرت دیتابیس و بازطراحی sync بیشترین ریسک داده را دارند و نباید بدون backup، migration قابل‌تکرار، تست انتقال و rollback اجرا شوند. یکپارچه‌سازی UI در اولویت بعدی است؛ حذف شتاب‌زدهٔ Liquid Glass یا dependencyها قبل از import graph و profiling می‌تواند regression ایجاد کند.

**مرحلهٔ صفر فقط گزارش است. برای نوشتن `docs/CONVENTIONS.md` و شروع مرحلهٔ یک، تأیید جداگانه لازم است.**
