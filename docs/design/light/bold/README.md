# Bold and clear: backgrounds

Bold and clear (E) has thick black outlines and hard shadows, but its background was a faint grid on white,
which looked too light next to them. These are five backgrounds with more weight. Each is a few lines on top
of [`../bold.css`](../bold.css); the cards, buttons and text are the same in all of them.

| | Background | File |
|---|---|---|
| E | Faint grid on white (the first version) | none |
| E1 | Strong grid: darker squares, a heavier line every fourth square | [grid.css](grid.css) |
| E2 | Big dots: dark dots on white | [dots.css](dots.css) |
| E3 | Yellow pad: warm yellow paper with a clear grid; the white cards stand out | [yellow.css](yellow.css) |
| E4 | Blue graph paper: pale blue with clear blue squares | [blue.css](blue.css) |
| E5 | Grey grid: cool grey paper with clear squares | [grey.css](grey.css) |

![The goal card on each background](compare-1-goal.webp)

![A step with a photo on each background](compare-2-photo.webp)

![A missed question on each background](compare-3-quiz.webp)

Rendered with `node ../tools/designs.cjs <lesson.html> <out dir> bold bold-yellow=bold+bold/yellow ...`.
