# Tallfind data audit

Every change made to the store data in this run, with where each new value came from. Checked on 31 December 2026 (UTC).

- Originals, untouched: `data-backup/men.json` and `data-backup/women.json`.
- New file: `data/stores.json`, one record per retailer. A retailer in both directories keeps separate details under `men` and `women`.
- Counts are unchanged: 58 men's listings, 55 women's listings, 97 retailers. No store was removed.
- Of 113 listings, 5 are `verified`, 16 are `needs review`, and 92 are `unverified`.

## What the status words mean

- **verified**: every size shown on the card was read on the retailer's own page in this run. Only these show "Last verified December 2026".
- **needs review**: the retailer's page was read and something on file did not match or could not be found. Values stated plainly on the page were corrected; the rest were left as they were and are listed below. No date is shown.
- **unverified**: not checked in this run. Values are the ones already on file, reformatted only.

Two things to know about the checks. They were done through a page-reading tool, not by a person in a browser, and a few quotes came from a search engine's excerpt of the retailer's own page where the page itself refused the request; those cases are named in the review list. Only 23 listings were checked: the four stores named in the brief and the tall-only brands. The remaining listings were not reached in this run and stay `unverified`.

## Changes from checking retailer pages

| Store | Directory | Field | Old value | New value | Source URL | What the page says |
|---|---|---|---|---|---|---|
| 2Tall | men | waist | 28–40″ | 28–42″ | https://us.2tall.com/pages/size-guide | "Waist Size 28 30 32 34 36 38 40 42" |
| 2Tall | men | inseams | — | 34, 36, 38, 40 | https://us.2tall.com/pages/size-guides | "and finally a 40 inch inside leg for tall guys from 6'11" to over 7 foot" |
| 2Tall | men | inseamMin | — | 34 | https://us.2tall.com/pages/size-guides | "34, 36, 38 and 40 inch inside legs listed" |
| Adidas | men | tops | Tall XS–5XL | Tall S–4XL | https://www.adidas.com/us/help/size_charts/men-shirts_tops | "Product label \| S Tall \| M Tall \| L Tall \| XL Tall \| 2XL Tall \| 3XL Tall \| 4XL Tall" |
| Adidas | men | bottoms | Tall L–5XL / Tall² L–2XL | Tall S–4XL | https://www.adidas.com/us/help/size_charts/men-pants_shorts | "Product label \| S Tall \| M Tall \| L Tall \| XL Tall \| 2XL Tall \| 3XL Tall \| 4XL Tall" |
| Adidas | men | inseamMin | — | 34 | https://www.adidas.com/us/help/size_charts/men-pants_shorts | "Inseam \| 34" \| 34" \| 34 1/2" \| 34 1/2" \| 34 1/2" \| 34" \| 34"" |
| Adidas | men | inseamMax | — | 34.5 | https://www.adidas.com/us/help/size_charts/men-pants_shorts | "Inseam \| 34" \| 34" \| 34 1/2" \| 34 1/2" \| 34 1/2" \| 34" \| 34"" |
| Adidas | men | collectionUrl | — | https://www.adidas.com/us/men-tall | https://www.adidas.com/us/men-tall | "Our men's tall apparel is designed with men 6'0" and taller in mind." |
| American Tall | men | waist | 28–40″ | 28–42″ | https://americantall.com/pages/faqs | "We size all our pants by waist and inseam length ranging from waist size 28" - 42" and inseam length 34" - 40"" |
| American Tall | men | inseamMin | — | 34 | https://americantall.com/pages/faqs | "ranging from waist size 28" - 42" and inseam length 34" - 40"" |
| Bobby Love | men | inseams | — | 34, 36, 38 | https://bobby-love.com/pages/size-chart | "Inseam(in) 34 36 34 36 38 34 36 38 34 36 38 34 36 38 34 36 38" |
| Bobby Love | men | inseamMin | — | 34 | https://bobby-love.com/pages/size-chart | "Inseam(in) 34 36 34 36 38 …" |
| HaveItTall | men | tops | Tall S–3XL | Tall S–6XL / Extra Tall S–3XL | https://haveittall.com/pages/mens-tall-t-shirt-fit-guide | "3XL 28 35 37½ 4XL 30 36 Not offered 5XL 32 37 Not offered 6XL 34 38 Not offered" |
| Alloy | women | inseams | — | 35, 37 | https://www.alloyapparel.com/pages/about | "We have inseams available in 35 and 37 inches and a size range from XS-XXL and 2-20." |
| Alloy | women | inseamMin | — | 35 | https://www.alloyapparel.com/pages/about | "We have inseams available in 35 and 37 inches" |
| Alloy | women | inseamMax | — | 37 | https://www.alloyapparel.com/pages/about | "We have inseams available in 35 and 37 inches" |
| Miss G & Me | women | note | Australian brand. 100% female-led, all garments made in Australia. | Australian brand. 100% female-led; garments made in Australia and overseas. | https://www.missgandme.com.au/post/miss-g-and-me-frequently-asked-questions | "Our garments are crafted in Australia and overseas" |
| Amalli Talli | women | inseamMin | — | 32 | https://amallitalli.com/pages/size-chart | "We start at a 32" inseam and go all the way up to 38" inseam lengths." |
| Long Tall Sally | women | inseamMax | — | 38 | https://www.longtallsally.com/ | "clothes for tall women in UK sizes 8-24 and leg lengths up to 38"." |
| Marcella NYC | women | classification | Tall-Only | Tall Section | https://marcellanyc.com/products/petite-georgia-pants | "Petite sizing is best suited for heights 5’4“ and below." |
| Marcella NYC | women | collectionUrl | — | https://www.marcellanyc.com/collections/tall-friendly | https://www.marcellanyc.com/collections/tall-friendly | "Shop Tall Women's Clothing at Marcella." |
| YEMZI | women | inseamMin | — | 34 | https://yemzi.com/en-us/pages/faq | "including 34 - 40” inseam options and our signature longer sleeves across all styles" |
| YEMZI | women | inseamMax | 38 | 40 | https://yemzi.com/en-us/pages/faq | "including 34 - 40” inseam options and our signature longer sleeves across all styles" |

