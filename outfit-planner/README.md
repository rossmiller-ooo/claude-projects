# Outfit planner

A private closet app, made for a phone. It suggests outfits for the day, plans trips and builds the packing list from what is in the closet.

It runs as a Claude artifact. Clothes, outfits, trips and photos are stored with the artifact, not in this repository.

## Files

- `index.html`: the page frame
- `style.css`: layout and colors, light and dark
- `logic.js`: rules with no page or storage code (reading lists, guessing types and status, packing lists, dates)
- `wardrobe.js`: standard pieces (hats, coats, knits, bags and so on) a new photo can be matched to
- `figure.js`: the cartoon that wears a full outfit, dressed in the same drawings
- `garments.js`: the drawings of clothes and shoes, and the list of details (plaids, pockets, shoe shapes) Claude can use to draw a new piece from a picture. Drawings show everywhere; a real photo shows only on the piece's own page
  - A piece added with a photo gets its own drawing: `redraw` marks it as waiting, Claude draws it from the photo and compares the two, and the layers are kept in the item's `draw`. Until then, or if that fails, the standard drawing shows.
- `app.js`: storage, Claude requests, screens and actions

## Data

| Path | Holds |
| --- | --- |
| `items/{id}` | one piece of clothing |
| `days/{date}` | the outfit chosen for a day |
| `ideas/{date}` | suggested outfits for a day; `past` holds the ones that were replaced |
| `faves/{key}` | starred outfits, keyed by their pieces. Half the time a new set of ideas brings one back |
| `shop/{id}` | shopping list: a piece to replace and what was found |
| `trash/{id}` | anything deleted, kept until the donation bin is emptied |
| `trips/{id}` | dates, daily outfits, extras and what is packed |
| `prefs/main` | home city, sizes and style notes |

The artifact declares `db` (owner only), `assets` (photos) and `sample` (Claude, with images and web search).

`.seed/` holds personal closet data and test scripts. It is ignored by git and should stay that way.

The bottom bar has four tabs. Every piece has a size menu that fits its type (letters, waist and length, shoe sizes and so on), saved in `size`, and a quantity in `qty`. The closet shows both under the name; notes stay on the piece's own page. Closet shows what can be worn or is on order. The box icon at its top opens the donation bin. Shopping list holds pieces to replace and new things to buy. Removing a piece asks why and whether it needs replacing. If it does, it goes on the shopping list and the same one is searched for at once; the piece itself can stay in the closet until then. Get an opinion takes a picture of something you might buy and says whether it works with the closet, with two or three outfits. It is kept only while the page is open, unless you add the piece to the list.
