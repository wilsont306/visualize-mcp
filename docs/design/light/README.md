# Light looks: six choices

Six light, easy-to-read looks for the lesson page. Each is a short set of style overrides (the `.css` files here)
on top of the page as it is in 0.3.2. Nothing else changes: the same layout, step bar, buttons and colours for
right and "not yet". They are shown on a real lesson (the Rubik's Cube white cross) at phone width, 640 px.

| | Look | What changes |
|---|---|---|
| A | **Paper** (now) | Warm white squared paper, blue buttons. What the page looks like today. |
| B | **Graph paper** ([graph.css](graph.css)) | Cool white with blue squares and a heavier line every fifth. Navy text, flat cards, square corners. |
| C | **Big and calm** ([dots.css](dots.css)) | The largest text (19 px) and the most room. Dotted paper, green buttons, round cards, pill buttons, bigger step chips. |
| D | **Index cards** ([ruled.css](ruled.css)) | Cream paper with ruled lines. Each step is an index card with a red line under its heading. Indigo buttons. |
| E | **Bold and clear** ([bold.css](bold.css)) | The most contrast: black text, thick black outlines with a hard shadow, black buttons, bigger text. Five backgrounds for it are in [bold/](bold/README.md). |
| F | **Book** ([book.css](book.css)) | Reading text in a serif, like a printed book; buttons and labels stay plain. Warm paper, brown ink, rust buttons. |

Every look keeps text at 4.5:1 or more against its background, and white text on every button colour is 5.3:1 or more.

## The goal card

![The goal card in each look](compare-1-goal.webp)

## A step with a photo

![A step with a photo in each look](compare-2-photo.webp)

## A missed question

![A missed question in each look](compare-3-quiz.webp)

## Notes

- Book's serif is Charter where it is installed (macOS), Sitka Text on Windows, and Georgia otherwise. The
  screenshots use Bitstream Charter.
- The looks chosen would become choices under **Look** in the page's settings, next to Paper, Dark and Auto, each
  with a matching dark version.
- To render them again: build a lesson page, then
  `PHOTO=<any image> node docs/design/light/tools/designs.cjs <lesson.html> <out dir> paper graph dots ruled bold book`
  and `node docs/design/light/tools/sheet.cjs <out dir> <out.png> 1-goal "paper:A · Paper" ...`.
