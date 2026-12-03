# Logo and banner prompts (owner instruction 2026-12-04)

Every shop onboarding hands the owner two complete, copy-ready English prompts (logo, then banner) to paste into ChatGPT,
built from the shop's DNA. `etsy-image-studio` uses the same prompts when it generates the images itself.
Show each prompt in full in its own code block, never as a patch to an earlier one.

## 1. Fill the placeholders from the DNA first

Read `data/shops/<account>/shop-dna.json`. No placeholder may be left in the delivered prompt. A missing value is asked, never invented.

| Placeholder | Source |
|---|---|
| `{SHOP_NAME}` | `shop_name`, or the new name the owner chose (exact spelling and capitals) |
| `{SELLS}` | `identity.niche_primary`, `identity.product_types` |
| `{BUYER}` | `audience.primary_buyer`, `audience.occasions` |
| `{STYLE}` | `brand.aesthetic_styles`, `brand.voice`, `brand.visual_notes` |
| `{COLORS}` | `brand.color_scheme`; if absent, pick 4 hex colors that fit `{STYLE}` and save them there |
| `{FONT}` | `brand.logo_font_direction`; if absent, pick one and save it |
| `{TAGLINE}` | `brand.tagline` |
| `{MARK}` | one original symbol or mascot that shows `{SELLS}` at a glance |
| `{DESCRIPTOR}` | 2-3 words under the name saying what is sold |
| `{AVOID}` | `identity.never_sell`, `brand.avoid_words` |

## 2. Design principles (apply, and adjust the prompt to the niche)

- **Logo:** represents what the shop sells; one mark plus the name; flat or very soft shading; balanced; readable at icon size and
  safe when corners are cropped; at most 4 colors; square, 500x500 px or larger.
- **Banner:** built in layers like a designer's composition: base gradient or texture, faded reference collage (15-30% opacity,
  slight blur), mid layer (50-70% opacity), sharp hero layer with soft shadows, logo and tagline panel, light accents.
- **Techniques to name:** visual hierarchy, focal point, balance, depth by size/blur/opacity, feathered blending, consistent light
  direction and color grade, rule of thirds, contrast behind text, edge-to-edge fill with breathing room only around logo and text.
- **Reference images are mandatory for a banner.** Ask for the logo plus 4-8 product references before the banner prompt is used;
  never generate a banner from text alone. Only the owner's own photos, or supplier photos they may use.

## 3. Logo prompt

```text
Design a highly professional logo for my Etsy shop "{SHOP_NAME}". The shop sells {SELLS} for {BUYER}. The logo must show at a glance what the shop sells and look like the work of a professional brand designer.

CONCEPT: {MARK}. Below it, the shop name "{SHOP_NAME}" in {FONT}. Under the name, small spaced text: "{DESCRIPTOR}".
STYLE: {STYLE}. Clean vector look, balanced composition, clear hierarchy, strong contrast. Not clip art, not a 3D render, not a mockup.
COLORS (only these): {COLORS}.
FORMAT: square 1:1, centered, comfortable padding so nothing is cut when cropped, readable at very small size.
RULES: spell "{SHOP_NAME}" and "{DESCRIPTOR}" exactly. No other text. No watermark. No existing or look-alike brands or characters. Avoid: {AVOID}.
```

## 4. Banner prompt

```text
Create a professional Etsy shop banner for "{SHOP_NAME}", a shop that sells {SELLS} for {BUYER}. Style: {STYLE}. I have attached my logo and product reference images. You must build the banner from these attached images.

SIZE
Very wide banner, aspect ratio 4:1 (3360 x 840 px). If you cannot output 4:1, make the widest image you can and keep all important content inside a central 4:1 strip so I can crop top and bottom.

HOW TO USE THE REFERENCE IMAGES (very important)
Check each image and treat it by type.
A) LIFESTYLE image (product worn, carried, held, hanging on a bag, placed on a sofa, bed, desk etc.): show it the SAME way. Keep the person, hand, pose, bag, outfit, furniture and how the product is held or placed. Do not cut the product out of the scene or move it elsewhere. Do not change faces, hands or bodies. Use it as a photo panel blended with soft feathered edges; you may crop or extend the background, never cut the product.
B) PLAIN product image (product on a white or simple background): take ONLY the product, cut it out cleanly, ignore the background and every other object, then add a new soft shadow with matching light.
For all images: keep every product exactly as it is (shape, colors, texture, details, attached parts, proportions). Do not redraw, restyle, merge or invent products or scenes. Remove only unwanted text, price tags, watermarks and logos. If part of a product is hidden, do not invent it.

LAYOUT (layered composition)
Layer 1 (base): soft gradient or subtle texture in the brand colors.
Layer 2 (background): reference images enlarged and overlapping, 15-30% opacity, slight blur, edge to edge.
Layer 3 (depth): product images at medium size, 50-70% opacity, partly overlapping.
Layer 4 (hero): the best 3 to 5 images, sharp, full opacity, soft realistic shadows or feathered blending, balanced left and right.
Layer 5 (brand): my attached logo, large and clear, on a soft glow or rounded panel, with the tagline "{TAGLINE}" under it.
Finishing: a few small accents that fit the style, used lightly.

DESIGN QUALITY
Clear hierarchy (logo first, products second), consistent light direction and color grade, depth through size, blur and opacity, strong contrast behind text. Fill the full canvas with no empty areas, but keep breathing room around logo and tagline. Nothing covers faces, hands, hero products, logo or text. A premium, cohesive design, not a random collage.

COLORS
Design elements: {COLORS}. Product and photo colors stay natural.

RULES
Use my logo exactly as attached. Spell all text exactly. No other text, no prices, no watermark, no brand names or licensed characters. Avoid: {AVOID}.
```

## 5. After the owner returns the images

Open them with Read, check spelling, logo unchanged, products true to the references, hands and faces, crop safety and size
(`image-generation-guide.md`). Save to `data/shops/<account>/brand/` and keep the delivered prompts in
`shop-kit/logo-brief.md` and `shop-kit/banner-brief.md`.
