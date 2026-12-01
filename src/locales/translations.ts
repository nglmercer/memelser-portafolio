import { filterTranslations } from './filter-translations';
import { cvTranslations } from './cv-translations';
import { visualTranslations } from './visual-translations';
import { fluidTranslations } from './fluid-translations';
import { expandedTranslations } from './expanded-translations';
import { blogTranslations } from './blog-translations';
import { blogUiTranslations } from './blog-ui-translations';
import { portfolioTranslations } from './portfolio-translations';
// Keep each locale complete. Repository names and technology names are proper nouns.
const sources = {
  es: `
skip=Saltar a proyectos
projects=Proyectos
about=Sobre mí
connect=Conectemos
developer=Desarrollador independiente
location=Perú · UTC −5
headlineFirst=Código con
headlineSecond=otra 
dimension=dimensión
intro=De la web al escritorio. Construyo herramientas que conectan ideas, plataformas y personas.
explore=Explorar proyectos
experiment=EXPERIMENTO 001
form=Forma, luz y código
mesh=Malla
solid=Sólido
animate=Animar
pause=Pausar animación
domains=Web  /  desktop  /  multiplataforma
scroll=DESPLAZA PARA EXPLORAR
streaming=STREAMING
streamingTag=Streaming
openSource=CÓDIGO ABIERTO
integrations=INTEGRACIONES
selected=Proyectos seleccionados
workFirst=Ideas que ya
workSecond=son código
allRepos=Todos los repositorios
streamCategory=Streaming
aiCategory=Inteligencia artificial
audioCategory=Audio y sistemas
realtimeCategory=Conexiones en tiempo real
stars={count} estrellas en GitHub
projectTik=Automatización y configuración para streams en TikTok. Herramientas para hacer más interactiva una transmisión.
projectAI=Un endpoint compatible con OpenAI. Una interfaz común para integrar modelos de lenguaje en otras aplicaciones.
projectAudio=Reimplementación incremental en Rust de un patchbay para PipeWire, con soporte opcional de MIDI vía ALSA Sequencer.
projectHook=Extensión para capturar eventos de TikTok Live, Twitch y Kick, y enviarlos a un webhook o a una ventana independiente.
repository=Ver repositorio
snapshot=Selección de repositorios públicos · {date}
behind=02 / DETRÁS DEL CÓDIGO
greeting=Hola, soy 
aboutIntro=Me encanta hacer proyectos. Y encontrar la conexión entre una idea y algo que puedes usar.
aboutBody=Desarrollo para la web, el escritorio y distintas plataformas desde Perú. Mi trabajo público explora herramientas para streaming, integraciones, aplicaciones nativas y sistemas en Rust.
webPractice=Web e integraciones
desktopPractice=Desktop y sistemas
livePractice=Experiencias en vivo
liveSkills=Streaming · Eventos · Automatización
next=03 / LA SIGUIENTE CONEXIÓN
contactFirst=Todo empieza
contactSecond=con una 
idea=idea.
contactText=Explora mi código y conectemos a través de GitHub.
github=Encontrarme en GitHub
footer=© 2026  hecho con código y curiosidad
backTop=Volver al inicio
language=Idioma
languageChanged=Idioma cambiado a español.
homeLabel=memelser, inicio
navLabel=Navegación principal
sceneLabel=Escultura abstracta 3D de metal, interactiva con el cursor
controlsLabel=Controles de la escena 3D
areasLabel=Áreas de desarrollo
codeSymbol=Símbolo de código
metaTitle=memelser · Desarrollo en otra dimensión
metaDescription=Portafolio de memelser / nglmercer. Desarrollador web, desktop y multiplataforma en Perú. Proyectos de streaming, Rust e integraciones.
`,
  en: `
skip=Skip to projects
projects=Projects
about=About me
connect=Let’s connect
developer=Independent developer
location=Peru · UTC −5
headlineFirst=Code in
headlineSecond=another 
dimension=dimension
intro=From the web to the desktop. I build tools that connect ideas, platforms, and people.
explore=Explore projects
experiment=EXPERIMENT 001
form=Form, light, and code
mesh=Wireframe
solid=Solid
animate=Animate
pause=Pause animation
domains=Web  /  desktop  /  cross-platform
scroll=SCROLL TO EXPLORE
streaming=STREAMING
streamingTag=Streaming
openSource=OPEN SOURCE
integrations=INTEGRATIONS
selected=Selected projects
workFirst=Ideas turned
workSecond=into code
allRepos=All repositories
streamCategory=Streaming
aiCategory=Artificial intelligence
audioCategory=Audio & systems
realtimeCategory=Real-time connections
stars={count} GitHub stars
projectTik=Automation and configuration for TikTok streams. Tools that make a broadcast more interactive.
projectAI=An OpenAI-compatible endpoint. A shared interface for integrating language models into other applications.
projectAudio=An incremental Rust reimplementation of a PipeWire graph patchbay, with optional MIDI support through ALSA Sequencer.
projectHook=A browser extension that captures events from TikTok Live, Twitch, and Kick, and forwards them to a webhook or a separate window.
repository=View repository
snapshot=Selected public repositories · {date}
behind=02 / BEHIND THE CODE
greeting=Hi, I’m 
aboutIntro=I love building projects. And finding the connection between an idea and something you can use.
aboutBody=Based in Peru, I develop for the web, desktop, and multiple platforms. My public work explores streaming tools, integrations, native applications, and systems in Rust.
webPractice=Web & integrations
desktopPractice=Desktop & systems
livePractice=Live experiences
liveSkills=Streaming · Events · Automation
next=03 / THE NEXT CONNECTION
contactFirst=It starts
contactSecond=with an 
idea=idea.
contactText=Explore my code and connect with me on GitHub.
github=Find me on GitHub
footer=© 2026  made with code and curiosity
backTop=Back to top
language=Language
languageChanged=Language changed to English.
homeLabel=memelser, home
navLabel=Main navigation
sceneLabel=Abstract metal 3D sculpture that responds to the cursor
controlsLabel=3D scene controls
areasLabel=Development areas
codeSymbol=Code symbol
metaTitle=memelser · Code in another dimension
metaDescription=Portfolio of memelser / nglmercer. Web, desktop, and cross-platform developer in Peru. Streaming, Rust, and integration projects.
`,
  pt: `
skip=Ir para os projetos
projects=Projetos
about=Sobre mim
connect=Vamos conversar
developer=Desenvolvedor independente
location=Peru · UTC −5
headlineFirst=Código em
headlineSecond=outra 
dimension=dimensão
intro=Da web ao desktop. Crio ferramentas que conectam ideias, plataformas e pessoas.
explore=Explorar projetos
experiment=EXPERIMENTO 001
form=Forma, luz e código
mesh=Malha
solid=Sólido
animate=Animar
pause=Pausar animação
domains=Web  /  desktop  /  multiplataforma
scroll=ROLE PARA EXPLORAR
streaming=TRANSMISSÃO AO VIVO
streamingTag=Transmissão ao vivo
openSource=CÓDIGO ABERTO
integrations=INTEGRAÇÕES
selected=Projetos selecionados
workFirst=Ideias que
workSecond=viraram código
allRepos=Todos os repositórios
streamCategory=Transmissão ao vivo
aiCategory=Inteligência artificial
audioCategory=Áudio e sistemas
realtimeCategory=Conexões em tempo real
stars={count} estrelas no GitHub
projectTik=Automação e configuração de transmissões no TikTok. Ferramentas para tornar uma transmissão mais interativa.
projectAI=Um endpoint compatível com OpenAI. Uma interface comum para integrar modelos de linguagem a outras aplicações.
projectAudio=Reimplementação incremental em Rust de um patchbay para PipeWire, com suporte opcional a MIDI via ALSA Sequencer.
projectHook=Extensão para capturar eventos do TikTok Live, Twitch e Kick e enviá-los a um webhook ou a uma janela separada.
repository=Ver repositório
snapshot=Seleção de repositórios públicos · {date}
behind=02 / POR TRÁS DO CÓDIGO
greeting=Olá, sou 
aboutIntro=Adoro criar projetos. E encontrar a conexão entre uma ideia e algo que você pode usar.
aboutBody=Desenvolvo para a web, o desktop e diversas plataformas a partir do Peru. Meu trabalho público explora ferramentas para transmissões ao vivo, integrações, aplicações nativas e sistemas em Rust.
webPractice=Web e integrações
desktopPractice=Desktop e sistemas
livePractice=Experiências ao vivo
liveSkills=Transmissões · Eventos · Automação
next=03 / A PRÓXIMA CONEXÃO
contactFirst=Tudo começa
contactSecond=com uma 
idea=ideia.
contactText=Explore meu código e vamos nos conectar pelo GitHub.
github=Encontre-me no GitHub
footer=© 2026  feito com código e curiosidade
backTop=Voltar ao início
language=Idioma
languageChanged=Idioma alterado para português.
homeLabel=memelser, início
navLabel=Navegação principal
sceneLabel=Escultura abstrata de metal em 3D que reage ao cursor
controlsLabel=Controles da cena 3D
areasLabel=Áreas de desenvolvimento
codeSymbol=Símbolo de código
metaTitle=memelser · Código em outra dimensão
metaDescription=Portfólio de memelser / nglmercer. Desenvolvedor web, desktop e multiplataforma no Peru. Projetos de transmissão ao vivo, Rust e integrações.
`,
  fr: `
skip=Aller aux projets
projects=Projets
about=À propos
connect=Échangeons
developer=Développeur indépendant
location=Pérou · UTC −5
headlineFirst=Le code,
headlineSecond=une autre 
dimension=dimension
intro=Du web au bureau. Je crée des outils qui relient les idées, les plateformes et les personnes.
explore=Découvrir les projets
experiment=EXPÉRIENCE 001
form=Forme, lumière et code
mesh=Fil de fer
solid=Plein
animate=Animer
pause=Mettre en pause
domains=Web  /  bureau  /  multiplateforme
scroll=DÉFILER POUR EXPLORER
streaming=DIFFUSION EN DIRECT
streamingTag=Diffusion en direct
openSource=CODE OUVERT
integrations=INTÉGRATIONS
selected=Projets choisis
workFirst=Des idées
workSecond=devenues code
allRepos=Tous les dépôts
streamCategory=Diffusion en direct
aiCategory=Intelligence artificielle
audioCategory=Audio et systèmes
realtimeCategory=Connexions en temps réel
stars={count} étoiles sur GitHub
projectTik=Automatisation et configuration des diffusions sur TikTok. Des outils pour rendre une diffusion plus interactive.
projectAI=Un point d’accès compatible avec OpenAI. Une interface commune pour intégrer des modèles de langage à d’autres applications.
projectAudio=Réimplémentation progressive en Rust d’un panneau de connexions PipeWire, avec prise en charge optionnelle du MIDI via ALSA Sequencer.
projectHook=Extension qui capture les événements de TikTok Live, Twitch et Kick, puis les transmet à un webhook ou à une fenêtre distincte.
repository=Voir le dépôt
snapshot=Sélection de dépôts publics · {date}
behind=02 / DERRIÈRE LE CODE
greeting=Bonjour, moi c’est 
aboutIntro=J’aime créer des projets. Et trouver le lien entre une idée et quelque chose que l’on peut utiliser.
aboutBody=Depuis le Pérou, je développe pour le web, le bureau et différentes plateformes. Mes projets publics explorent la diffusion en direct, les intégrations, les applications natives et les systèmes en Rust.
webPractice=Web et intégrations
desktopPractice=Bureau et systèmes
livePractice=Expériences en direct
liveSkills=Diffusion · Événements · Automatisation
next=03 / LA PROCHAINE CONNEXION
contactFirst=Tout commence
contactSecond=par une 
idea=idée.
contactText=Explorez mon code et échangeons sur GitHub.
github=Me retrouver sur GitHub
footer=© 2026  créé avec du code et de la curiosité
backTop=Retour en haut
language=Langue
languageChanged=La langue est maintenant le français.
homeLabel=memelser, accueil
navLabel=Navigation principale
sceneLabel=Sculpture abstraite en métal en 3D, interactive avec le curseur
controlsLabel=Commandes de la scène 3D
areasLabel=Domaines de développement
codeSymbol=Symbole de code
metaTitle=memelser · Le code dans une autre dimension
metaDescription=Portfolio de memelser / nglmercer. Développeur web, bureau et multiplateforme au Pérou. Projets de diffusion, Rust et intégrations.
`,
  de: `
skip=Zu den Projekten
projects=Projekte
about=Über mich
connect=Kontakt
developer=Unabhängiger entwickler
location=Peru · UTC −5
headlineFirst=Code mit
headlineSecond=neuer 
dimension=Dimension
intro=Vom Web zum Desktop. Ich entwickle Werkzeuge, die Ideen, Plattformen und Menschen verbinden.
explore=Projekte entdecken
experiment=EXPERIMENT 001
form=Form, Licht und Code
mesh=Drahtgitter
solid=Vollfläche
animate=Animieren
pause=Animation pausieren
domains=Web  /  desktop  /  plattformübergreifend
scroll=SCROLLEN UND ENTDECKEN
streaming=STREAMING
streamingTag=Streaming
openSource=OPEN SOURCE
integrations=INTEGRATIONEN
selected=Ausgewählte Projekte
workFirst=Ideen werden
workSecond=zu Code
allRepos=Alle Repositories
streamCategory=Streaming
aiCategory=Künstliche intelligenz
audioCategory=Audio und systeme
realtimeCategory=Echtzeitverbindungen
stars={count} Sterne auf GitHub
projectTik=Automatisierung und Konfiguration für TikTok-Streams. Werkzeuge für interaktivere Übertragungen.
projectAI=Ein OpenAI-kompatibler Endpunkt. Eine gemeinsame Schnittstelle zur Integration von Sprachmodellen in andere Anwendungen.
projectAudio=Schrittweise Neuimplementierung eines PipeWire-Patchbays in Rust, mit optionaler MIDI-Unterstützung über ALSA Sequencer.
projectHook=Eine Erweiterung, die Ereignisse von TikTok Live, Twitch und Kick erfasst und an einen Webhook oder ein separates Fenster weiterleitet.
repository=Repository ansehen
snapshot=Ausgewählte öffentliche Repositories · {date}
behind=02 / HINTER DEM CODE
greeting=Hallo, ich bin 
aboutIntro=Ich entwickle gerne Projekte. Und finde gerne die Verbindung zwischen einer Idee und etwas, das man nutzen kann.
aboutBody=Von Peru aus entwickle ich für Web, Desktop und verschiedene Plattformen. Meine öffentlichen Projekte beschäftigen sich mit Streaming-Werkzeugen, Integrationen, nativen Anwendungen und Systemen in Rust.
webPractice=Web und Integrationen
desktopPractice=Desktop und Systeme
livePractice=Live-Erlebnisse
liveSkills=Streaming · Ereignisse · Automatisierung
next=03 / DIE NÄCHSTE VERBINDUNG
contactFirst=Alles beginnt
contactSecond=mit einer 
idea=Idee.
contactText=Entdecke meinen Code und vernetze dich mit mir auf GitHub.
github=Mein Profil auf GitHub
footer=© 2026  mit code und neugier entwickelt
backTop=Nach oben
language=Sprache
languageChanged=Sprache auf Deutsch geändert.
homeLabel=memelser, Startseite
navLabel=Hauptnavigation
sceneLabel=Abstrakte 3D-Metallskulptur, die auf den Mauszeiger reagiert
controlsLabel=Steuerung der 3D-Szene
areasLabel=Entwicklungsbereiche
codeSymbol=Code-Symbol
metaTitle=memelser · Code in einer neuen Dimension
metaDescription=Portfolio von memelser / nglmercer. Web-, Desktop- und plattformübergreifender Entwickler in Peru. Projekte mit Streaming, Rust und Integrationen.
`,
  zh: `
skip=跳转到项目
projects=项目
about=关于我
connect=联系我
developer=独立开发者
location=秘鲁 · UTC −5
headlineFirst=用代码
headlineSecond=探索
dimension=新维度
intro=从网页到桌面，我构建连接创意、平台与人的工具。
explore=探索项目
experiment=实验 001
form=形态、光影与代码
mesh=线框
solid=实体
animate=播放动画
pause=暂停动画
domains=网页  /  桌面  /  跨平台
scroll=向下滚动，探索更多
streaming=直播
streamingTag=直播
openSource=开源
integrations=集成
selected=精选项目
workFirst=让创意
workSecond=变成代码
allRepos=所有代码仓库
streamCategory=直播
aiCategory=人工智能
audioCategory=音频与系统
realtimeCategory=实时连接
stars=GitHub 星标：{count}
projectTik=用于 TikTok 直播的自动化与配置工具，让直播互动更加丰富。
projectAI=兼容 OpenAI 的接口，通过统一的接口将语言模型集成到其他应用中。
projectAudio=使用 Rust 逐步重新实现 PipeWire 图形连接面板，可通过 ALSA Sequencer 提供可选的 MIDI 支持。
projectHook=浏览器扩展，可捕获 TikTok Live、Twitch 和 Kick 的事件，并转发到 webhook 或独立窗口。
repository=查看代码仓库
snapshot=精选公开代码仓库 · {date}
behind=02 / 代码背后
greeting=你好，我是 
aboutIntro=我热爱做项目，也喜欢找到创意与实用工具之间的连接。
aboutBody=我在秘鲁从事网页、桌面及跨平台开发。我的公开项目涉及直播工具、平台集成、原生应用和 Rust 系统开发。
webPractice=网页与集成
desktopPractice=桌面与系统
livePractice=实时互动体验
liveSkills=直播 · 事件 · 自动化
next=03 / 下一次连接
contactFirst=一切始于
contactSecond=一个
idea=创意。
contactText=探索我的代码，通过 GitHub 与我联系。
github=在 GitHub 上找到我
footer=© 2026  以代码和好奇心创造
backTop=返回顶部
language=语言
languageChanged=语言已切换为中文。
homeLabel=memelser，首页
navLabel=主导航
sceneLabel=随光标互动的抽象金属三维雕塑
controlsLabel=三维场景控制
areasLabel=开发领域
codeSymbol=代码符号
metaTitle=memelser · 探索代码的新维度
metaDescription=memelser / nglmercer 的作品集。来自秘鲁的网页、桌面和跨平台开发者，项目涵盖直播、Rust 和平台集成。
`,
  ja: `
skip=プロジェクトへ移動
projects=プロジェクト
about=私について
connect=つながる
developer=独立系開発者
location=ペルー · UTC −5
headlineFirst=コードで
headlineSecond=ひらく
dimension=新たな次元
intro=ウェブからデスクトップまで。アイデア、プラットフォーム、人をつなぐツールを作っています。
explore=プロジェクトを見る
experiment=実験 001
form=形、光、コード
mesh=ワイヤーフレーム
solid=ソリッド
animate=再生
pause=アニメーションを停止
domains=ウェブ  /  デスクトップ  /  クロスプラットフォーム
scroll=スクロールして探索
streaming=ライブ配信
streamingTag=ライブ配信
openSource=オープンソース
integrations=連携
selected=注目のプロジェクト
workFirst=アイデアを
workSecond=コードに
allRepos=すべてのリポジトリ
streamCategory=ライブ配信
aiCategory=人工知能
audioCategory=オーディオとシステム
realtimeCategory=リアルタイム連携
stars=GitHub スター：{count}
projectTik=TikTok 配信の自動化と設定を行うツール。配信をよりインタラクティブにします。
projectAI=OpenAI 互換のエンドポイント。共通のインターフェースで言語モデルを他のアプリに組み込めます。
projectAudio=PipeWire のグラフ型パッチベイを Rust で段階的に再実装。ALSA Sequencer 経由の MIDI サポートをオプションで提供します。
projectHook=TikTok Live、Twitch、Kick のイベントを取得し、webhook や別ウィンドウへ転送するブラウザ拡張機能。
repository=リポジトリを見る
snapshot=公開リポジトリのセレクション · {date}
behind=02 / コードの向こう側
greeting=こんにちは、
aboutIntro=プロジェクトを作ることが好きです。アイデアを実際に使えるものへつなげることも。
aboutBody=ペルーを拠点に、ウェブ、デスクトップ、複数のプラットフォーム向けに開発しています。公開プロジェクトでは、配信ツール、連携、ネイティブアプリ、Rust によるシステムを探求しています。
webPractice=ウェブと連携
desktopPractice=デスクトップとシステム
livePractice=ライブ体験
liveSkills=配信 · イベント · 自動化
next=03 / 次のつながり
contactFirst=すべては
contactSecond=ひとつの
idea=アイデアから。
contactText=コードをご覧いただき、GitHub でつながりましょう。
github=GitHub プロフィール
footer=© 2026  コードと好奇心で制作
backTop=トップへ戻る
language=言語
languageChanged=言語を日本語に変更しました。
homeLabel=memelser、ホーム
navLabel=メインナビゲーション
sceneLabel=カーソルに反応する抽象的な金属の3D彫刻
controlsLabel=3Dシーンの操作
areasLabel=開発分野
codeSymbol=コードのシンボル
metaTitle=memelser · コードでひらく新たな次元
metaDescription=memelser / nglmercer のポートフォリオ。ペルーを拠点とするウェブ、デスクトップ、クロスプラットフォーム開発者。配信、Rust、連携のプロジェクト。
`,
  ko: `
skip=프로젝트로 이동
projects=프로젝트
about=소개
connect=연결하기
developer=독립 개발자
location=페루 · UTC −5
headlineFirst=코드로 여는
headlineSecond=새로운 
dimension=차원
intro=웹부터 데스크톱까지. 아이디어, 플랫폼, 사람을 연결하는 도구를 만듭니다.
explore=프로젝트 살펴보기
experiment=실험 001
form=형태, 빛, 코드
mesh=와이어프레임
solid=솔리드
animate=재생
pause=애니메이션 일시 정지
domains=웹  /  데스크톱  /  크로스 플랫폼
scroll=스크롤하여 살펴보기
streaming=라이브 스트리밍
streamingTag=라이브 스트리밍
openSource=오픈 소스
integrations=연동
selected=주요 프로젝트
workFirst=아이디어가
workSecond=코드가 되다
allRepos=모든 저장소
streamCategory=라이브 스트리밍
aiCategory=인공 지능
audioCategory=오디오와 시스템
realtimeCategory=실시간 연결
stars=GitHub 스타 {count}개
projectTik=TikTok 방송의 자동화와 설정을 위한 도구입니다. 방송을 더욱 인터랙티브하게 만듭니다.
projectAI=OpenAI와 호환되는 엔드포인트입니다. 공통 인터페이스를 통해 언어 모델을 다른 애플리케이션에 통합합니다.
projectAudio=PipeWire 그래프 패치베이를 Rust로 점진적으로 재구현합니다. ALSA Sequencer를 통한 MIDI 지원을 선택적으로 제공합니다.
projectHook=TikTok Live, Twitch, Kick의 이벤트를 수집해 webhook이나 별도 창으로 전달하는 브라우저 확장 프로그램입니다.
repository=저장소 보기
snapshot=선별한 공개 저장소 · {date}
behind=02 / 코드 뒤의 이야기
greeting=안녕하세요, 
aboutIntro=프로젝트 만드는 것을 좋아합니다. 아이디어를 실제로 사용할 수 있는 도구로 연결하는 것도요.
aboutBody=페루에서 웹, 데스크톱, 여러 플랫폼을 위한 개발을 하고 있습니다. 공개 프로젝트에서는 스트리밍 도구, 연동, 네이티브 앱, Rust 시스템을 탐구합니다.
webPractice=웹과 연동
desktopPractice=데스크톱과 시스템
livePractice=라이브 경험
liveSkills=스트리밍 · 이벤트 · 자동화
next=03 / 다음 연결
contactFirst=모든 것은
contactSecond=하나의 
idea=아이디어에서.
contactText=제 코드를 살펴보고 GitHub에서 연결해 주세요.
github=GitHub에서 만나기
footer=© 2026  코드와 호기심으로 제작
backTop=맨 위로
language=언어
languageChanged=언어가 한국어로 변경되었습니다.
homeLabel=memelser, 홈
navLabel=주 탐색 메뉴
sceneLabel=커서에 반응하는 추상적인 금속 3D 조각
controlsLabel=3D 장면 제어
areasLabel=개발 분야
codeSymbol=코드 기호
metaTitle=memelser · 코드로 여는 새로운 차원
metaDescription=memelser / nglmercer의 포트폴리오. 페루의 웹, 데스크톱, 크로스 플랫폼 개발자. 스트리밍, Rust, 연동 프로젝트.
`,
  ar: `
skip=انتقل إلى المشاريع
projects=المشاريع
about=نبذة عني
connect=لنتواصل
developer=مطوّر مستقل
location=بيرو · UTC −5
headlineFirst=برمجة في
headlineSecond=بُعد 
dimension=جديد
intro=من الويب إلى سطح المكتب. أبني أدوات تربط الأفكار والمنصات والأشخاص.
explore=استكشف المشاريع
experiment=تجربة 001
form=الشكل والضوء والبرمجة
mesh=شبكة سلكية
solid=مجسّم
animate=تشغيل الحركة
pause=إيقاف الحركة مؤقتًا
domains=الويب  /  سطح المكتب  /  منصات متعددة
scroll=مرّر للاستكشاف
streaming=البث المباشر
streamingTag=البث المباشر
openSource=مفتوح المصدر
integrations=التكاملات
selected=مشاريع مختارة
workFirst=أفكار تحوّلت
workSecond=إلى برمجيات
allRepos=جميع المستودعات
streamCategory=البث المباشر
aiCategory=الذكاء الاصطناعي
audioCategory=الصوت والأنظمة
realtimeCategory=اتصالات لحظية
stars={count} نجمة على GitHub
projectTik=أتمتة وإعداد البث على TikTok. أدوات تجعل البث أكثر تفاعلية.
projectAI=نقطة وصول متوافقة مع OpenAI. واجهة موحّدة لدمج نماذج اللغة في التطبيقات الأخرى.
projectAudio=إعادة تنفيذ تدريجية بلغة Rust للوحة توصيل رسومية لـ PipeWire، مع دعم اختياري لـ MIDI عبر ALSA Sequencer.
projectHook=إضافة للمتصفح تلتقط أحداث TikTok Live وTwitch وKick، ثم ترسلها إلى webhook أو نافذة منفصلة.
repository=عرض المستودع
snapshot=مستودعات عامة مختارة · {date}
behind=02 / خلف البرمجة
greeting=مرحبًا، أنا 
aboutIntro=أحب بناء المشاريع، وإيجاد الصلة بين الفكرة وشيء يمكن استخدامه.
aboutBody=أطوّر للويب وسطح المكتب ومنصات متعددة من بيرو. تستكشف مشاريعي العامة أدوات البث والتكاملات والتطبيقات الأصلية والأنظمة بلغة Rust.
webPractice=الويب والتكاملات
desktopPractice=سطح المكتب والأنظمة
livePractice=تجارب مباشرة
liveSkills=البث · الأحداث · الأتمتة
next=03 / التواصل القادم
contactFirst=كل شيء يبدأ
contactSecond=بـ
idea=فكرة.
contactText=استكشف أعمالي البرمجية ولنتواصل عبر GitHub.
github=تواصل معي على GitHub
footer=© 2026  صُنع بالبرمجة والفضول
backTop=العودة إلى الأعلى
language=اللغة
languageChanged=تم تغيير اللغة إلى العربية.
homeLabel=memelser، الرئيسية
navLabel=التنقّل الرئيسي
sceneLabel=منحوتة معدنية تجريدية ثلاثية الأبعاد تتفاعل مع المؤشر
controlsLabel=عناصر التحكم بالمشهد ثلاثي الأبعاد
areasLabel=مجالات التطوير
codeSymbol=رمز برمجي
metaTitle=memelser · البرمجة في بُعد جديد
metaDescription=معرض أعمال memelser / nglmercer. مطوّر ويب وسطح مكتب ومنصات متعددة في بيرو. مشاريع البث وRust والتكاملات.
`,
  hi: `
skip=प्रोजेक्ट पर जाएँ
projects=प्रोजेक्ट
about=मेरे बारे में
connect=जुड़ें
developer=स्वतंत्र डेवलपर
location=पेरू · UTC −5
headlineFirst=कोड का
headlineSecond=एक नया 
dimension=आयाम
intro=वेब से डेस्कटॉप तक। मैं ऐसे टूल बनाता हूँ जो विचारों, प्लेटफ़ॉर्म और लोगों को जोड़ते हैं।
explore=प्रोजेक्ट देखें
experiment=प्रयोग 001
form=आकार, रोशनी और कोड
mesh=वायरफ़्रेम
solid=ठोस दृश्य
animate=एनिमेशन चलाएँ
pause=एनिमेशन रोकें
domains=वेब  /  डेस्कटॉप  /  मल्टी-प्लेटफ़ॉर्म
scroll=देखने के लिए स्क्रॉल करें
streaming=लाइव स्ट्रीमिंग
streamingTag=लाइव स्ट्रीमिंग
openSource=ओपन सोर्स
integrations=इंटीग्रेशन
selected=चुनिंदा प्रोजेक्ट
workFirst=विचारों से
workSecond=कोड तक
allRepos=सभी रिपॉज़िटरी
streamCategory=लाइव स्ट्रीमिंग
aiCategory=कृत्रिम बुद्धिमत्ता
audioCategory=ऑडियो और सिस्टम
realtimeCategory=रियल-टाइम कनेक्शन
stars=GitHub पर {count} स्टार
projectTik=TikTok स्ट्रीम के लिए ऑटोमेशन और कॉन्फ़िगरेशन। प्रसारण को अधिक इंटरैक्टिव बनाने वाले टूल।
projectAI=OpenAI के साथ संगत एंडपॉइंट। भाषा मॉडल को दूसरे ऐप्लिकेशन में जोड़ने के लिए एक साझा इंटरफ़ेस।
projectAudio=PipeWire ग्राफ़ पैचबे को Rust में क्रमिक रूप से दोबारा बनाया गया है। ALSA Sequencer के ज़रिए वैकल्पिक MIDI सपोर्ट मिलता है।
projectHook=ब्राउज़र एक्सटेंशन जो TikTok Live, Twitch और Kick के इवेंट कैप्चर करके उन्हें webhook या अलग विंडो में भेजता है।
repository=रिपॉज़िटरी देखें
snapshot=चुनिंदा सार्वजनिक रिपॉज़िटरी · {date}
behind=02 / कोड के पीछे
greeting=नमस्ते, मैं हूँ 
aboutIntro=मुझे प्रोजेक्ट बनाना पसंद है। और किसी विचार को ऐसी चीज़ से जोड़ना भी, जिसे आप इस्तेमाल कर सकें।
aboutBody=मैं पेरू से वेब, डेस्कटॉप और कई प्लेटफ़ॉर्म के लिए डेवलपमेंट करता हूँ। मेरे सार्वजनिक प्रोजेक्ट में स्ट्रीमिंग टूल, इंटीग्रेशन, नेटिव ऐप्लिकेशन और Rust सिस्टम शामिल हैं।
webPractice=वेब और इंटीग्रेशन
desktopPractice=डेस्कटॉप और सिस्टम
livePractice=लाइव अनुभव
liveSkills=स्ट्रीमिंग · इवेंट · ऑटोमेशन
next=03 / अगला कनेक्शन
contactFirst=सब कुछ शुरू होता है
contactSecond=एक 
idea=विचार से।
contactText=मेरा कोड देखें और GitHub पर मुझसे जुड़ें।
github=GitHub पर मुझसे जुड़ें
footer=© 2026  कोड और जिज्ञासा से बनाया गया
backTop=ऊपर जाएँ
language=भाषा
languageChanged=भाषा हिन्दी में बदल दी गई है।
homeLabel=memelser, मुख्य पृष्ठ
navLabel=मुख्य नेविगेशन
sceneLabel=कर्सर के साथ प्रतिक्रिया करने वाली अमूर्त धातु की 3D मूर्ति
controlsLabel=3D दृश्य के नियंत्रण
areasLabel=डेवलपमेंट के क्षेत्र
codeSymbol=कोड का चिह्न
metaTitle=memelser · कोड का एक नया आयाम
metaDescription=memelser / nglmercer का पोर्टफ़ोलियो। पेरू में वेब, डेस्कटॉप और मल्टी-प्लेटफ़ॉर्म डेवलपर। स्ट्रीमिंग, Rust और इंटीग्रेशन प्रोजेक्ट।
`,
};

