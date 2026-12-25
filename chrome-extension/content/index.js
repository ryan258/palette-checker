import './dom-utils.js';
import { extractColors, extractElementPairs } from './extraction.js';
import './picker.js';
import { initColorBlindnessFilters } from './simulation.js';
import { auditFocusIndicators } from './focus-audit.js';
import './theme-audit.js';
import './mutation.js';
import './message-handler.js';

globalThis.__chromacheckContent = {
  extractElementPairs,
  extractColors,
  auditFocusIndicators,
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initColorBlindnessFilters, {
    once: true,
  });
} else {
  initColorBlindnessFilters();
}
