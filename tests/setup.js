// The tests check the German texts unless a test says otherwise.
import { beforeEach } from 'vitest';
import { setLang } from '../src/core/i18n.js';

setLang('de');
beforeEach(() => { setLang('de'); });
