import './index.css';
import {AppController} from './ui/appController.ts';
import {initKofiSystem} from './ui/kofi.ts';
import {registerServiceWorker} from './ui/pwa.ts';
import {applyTheme, getInitialTheme} from './ui/theme.ts';

applyTheme(getInitialTheme(), false);
registerServiceWorker();
initKofiSystem();

const rootEl = document.getElementById('root');
if (rootEl) {
  const app = new AppController(rootEl);
  void app.init();
}
