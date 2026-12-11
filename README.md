# Gradient Descent Playground — A, B, C

Three deterministic loss landscapes with a shared optimizer and compact, surface-specific guided experiments.

## Files
- `index.html`: page layout, two dropdown selectors, sliders, buttons, statistics.
- `style.css`: square-edged, monospace styling and responsive layout.
- `script.js`: loss functions, gradients, contours, GD/momentum, selectors and presets.

Open `index.html` locally, or publish the folder via GitHub Pages.

## Guided experiments
Select a surface, then switch to **Guided experiments**. The experiment dropdown only shows scenarios for that surface. Pick a variant to load its alpha and beta; then use **Run**, **Step once**, or **To result**. To result applies exactly the same step updates but draws the final path without waiting for each animation frame.

- **A / Round Bowl**: momentum helps at alpha=1.95; momentum can slow alpha=0.20; a large step alpha=2.10 diverges under GD.
- **B / Narrow Valley**: zig-zag at alpha=0.24, beta=0 vs smoother momentum beta=0.30.
- **C / Irregular Ripples**: alpha=0.85 with beta=0.30/0.85 (local/global); alpha=1.40 with beta=0.40/0.70/0.95 (right local/global/left local).

The irregular surface uses a **fixed analytic function**, not random noise on each run. The unique global minimum is (0,0). Displayed loss `0` means the numerical value is at or below 1e-6, not mathematically exactly zero. A stationary local minimum can have a higher loss.

The blog text now explains all three surfaces and their guided experiments. The loss display is rounded to zero only at or below 1e-6; a nearly stationary point with higher loss may be a local minimum.
