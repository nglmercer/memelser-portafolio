نشرت أو بدأت أكثر من خمسة عشر ربطًا بين Rust وNode.js باستخدام [napi-rs](https://github.com/napi-rs/napi-rs): `webview-napi`، و`tray-icon-node`، و`rdev-node`، و`miniaudio-node`، و`cpal-napi`، و`nokhwa-node`، و`rfd-napi`، و`rqbit-napi`، و`napi_webrtc`، و`sqlite-napi`، و`stdio_napi`، و`three-d-napi`، و`napi-router`، و`napi-vm` نفسه، من بين أخرى. عدة منها منشورة على npm. وأحتفظ أيضًا بقالب، `napi-template`، حتى لا أكرر الهيكل الأساسي.

## النمط: طبقة رقيقة ومُنمّطة

الربط المفيد لا يعيد تصدير مكتبة كاملة: بل يختار واجهة صغيرة ويُنمّطها جيدًا. `webview-napi` مثال على ذلك. يغلّف مكوّنين من Tauri، هما Tao (النوافذ) وWry (عروض الويب)، في ثلاث طبقات:

| الطبقة | المكتبة | كيف تصل إليها |
| --- | --- | --- |
| حلقة الأحداث | tao | `Application`، `EventLoop` |
| النافذة | tao | `BrowserWindow`، `WindowBuilder` |
| عرض الويب | wry | `Webview`، `WebViewBuilder` |

يقدّم مستويين من الواجهة فوق النواة نفسها: مستوى عاليًا، حيث ينشئ `Application` النوافذ ويملك حلقة الأحداث، ومستوى منخفضًا ببنّائين لمن يحتاج تحكمًا كاملًا. يعمل في Node.js وBun وDeno.

```ts
import { Application } from 'webview-napi';

const app = new Application();
const win = app.createBrowserWindow({ title: 'App' });
win.createWebview({ html: '<h1>Hi</h1>' });
app.run();
```

## من يملك ماذا

الجزء الصعب نادرًا ما يكون تحويل الأنواع؛ إنه الملكية. في napi-vm تعيش قيم الضيف في سياق مالك، وترسل خيوط العمل بيانات المضيف أو سجلات الإكمال إلى ذلك المالك دون لمس قيم ضيف عشوائية. صادرات المخازن الأصلية نُسخ مملوكة. وفي webview-napi تنتمي حلقة أحداث النظام إلى طبقة واحدة. قواعد بسيطة، مكتوبة في التوثيق، تمنع نوعًا من التسابقات يكون تصحيحه شبه مستحيل لاحقًا.

## دفع المنظومة

ساهمت أيضًا في napi-rs: تغيير لتوضيح صيغة الوحدة صراحةً عند بناء ربط أصلي ([#3463](https://github.com/napi-rs/napi-rs/pull/3463))، دُمج في المشروع الأصلي.
