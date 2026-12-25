# ChromaCheck Figma Plugin

Local zero-build Figma plugin that evaluates selected `TEXT` nodes against their
composited parent backgrounds (using Figma's exact font size and weight for
large-text WCAG grading) and also scans solid fills and strokes into a full
palette contrast matrix.

## Use

1. In Figma, open **Plugins > Development > Import plugin from manifest**.
2. Select `figma-plugin/manifest.json`.
3. Select frames, layers, or text nodes.
4. Run ChromaCheck and choose **Scan Selection**.