const preferences: Record<string, string[]> = {
  es: ['Tema', 'Lima', 'Violeta', 'Cian', 'Ámbar', 'Claro', 'Tema cambiado a {theme}.'],
  en: ['Theme', 'Lime', 'Violet', 'Cyan', 'Amber', 'Light', 'Theme changed to {theme}.'],
  pt: ['Tema', 'Lima', 'Violeta', 'Ciano', 'Âmbar', 'Claro', 'Tema alterado para {theme}.'],
  fr: ['Thème', 'Citron vert', 'Violet', 'Cyan', 'Ambre', 'Clair', 'Thème changé : {theme}.'],
  de: ['Design', 'Limette', 'Violett', 'Cyan', 'Bernstein', 'Hell', 'Design auf {theme} geändert.'],
  zh: ['主题', '青柠', '紫罗兰', '青色', '琥珀', '浅色', '主题已切换为{theme}。'],
  ja: ['テーマ', 'ライム', 'バイオレット', 'シアン', 'アンバー', 'ライト', 'テーマを{theme}に変更しました。'],
  ko: ['테마', '라임', '바이올렛', '시안', '앰버', '라이트', '테마가 {theme}(으)로 변경되었습니다.'],
  ar: ['المظهر', 'ليموني', 'بنفسجي', 'سماوي', 'كهرماني', 'فاتح', 'تم تغيير المظهر إلى {theme}.'],
  hi: ['थीम', 'लाइम', 'वायलेट', 'सियान', 'ऐंबर', 'हल्का', 'थीम {theme} में बदल दी गई है।'],
};
const preferenceKeys = ['theme', 'themeLime', 'themeViolet', 'themeCyan', 'themeEmber', 'themeLight', 'themeChanged'];
const tabCopy: Record<string, string[]> = {
  es: [
    'Portafolio',
    'Secciones',
    'Notas técnicas sobre motores, herramientas y bindings nativos, con código real de mis proyectos.',
  ],
  en: [
    'Portfolio',
    'Sections',
    'Technical notes on engines, tooling and native bindings, with real code from my projects.',
  ],
  pt: [
    'Portfólio',
    'Seções',
    'Notas técnicas sobre motores, ferramentas e bindings nativos, com código real dos meus projetos.',
  ],
  fr: [
    'Portfolio',
    'Rubriques',
    'Notes techniques sur les moteurs, les outils et les bindings natifs, avec du vrai code de mes projets.',
  ],
  de: [
    'Portfolio',
    'Bereiche',
    'Technische Notizen zu Engines, Werkzeugen und nativen Bindings – mit echtem Code aus meinen Projekten.',
  ],
  zh: ['作品集', '栏目', '关于引擎、工具和原生绑定的技术笔记，附带我项目中的真实代码。'],
  ja: [
    '作品集',
    'セクション',
    'エンジン、ツール、ネイティブバインディングに関する技術ノート。自分のプロジェクトの実際のコード付き。',
  ],
  ko: ['포트폴리오', '섹션', '엔진, 도구, 네이티브 바인딩에 관한 기술 노트로, 제 프로젝트의 실제 코드를 담았습니다.'],
  ar: ['معرض الأعمال', 'الأقسام', 'ملاحظات تقنية عن المحركات والأدوات والروابط الأصلية، مع شيفرة حقيقية من مشاريعي.'],
  hi: ['पोर्टफ़ोलियो', 'सेक्शन', 'इंजन, टूलिंग और नेटिव बाइंडिंग पर तकनीकी नोट्स, मेरे प्रोजेक्टों के असली कोड के साथ।'],
};

export const translations: Record<string, Record<string, string>> = Object.fromEntries(
  Object.entries(sources).map(([locale, source]) => {
    const entries = source
      .split('\n')
      .filter((line) => line.includes('='))
      .map((line) => {
        const separator = line.indexOf('=');
        return [line.slice(0, separator), line.slice(separator + 1)];
      });
    if (new Set(entries.map(([key]) => key)).size !== entries.length)
      throw new Error(`Duplicate translation key: ${locale}`);
    return [
      locale,
      {
        ...Object.fromEntries(entries),
        ...Object.fromEntries(preferenceKeys.map((key, index) => [key, preferences[locale][index]])),
        ...blogTranslations[locale],
        ...Object.fromEntries(
          ['portfolio', 'sections', 'metaBlogDescription'].map((key, index) => [key, tabCopy[locale][index]]),
        ),
        ...blogUiTranslations[locale],
        ...expandedTranslations[locale],
        ...fluidTranslations[locale],
        ...visualTranslations[locale],
        ...filterTranslations[locale],
        ...cvTranslations[locale],
        ...portfolioTranslations[locale],
      },
    ];
  }),
);
