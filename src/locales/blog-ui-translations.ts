const keys = ['home', 'readArticle', 'backBlog', 'relatedProject'];
const copy = {
  es: ['Inicio', 'Leer artículo', 'Volver al blog', 'Proyecto relacionado'],
  en: ['Home', 'Read article', 'Back to blog', 'Related project'],
  pt: ['Início', 'Ler artigo', 'Voltar ao blog', 'Projeto relacionado'],
  fr: ['Accueil', 'Lire l’article', 'Retour au blog', 'Projet associé'],
  de: ['Start', 'Artikel lesen', 'Zurück zum Blog', 'Zugehöriges Projekt'],
  zh: ['首页', '阅读文章', '返回博客', '相关项目'],
  ja: ['ホーム', '記事を読む', 'ブログに戻る', '関連プロジェクト'],
  ko: ['홈', '글 읽기', '블로그로 돌아가기', '관련 프로젝트'],
  ar: ['الرئيسية', 'قراءة المقال', 'العودة إلى المدونة', 'المشروع المرتبط'],
  hi: ['होम', 'लेख पढ़ें', 'ब्लॉग पर वापस जाएँ', 'संबंधित प्रोजेक्ट'],
};
export const blogUiTranslations = Object.fromEntries(
  Object.entries(copy).map(([locale, values]) => {
    if (values.length !== keys.length) throw new Error(`Incomplete blog UI: ${locale}`);
    return [locale, Object.fromEntries(keys.map((key, index) => [key, values[index]]))];
  }),
);