## Every listing

"Parsed from existing data" means the value was only moved or reformatted from what was already on file. Nothing was filled in from memory.

| Store | Directory | What changed (old → new) | Source | Status |
|---|---|---|---|---|
| 2Tall | men | waist text: 28"–40" → waist 28–40″<br>waist: 28–40″ → 28–42″ (retailer page)<br>inseams: — → 34, 36, 38, 40 (retailer page)<br>inseamMin: — → 34 (retailer page)<br>Check: Tops (MT–3XLT, MXT–3XLXT), 40″ longest inseam and tall-only all confirmed; waist corrected from the size guide. | https://us.2tall.com/pages/size-guide<br>https://us.2tall.com/pages/size-guides<br>parsed from existing data | verified |
| Abercrombie & Fitch | men | waist text: 28"–40" → waist 28–40″ | parsed from existing data | unverified |
| Abercrombie & Fitch | women | tops: Tall - M–2XL → Tall M–2XL<br>bottoms text: Long/Extra Long - Waist 23"–37" → namedLengths ['Long', 'Extra Long']; waist 23–37″<br>url: men https://www.abercrombie.com/shop/us / women https://www.abercrombie.com → shared url https://www.abercrombie.com; men's link kept as https://www.abercrombie.com/shop/us (merged records) | parsed from existing data | unverified |
| Above The Crowd | women | tops: Varies → empty<br>bottoms text: Varies → empty (no value stated)<br>tops: Varies → empty (no value stated)<br>bottoms text: Varies → empty (no value stated) | parsed from existing data | unverified |
| Adidas | men | note: Limited tall selection as of Sept 2024 → Limited tall selection (stale date wording removed; meaning kept)<br>waist text: Tall L–5XL / Tall² L–2XL → bottoms Tall L–5XL / Tall² L–2XL<br>inseam text: Not listed → empty (no value stated)<br>tops: Tall XS–5XL → Tall S–4XL (retailer page)<br>bottoms: Tall L–5XL / Tall² L–2XL → Tall S–4XL (retailer page)<br>inseamMin: — → 34 (retailer page)<br>inseamMax: — → 34.5 (retailer page)<br>collectionUrl: — → https://www.adidas.com/us/men-tall (retailer page)<br>Check: Size ranges and tall inseam taken from the US size charts. | https://www.adidas.com/us/help/size_charts/men-pants_shorts<br>https://www.adidas.com/us/help/size_charts/men-shirts_tops<br>https://www.adidas.com/us/men-tall<br>parsed from existing data | needs review |
| Alloy | women | bottoms text: 2–20 → womensSizes 2–20<br>inseams: — → 35, 37 (retailer page)<br>inseamMin: — → 35 (retailer page)<br>inseamMax: — → 37 (retailer page)<br>Check: Tops XS–2XL, sizes 2–20 and tall-only confirmed; inseams added. | https://www.alloyapparel.com/pages/about<br>parsed from existing data | verified |
| Allta Clothing | women | tops: Varies → empty<br>tops: Varies → empty (no value stated) | parsed from existing data | unverified |
| Amalli Talli | women | bottoms text: Sizes 27–36 (brand-specific), 38" inseam → womensSizes 27–36 (brand-specific); inseamMax 38<br>inseamMin: — → 32 (retailer page)<br>Check: 38″ longest inseam and tall-only confirmed; shortest inseam added. | https://amallitalli.com/pages/size-chart<br>parsed from existing data | needs review |
| American Eagle | men | waist text: 32"–38" (Tall S–XL) → waist 32–38″; bottoms Tall S–XL | parsed from existing data | unverified |
| American Eagle | women | tops: N/A → empty<br>bottoms text: Long 000–20, S–XL / X-Long 0–14 → womensSizes Long 000–20, S–XL / X-Long 0–14; namedLengths ['Long', 'X-Long'] | parsed from existing data | unverified |
| American Tall | men | waist text: 28"–40" → waist 28–40″<br>waist: 28–40″ → 28–42″ (retailer page)<br>inseamMin: — → 34 (retailer page)<br>Check: Lengths, 40″ longest inseam and tall-only confirmed; waist corrected. | https://americantall.com/pages/faqs<br>parsed from existing data | needs review |
| American Tall | women | bottoms text: XS–2XL (sizes 2–36) → womensSizes XS–2XL (sizes 2–36)<br>Check: Tops XS–2XL and tall-only confirmed. | https://americantall.com/pages/size-chart-plain-text<br>parsed from existing data | needs review |
| Ann Taylor | women | bottoms text: 0–18 → womensSizes 0–18 | parsed from existing data | unverified |
| Anthropologie | women | tops: Tall - XS–XL → Tall XS–XL | parsed from existing data | unverified |
| Ariat | men | waist text: 28"–50" → waist 28–50″ | parsed from existing data | unverified |
| Ariat | women | tops: N/A → empty<br>bottoms text: Long / X-Long → namedLengths ['Long', 'X-Long'] | parsed from existing data | unverified |
| Ashley Stewart | women | bottoms text: 10–34/36, inseams up to 36" → womensSizes 10–34/36; inseamMax 36 | parsed from existing data | unverified |
| Asket | men | waist text: Long - Waist 28"–38" → waist 28–38″<br>inseam text: Not specified → empty (no value stated) | parsed from existing data | unverified |
| ASOS | women | bottoms text: 0–16 → womensSizes 0–16 | parsed from existing data | unverified |
| Athleta | women | bottoms text: 0–18 → womensSizes 0–18 | parsed from existing data | unverified |
| Banana Republic | men | waist text: Tall - M–XXL → bottoms Tall M–XXL<br>inseam text: Not specified → empty (no value stated) | parsed from existing data | unverified |
| Banana Republic | women | bottoms text: 2–20 → womensSizes 2–20 | parsed from existing data | unverified |
| Baseballism | men | classification: Tall Section → Runs Long<br>tops: Longer-cut tees → empty (description, not a size range; the note already says it)<br>inseam text: N/A (shorts only) → empty (no value stated)<br>Check: Site has no tall label, as the note says. | https://www.baseballism.com/pages/size-guide<br>parsed from existing data | needs review |
| Bobby Love | men | waist text: 30"–40" (S–4XL) → waist 30–40″; bottoms S–4XL<br>inseams: — → 34, 36, 38 (retailer page)<br>inseamMin: — → 34 (retailer page)<br>Check: Tops S–3XL, 38″ longest inseam and tall-only confirmed. | https://bobby-love.com/pages/size-chart<br>parsed from existing data | needs review |
| Bonobos | men | waist text: 30"–40" (Long M–XXL) → waist 30–40″; bottoms Long M–XXL | parsed from existing data | unverified |
| Buckle | women | tops: N/A → empty<br>bottoms text: 35" and 37" inseams on select jeans → inseams [35, 37]; inseamMin 35; inseamMax 37 | parsed from existing data | unverified |
| Carhartt | men | waist text: Tall - S–4XL → bottoms Tall S–4XL<br>inseam text: Not specified → empty (no value stated) | parsed from existing data | unverified |
| Chelbe Fashions | women | tops: Varies → empty<br>bottoms text: Extended inseams → empty (description only; the note already says it)<br>tops: Varies → empty (no value stated) | parsed from existing data | unverified |
| Columbia | men | waist text: 36"–57" (Tall LT–5XLT) → waist 36–57″; bottoms Tall LT–5XLT<br>inseam text: Not specified → empty (no value stated) | parsed from existing data | unverified |
| Cutter & Buck | men | inseam text: 36" (Tall) → inseamMax 36 | parsed from existing data | unverified |
| DiMiLOC | women | tops: Varies → empty<br>bottoms text: Varies → empty (no value stated)<br>tops: Varies → empty (no value stated)<br>bottoms text: Varies → empty (no value stated) | parsed from existing data | unverified |
| Dorothy Perkins | women | tops: Tall range → empty<br>bottoms text: Tall range → empty (no value stated)<br>tops: Tall range → empty (no value stated)<br>bottoms text: Tall range → empty (no value stated) | parsed from existing data | unverified |
| Doubs Clothing | men | waist text: 30"–42" → waist 30–42″<br>Check: Not verified: no access. Site shows a Shopify password page ("Opening soon") at https://www.doubsclothing.com/password. | parsed from existing data | unverified |
| Dri Duck | men | No change | parsed from existing data | unverified |
| Dri Duck | women | tops: Tall - XL–2XL → Tall XL–2XL | parsed from existing data | unverified |
| Duluth Trading Co. | men | waist text: 32"–40" (Tall M–3XL) → waist 32–40″; bottoms Tall M–3XL | parsed from existing data | unverified |
| DXL | men | waist text: 38"–72" (Tall XLT–8XLT) → waist 38–72″; bottoms Tall XLT–8XLT<br>inseam text: Varies → empty (no value stated) | parsed from existing data | unverified |
| Eddie Bauer | men | waist text: 34"–38" (Tall S–3XL) → waist 34–38″; bottoms Tall S–3XL | parsed from existing data | unverified |
| eShakti | women | classification: Tall Section → Made to Measure<br>bottoms text: Custom sizing 0–36 → womensSizes Custom sizing 0–36 | parsed from existing data | unverified |
| Express | men | waist text: 32"–38" → waist 32–38″ | parsed from existing data | unverified |
| Faherty | men | No change | parsed from existing data | unverified |
| Filson | men | waist text: 28"–33" → waist 28–33″ | parsed from existing data | unverified |
| Fresh Clean Threads | men | inseam: 32 (shown as "32" inseam") → removed (tops-only store cannot have an inseam)<br>Check: Tall S–4XL confirmed; bottoms have no tall option. Site now trades as Fresh Clean Tees (freshcleanthreads.com redirects). | https://freshcleantees.com/pages/size-chart<br>parsed from existing data | verified |
| Gap | men | waist text: 28"–42" → waist 28–42″ | parsed from existing data | unverified |
| Gap | women | bottoms text: 00–20, LONG → womensSizes 00–20; namedLengths ['Long'] | parsed from existing data | unverified |
| Girav | men | inseam text: Long / X-Long / XX-Long → namedLengths Long, X-Long, XX-Long<br>waist text: Long S–2XL / Extra Long M–2XL / XX-Long M–2XL → bottoms Long S–2XL / Extra Long M–2XL / XX-Long M–2XL<br>Check: Size ranges for tops and sweatpants match the site. | https://www.girav.com/about-girav/size-system<br>parsed from existing data | needs review |
| Good American | women | tops: N/A → empty<br>bottoms text: 32"–37" inseams → inseamMin 32; inseamMax 37 | parsed from existing data | unverified |
| HaveItTall | men | waist text: 32"–40" → waist 32–40″<br>tops: Tall S–3XL → Tall S–6XL / Extra Tall S–3XL (retailer page)<br>Check: Tall-only confirmed; tops range corrected from the fit guide. | https://haveittall.com/pages/mens-tall-t-shirt-fit-guide<br>parsed from existing data | needs review |
| Hollister | men | waist text: 30"–38" (Tall XS–XXL) → waist 30–38″; bottoms Tall XS–XXL | parsed from existing data | unverified |
| Hollister | women | classification: Tall Section → Runs Long<br>tops: Tends to run long → empty<br>bottoms text: Tends to run long → empty (no value stated)<br>tops: Tends to run long → empty (no value stated)<br>bottoms text: Tends to run long → empty (no value stated) | parsed from existing data | unverified |
| Huckberry | men | waist text: 33"–40" → waist 33–40″ | parsed from existing data | unverified |
| J. Crew | men | waist text: 34" (limited waist options) → waist 34″ (limited waist options) | parsed from existing data | unverified |
| J. Crew | women | tops: Tall range → empty<br>bottoms text: Tall range → empty (no value stated)<br>tops: Tall range → empty (no value stated)<br>bottoms text: Tall range → empty (no value stated) | parsed from existing data | unverified |
| J.Hilburn | men | classification: Tall Section → Made to Measure<br>tops: Made to measure → empty (no value stated)<br>waist: Made to measure → empty (no value stated)<br>inseam text: Made to measure → empty (no value stated) | parsed from existing data | unverified |
| JCPenney | men | waist text: 32"–42" → waist 32–42″ | parsed from existing data | unverified |
| JCPenney | women | tops: Tall - up to XXL → Tall up to XXL<br>bottoms text: Tall - up to 20T → womensSizes Tall, up to 20T | parsed from existing data | unverified |
| Johnnie-O | men | waist text: 30"–40" → waist 30–40″ | parsed from existing data | unverified |
| Johnny Bigg | men | No change | parsed from existing data | unverified |
| Just Tall | men | Check: Tops S Tall–2XLT, 3″ longer, 6'2"–7'2", tops only: all confirmed (also https://justtall.com/). | https://justtall.com/en-us/products/plain-tall-mens-t-shirt-black | verified |
| Kingsize | men | waist text: 34"+ (up to 50"+) → waist 34″+ (up to 50″+) | parsed from existing data | unverified |
| Kohl's | men | tops: Varies → empty (no value stated)<br>waist: Varies → empty (no value stated)<br>inseam text: Varies → empty (no value stated) | parsed from existing data | unverified |
| L.L.Bean | men | waist text: 30"–44" → waist 30–44″ | parsed from existing data | unverified |
| L.L.Bean | women | bottoms text: 2–20 → womensSizes 2–20 | parsed from existing data | unverified |
| Lands' End | men | inseam text: Long - 34"–42" → inseamMin 34, inseamMax 42<br>waist text: B&T 44"–54" → waist B&T 44–54″ | parsed from existing data | unverified |
| Leggzz | women | tops: Varies → empty<br>bottoms text: Extended leg lengths → empty (description only; the note already says it)<br>tops: Varies → empty (no value stated) | parsed from existing data | unverified |
| Levi's | men | waist text: 32"–66" (limited waist at 36"–40") → waist 32–66″ (limited waist at 36–40″) | parsed from existing data | unverified |
| Levi's | women | tops: N/A → empty<br>bottoms text: 38" inseam - Waist 23"–34" → inseamMax 38; waist 23–34″ | parsed from existing data | unverified |
| Loft | women | bottoms text: 0–18 → womensSizes 0–18 | parsed from existing data | unverified |
| Long Legs London | women | tops: Varies → empty<br>bottoms text: 34", 36", 38" inseams → inseams [34, 36, 38]; inseamMin 34; inseamMax 38<br>tops: Varies → empty (no value stated)<br>Check: Inseams 34, 36, 38″ (selected styles), 5'8" and tall-only confirmed. | https://www.longlegslondon.com/en-us/pages/about-us<br>parsed from existing data | needs review |
| Long Tall Sally | women | bottoms text: 4–28 → womensSizes 4–28<br>inseamMax: — → 38 (retailer page)<br>Check: Tall-only and US 4–20 confirmed; longest inseam added. | https://www.longtallsally.com/<br>parsed from existing data | needs review |
| Lululemon | men | waist text: 28"–46" (XS–2XL) → waist 28–46″; bottoms XS–2XL | parsed from existing data | unverified |
| Lululemon | women | tops: N/A → empty<br>bottoms text: Tall styles up to 34" inseam → inseamMax 34 | parsed from existing data | unverified |
| Madewell | women | tops: N/A → empty<br>bottoms text: Tall - 32"–35" inseams → inseamMin 32; inseamMax 35 | parsed from existing data | unverified |
| Marcella NYC | women | bottoms text: XXS–3XL → bottoms XXS–3XL<br>classification: Tall-Only → Tall Section (retailer page)<br>collectionUrl: — → https://www.marcellanyc.com/collections/tall-friendly (retailer page)<br>Check: Not a tall-only brand: general womenswear with a petite line and one Tall-Friendly collection. | https://marcellanyc.com/products/petite-georgia-pants<br>https://www.marcellanyc.com/collections/tall-friendly<br>parsed from existing data | needs review |
| Marine Layer | men | waist text: Tall - M–2XL → bottoms Tall M–2XL<br>inseam text: Not specified → empty (no value stated) | parsed from existing data | unverified |
| Marine Layer | women | No change | parsed from existing data | unverified |
| MediumTall | men | tops: Varies → empty (no value stated)<br>inseam text: Varies → empty (no value stated)<br>Check: Tall-only confirmed. | https://mediumtallclothing.com/<br>parsed from existing data | needs review |
| Miss G & Me | women | tops: Varies → empty<br>bottoms text: 34"–37" inseam → inseamMin 34; inseamMax 37<br>tops: Varies → empty (no value stated)<br>note: Australian brand. 100% female-led, all garments made in Australia. → Australian brand. 100% female-led; garments made in Australia and overseas. (retailer page)<br>Check: Inseams 34–37″ and tall-only confirmed; "all garments made in Australia" corrected. | https://www.missgandme.com.au/post/miss-g-and-me-frequently-asked-questions<br>parsed from existing data | needs review |
| Mizzen+Main | men | No change | parsed from existing data | unverified |
| Navas | men | waist text: 32"–38" → waist 32–38″<br>Check: Not verified: no access. https://navaslab.com/ returns "This store is currently unavailable." | parsed from existing data | unverified |
| New York & Company | women | bottoms text: XS–2XL, 0–20 → bottoms XS–2XL; womensSizes 0–20 | parsed from existing data | unverified |
| Next | women | tops: Tall range → empty<br>bottoms text: Tall range → empty (no value stated)<br>tops: Tall range → empty (no value stated)<br>bottoms text: Tall range → empty (no value stated) | parsed from existing data | unverified |
| Nike | men | waist text: Tall - S–4XL → bottoms Tall S–4XL<br>inseam text: Not listed → empty (no value stated) | parsed from existing data | unverified |
| NYDJ | women | tops: N/A → empty<br>bottoms text: 36" inseam - sizes 00–18 → inseamMax 36; womensSizes 00–18 | parsed from existing data | unverified |
| Old Navy | men | waist text: 26"–54" (M–4XL) → waist 26–54″; bottoms M–4XL | parsed from existing data | unverified |
| Old Navy | women | bottoms text: 00–20 → womensSizes 00–20 | parsed from existing data | unverified |
| Perry Ellis | men | waist text: 34"–42" → waist 34–42″ | parsed from existing data | unverified |
| Pretty Little Thing | women | tops: Tall - 00–14 → Tall 00–14<br>bottoms text: Tall - 00–14 → womensSizes Tall 00–14 | parsed from existing data | unverified |
| Puma | men | waist: Waist sizes only → empty (description, not a size range)<br>inseam text: Not specified → empty (no value stated) | parsed from existing data | unverified |
| Ralph Lauren | men | waist text: 36"–44" (shorts) → waist 36–44″ (shorts)<br>inseam text: Shorts only → empty (no value stated) | parsed from existing data | unverified |
| REI | men | waist text: 28"–50" (Tall S–3XL) → waist 28–50″; bottoms Tall S–3XL | parsed from existing data | unverified |
| REI | women | bottoms text: XL–3XL, 0–20 W → bottoms XL–3XL; womensSizes 0–20 W | parsed from existing data | unverified |
| Simply Tall | women | tops: Varies → empty<br>bottoms text: Varies → empty (no value stated)<br>tops: Varies → empty (no value stated)<br>bottoms text: Varies → empty (no value stated) | parsed from existing data | unverified |
| Stature | women | tops: Varies → empty<br>bottoms text: Varies → empty (no value stated)<br>tops: Varies → empty (no value stated)<br>bottoms text: Varies → empty (no value stated) | parsed from existing data | unverified |
| TA3 | women | tops: Long/Extra Long - XXS–4XL → Long/Extra Long XXS–4XL | parsed from existing data | unverified |
| Tall Moi | women | tops: Varies → empty<br>bottoms text: Varies → empty (no value stated)<br>tops: Varies → empty (no value stated)<br>bottoms text: Varies → empty (no value stated) | parsed from existing data | unverified |
| Tall Size | women | tops: Varies → empty<br>bottoms text: 32"–40" inseams → inseamMin 32; inseamMax 40<br>tops: Varies → empty (no value stated)<br>Check: Inseams 32–40″ and every fact in the note confirmed (also https://www.tallsize.com/). | https://www.tallsize.com/pages/news<br>parsed from existing data | verified |
| Tallora Denim | women | tops: N/A → empty<br>bottoms text: 34"–38" inseams → inseamMin 34; inseamMax 38<br>Check: Inseams 34–38″ and tall-only confirmed. | https://talloradenim.com/pages/about<br>parsed from existing data | needs review |
| TallSlim Tees | men | Check: Tall-only confirmed. | https://tallslimtees.com/pages/size-guide | needs review |
| Target | men | waist text: Up to 50" → waist Up to 50″<br>inseam text: Not specified → empty (no value stated) | parsed from existing data | unverified |
| Taylor Tall | women | tops: Varies → empty<br>bottoms text: Varies → empty (no value stated)<br>tops: Varies → empty (no value stated)<br>bottoms text: Varies → empty (no value stated) | parsed from existing data | unverified |
| The Sixes | women | tops: Varies → empty<br>bottoms text: Varies → empty (no value stated)<br>tops: Varies → empty (no value stated)<br>bottoms text: Varies → empty (no value stated) | parsed from existing data | unverified |
| Todd Shelton | men | waist: Not specified → empty (no value stated) | parsed from existing data | unverified |
| Tommy Bahama | men | waist text: Tall - 36"–46" → waist Tall 36–46″<br>inseam text: Not specified → empty (no value stated) | parsed from existing data | unverified |
| Torrid | women | tops: N/A → empty<br>bottoms text: 10–30, Tall and Extra Tall inseams → womensSizes 10–30; namedLengths ['Tall', 'Extra Tall'] | parsed from existing data | unverified |
| True Classic | men | waist text: 30"–42" → waist 30–42″ | parsed from existing data | unverified |
| TTYA London | women | tops: Varies → empty<br>bottoms text: Varies → empty (no value stated)<br>tops: Varies → empty (no value stated)<br>bottoms text: Varies → empty (no value stated) | parsed from existing data | unverified |
| Under Armour | men | waist: Not specified → empty (no value stated)<br>inseam text: Not listed → empty (no value stated) | parsed from existing data | unverified |
| UNTUCKit | men | No change | parsed from existing data | unverified |
| Wrangler | men | waist text: 28"–58" → waist 28–58″ | parsed from existing data | unverified |
| YEMZI | women | bottoms text: 38" inseam or sizes 0–20 → inseamMax 38; womensSizes 0–20<br>inseamMin: — → 34 (retailer page)<br>inseamMax: 38 → 40 (retailer page)<br>Check: Tops S–XXL confirmed; inseam range corrected. | https://yemzi.com/en-us/pages/faq<br>parsed from existing data | needs review |
| Yours Clothing | women | tops: Sizes 14–40 → 14–40<br>bottoms text: Sizes 14–40 → womensSizes 14–40 | parsed from existing data | unverified |
| Zalando | women | tops: Tall range → empty<br>bottoms text: Tall range → empty (no value stated)<br>tops: Tall range → empty (no value stated)<br>bottoms text: Tall range → empty (no value stated) | parsed from existing data | unverified |

## Manual review list

Each item needs a person to look at the retailer's site and decide. Most urgent first.

### Stores that may not be open

- **Navas** (men): https://navaslab.com/ returns "This store is currently unavailable." Not verified: no access.
- **Doubs Clothing** (men): the site shows a password page that says "Opening soon". Not verified: no access.
- **MediumTall** (men): homepage shows a "Closing Down Sale".

### Values on file that the retailer's site does not support

- **Adidas** (men): note was dated Sept 2024; current tall range needs checking Note "Limited tall selection" is not something the site says; decide whether to keep it. Size chart is the full run; stock in tall may be narrower.
- **Amalli Talli** (women): Tops on file S–2XL, brand chart runs XS–XXL. Bottoms "27–36" not found (homepage lists a size 26).
- **American Tall** (men): Tops: FAQ says Small–2XL; 3XL Tall was seen only in a search excerpt of the size chart. Site spells it "Extra Tall".
- **American Tall** (women): "(sizes 2–20)" not found. Bottoms "(sizes 2–36)" looks wrong: the chart lists women's denim waists 25–36 with 35″ and 37″ inseams.
- **Baseballism** (men): The "~4″ longer than standard" claim was not found on the site (tees listed 28–34″ long, "true to size"). Nothing on the site supports a tall or runs-long listing; decide whether it belongs.
- **Bobby Love** (men): Waist on file 30–40″: the chart sizes pants by waist band 30-32 up to 40-42 (42-44 on Ribbed Joggers). Bottoms "S–4XL" appears only on fleece shorts.
- **Fresh Clean Threads** (men): Tall collection link https://freshcleantees.com/collections/tall-tees was seen in the site menu but not opened (HTTP 429), so it was not added. Some styles start at M in tall.
- **Girav** (men): Site names the lengths Standard Long Fit / Long Fit / Extra Long Fit / Extra Extra Long Fit. Jeans are sold in lengths 32 to 38 (https://www.girav.com/trousers/jeans); no inch inseam was added.
- **HaveItTall** (men): The 42″ inseam and 32–40″ waist on file were NOT found anywhere on the site; the only bottoms seen is a jogger in L–2XL Tall. Check and remove if wrong.
- **Long Legs London** (women): "UK-based" is implied (GBP, UK delivery) but not stated on the pages read.
- **Long Tall Sally** (women): Bottoms "4–28" not supported (site says UK 8–24 = US 4–20). "One Size" not found. US pages were blocked (HTTP 403).
- **Marcella NYC** (women): Reclassified from Tall-Only; confirm. Size range XXS–3XL seen only in search excerpts.
- **MediumTall** (men): Listed as tops only, but the site sells pants (lengths 34–40 in product options, units not stated). Homepage shows a "Closing Down Sale".
- **Miss G & Me** (women): "100% female-led" was not checked.
- **Tallora Denim** (women): Site menu has a "Tallora Top" entry; check whether "bottoms only" still holds.
- **TallSlim Tees** (men): Out of date: tops now Small–XXL for 6'0"–7'0" (on file S–L, 6'0"–6'6"), and the site sells jeans "in inseams up to 40″" (https://tallslimtees.com/products/jeans) though listed as tops only.
- **YEMZI** (women): Sizes "0–20" not found (sizing is letter-based). Note says 5'8"+; site says 5'9+. FAQ says "many" pieces are for tall women, so Tall-Only is unclear.

### Classifications kept but not clearly supported by the existing data

These stay "Tall Section" because their own notes do not make the answer clear. Their data shows no tall label, so "Runs Long" may fit better.

- **Ariat** (men)
- **Buckle** (women)
- **Good American** (women)
- **Huckberry** (men)
- **Marine Layer** (women)
- **NYDJ** (women)
- **Todd Shelton** (men)
- **Wrangler** (men)

### Reclassified from the store's own note (confirm)

- **Baseballism** (men): Tall Section → Runs Long.
- **J.Hilburn** (men): Tall Section → Made to Measure.
- **Hollister** (women): Tall Section → Runs Long.
- **eShakti** (women): Tall Section → Made to Measure.
- **Marcella NYC** (women): Tall-Only → Tall Section, from the retailer's site.

### Everything else

All other listings are `unverified`: 90 of 113. Their values were reformatted but not checked against the retailer. Descriptive text that was not a size (for example "Varies", "Waist sizes only", "Longer-cut tees") was removed from the size fields; each case is in the table above with its old value, and the originals are in `data-backup/`.

