import { createApp } from 'vue';
import App from './App.vue';
import { i18n } from './i18n';
import { router } from './router';
import './themes.css';
import './base.css';
import './sections.css';
import './chrome.css';
import './preferences.css';
import './responsive.css';
import './portrait.css';
import './landing.css';
import './contributions.css';
import './explorer.css';
import './explorer-detail.css';
import './about.css';
import './pickers.css';
import './project-controls.css';
import './landing-overrides.css';
import './showcase.css';
import './blog.css';
import './motion.css';

createApp(App).use(router).use(i18n).mount('#app');

// Fade out the inline splash once the app has rendered its first frame.
requestAnimationFrame(() => {
  const loader = document.getElementById('app-loader');
  if (!loader) return;
  loader.classList.add('done');
  setTimeout(() => loader.remove(), 350);
});
