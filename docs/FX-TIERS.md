# Adaptive FX tiers

The active quality level is stored on the document root as `data-fx="full|mid|lite"`.
The root attribute is set before hydration; components and CSS read the same value.
The separate `data-glass="off"` preference overrides all glass filters and lens effects.

## Tier budget

| Token / feature | `full` | `mid` | `lite` |
| --- | ---: | ---: | ---: |
| Panel/card surfaces | flat (no backdrop blur) | flat | flat |
| Material blur token | 14px | 5px | 0px |
| SVG lens activation | dock only | off | off |
| Glass saturation | 150% | 115% | 100% |
| Top navigation frost | 12px blur | none | none |
| Dock blur token | 0px; use the SVG lens instead | 2px | 0px |
| Mini-player blur token | 2px | 1px | 0px |
| Mesh filter | 58px blur / 145% saturation | 28px blur / 125% saturation | off |
| Mesh accent filter | 64px blur | 30px blur | off |
| Ambient-art filter | 68px blur / 150% saturation | 32px blur / 125% saturation | off |
| Panel shadow | theme shadow | compact 4px shadow | none |
| Bevel | full inset bevel | single subtle inset | none |
| SVG `muis-lens` | dock only | off | off |
| Home scene | full 3D scene | one 3D plane | static gradient |
| CSS backdrop surfaces (budget) | 3 | 2 | 0 |

The CSS backdrop budget is assigned to:
- **Full:** dock lens, mini-player, top navigation frost.
- **Mid:** dock and mini-player.
- **Lite:** none.

Cards, panels, generic glass utilities, glass buttons, toast surfaces, PWA scrims, and popup fallbacks are flat. Open popovers use the shared WebGL glass engine rather than adding another CSS backdrop blur.

## Automatic detection

The inline root script runs before hydration and starts from `lite`.

- **Full:** `hardwareConcurrency > 4`, `deviceMemory > 4` when the API exists, fine pointer, no `saveData`, and no reduced-motion preference.
- **Mid:** fine pointer, no `saveData`, no reduced-motion preference, and `hardwareConcurrency > 2`, when the full test fails.
- **Lite:** all other cases, including unknown/low hardware, coarse pointer, data saver, or reduced motion.

If `deviceMemory` is unavailable, the full-tier test does not reject the device on that basis alone. Unknown CPU capability remains lite.

## Manual override

For a temporary DevTools override:

```js
document.documentElement.dataset.fx = "lite"; // "mid" or "full"
window.dispatchEvent(new Event("muis:fx-tier-change"));
```

The same `data-fx` attribute drives the scene, pointer light, glass tokens, and root-level lazy mounts. Restore automatic selection with a page reload. The `data-glass="off"` preference remains authoritative over the tier.

## Home scene implementation

- **Full:** the original 3D scene remains, with one animated scene layer. Its geometry contains 72 ring segments, 24 crystal faces, and 3 orbit nodes, plus structural wrappers. The scene subtree unmounts when its hero leaves the viewport.
- **Mid:** one low-complexity 3D plane; no per-piece rotation.
- **Lite:** no 3D scene or scroll transform; a static gradient treatment.
- The previous chain of roughly ten pose-derived MotionValues is reduced to one transform MotionValue exposed as `--scene-transform`, plus one opacity MotionValue. The remaining `requestAnimationFrame` work in `CrystalScene` is resize measurement, not a scroll sampler. No persistent `will-change` hint is applied.

## Glass engine decision

- The in-repo liquid-glass engine owns one shared WebGL2 context and a set of registered views. Its frame loop wakes for dirty/moving views and skips views outside the viewport; it is not one independent RAF loop per button.
- Glisse remains the implementation for the two persistent chrome surfaces: the tab bar and mini-player. Its internal package source is external to this repository, so per-instance GPU cost cannot be quantified from source alone.
- Liquid-glass popup content is mounted only while its menu/popover is open. Nested transport, download, queue, and timer controls are flat tinted/filled buttons rather than separate glass surfaces.
- The SVG `muis-lens` filter is enabled only on the dock in full tier. The popup fallback is solid and has no backdrop blur.

## Runtime verification

The following snippet counts elements whose computed style actually has a backdrop filter. Run it in DevTools after the target route has settled:

```js
[...document.querySelectorAll("*")].filter((element) => {
  const style = getComputedStyle(element);
  return style.backdropFilter !== "none" ||
    style.getPropertyValue("-webkit-backdrop-filter") !== "none";
}).length;
```

The table above is the authored CSS budget, not a claim that browser compositor layers or FPS have been measured. A browser run is still required to validate the actual element count, compositor layer count, 6x CPU scroll performance, React Profiler commits, and CLS.
