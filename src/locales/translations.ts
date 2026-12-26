import { workTranslations } from './work-translations';
import { filterTranslations } from './filter-translations';
import { cvTranslations } from './cv-translations';
import { visualTranslations } from './visual-translations';
import { fluidTranslations } from './fluid-translations';
import { expandedTranslations } from './expanded-translations';
import { blogTranslations } from './blog-translations';
import { blogUiTranslations } from './blog-ui-translations';
import { portfolioTranslations } from './portfolio-translations';
import { cosmosTranslations } from './cosmos-translations';
import { messages as ar } from './base/ar';
import { messages as de } from './base/de';
import { messages as en } from './base/en';
import { messages as es } from './base/es';
import { messages as fr } from './base/fr';
import { messages as hi } from './base/hi';
import { messages as ja } from './base/ja';
import { messages as ko } from './base/ko';
import { messages as pt } from './base/pt';
import { messages as zh } from './base/zh';
// Keep each locale complete. Repository names and technology names are proper nouns.
const sources = { es, en, pt, fr, de, zh, ja, ko, ar, hi };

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
        ...cosmosTranslations[locale],
        ...visualTranslations[locale],
        ...filterTranslations[locale],
        ...cvTranslations[locale],
        ...portfolioTranslations[locale],
        ...workTranslations[locale],
      },
    ];
  }),
);
