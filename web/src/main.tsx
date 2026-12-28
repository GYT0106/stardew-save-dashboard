import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initLanguage, isEnglish } from './lib/i18n';
import './styles/theme.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('缺少 #root 容器');
}

// 先确定系统语言再渲染界面，保证首次渲染即为对应语言
void initLanguage().finally(() => {
  const english = isEnglish();
  document.documentElement.lang = english ? 'en' : 'zh-CN';
  document.title = english ? 'Stardew Valley Save Dashboard by GYT0106' : '星露谷存档仪表盘-byGYT0106';
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
