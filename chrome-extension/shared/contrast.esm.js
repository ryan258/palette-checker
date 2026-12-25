/**
 * ES module wrapper for shared/contrast.js.
 *
 * contrast.js deliberately avoids ES module syntax so it can also be consumed
 * via importScripts (Web Workers) and plain <script> tags (sidebar, devtools).
 * This file re-exports the symbols that popup/ modules import as named ES
 * module exports so that they can use standard `import { ... } from`
 * statements instead of relying on implicit globals.
 */

/* eslint-disable no-unused-vars -- re-exports only */

// Re-export contrast.js symbols as dynamic ES module function wrappers.
// By delegating to globalThis.* at call time (rather than snapshotting globalThis
// properties at module evaluation time), exports dynamically resolve regardless
// of module evaluation timing.

export function buildCombinationsData(...args) { return globalThis.buildCombinationsData(...args); }
export function buildIssuesData(...args) { return globalThis.buildIssuesData(...args); }
export function calcAPCA(...args) { return globalThis.calcAPCA(...args); }
export function formatAPCAScore(...args) { return globalThis.formatAPCAScore(...args); }
export function formatContrastRatio(...args) { return globalThis.formatContrastRatio(...args); }
export function getAPCAComplianceLevel(...args) { return globalThis.getAPCAComplianceLevel(...args); }
export function getAPCAPolarity(...args) { return globalThis.getAPCAPolarity(...args); }
export function getAPCARecommendationDetails(...args) { return globalThis.getAPCARecommendationDetails(...args); }
export function getContextualComplianceLevel(...args) { return globalThis.getContextualComplianceLevel(...args); }
export function getContrastRatio(...args) { return globalThis.getContrastRatio(...args); }
export function getIssueSuccessCriterion(...args) { return globalThis.getIssueSuccessCriterion(...args); }
export function getRelativeLuminance(...args) { return globalThis.getRelativeLuminance(...args); }
export function getScoreTone(...args) { return globalThis.getScoreTone(...args); }
export function getStatusBadgeClass(...args) { return globalThis.getStatusBadgeClass(...args); }
export function getSuggestedFixes(...args) { return globalThis.getSuggestedFixes(...args); }
