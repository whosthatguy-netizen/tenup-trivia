# TenUp SEO quality release checklist

- [x] Existing daily and bonus games separated; prior scoring/replay update retained.
- [x] Geography and science expanded to ten questions (semantic duplicates and source accuracy still require review).
- [x] Improve library heading, description, navigation and specialist quiz discovery.
- [ ] Run new structural tests against full checkout; resolve findings.
- [x] Replace overlapping general knowledge questions; expand movie and sports rounds to ten questions.
- [x] Replace the repeated Athens Olympics question on the history page.
- [ ] Review new source URLs and claims individually; audit thematic overlap and source depth.
- [ ] Audit source claims, all pages, accessibility and mobile gameplay.
- [ ] Validate search demand and build first 50 distinct quizzes.
- [ ] Audit print/embed features, privacy, ad placement, indexing and performance.
- [ ] Verify production smoke tests before release.

- [x] Add regression coverage for ten-question rounds, numbered headings, exact normalized prompt duplicates and internal static links.
- [ ] Execute the added regression checks on a complete checkout; resolve any failures before release. Exact duplicate checks do not establish semantic uniqueness.

- [x] Focus the opened answer explanation summary after each answer, including the final answer; replay restores first-choice focus. This supersedes automatic next-question focus.
- [ ] Verify focus behavior with keyboard and screen reader in a real browser; ensure explanation remains accessible.

- [x] Solar system Q2: replace redundant orbital-order prompt with Uranus axial tilt; NASA Uranus facts reviewed, branch readback and ten answer mappings checked. Remaining solar questions and cross-library semantic review still open.

- [x] Solar Q3/Q5/Q7: verified NASA Jupiter and Neptune fact pages; improved explanations and replaced gas-giant classification overlap with rotation-period question. All ten answer mappings, unique choices, question order and source presence passed targeted checks after branch readback. Full checkout tests and remaining semantic overlap still open.

- [x] Solar Q4: reviewed NASA Ceres reference and expanded explanation. Q10 replaced asteroid-belt overlap with Venus surface-temperature question, using NASA Venus facts. Ten answer mappings, distinct choices, order and source presence passed targeted checks; committed HTML readback matched. Full regression and cross-library review remain open.

- [x] Solar Q10: replace Venus heat fact overlapping science Q1 with Titan atmosphere question; NASA Titan facts reviewed. Ten question numbering, four distinct choices, answer mappings and source presence checked before commit and after readback. Full semantic review and browser tests remain open.

- [x] Harden structural regression against missing bonus rounds, missing choices and missing explanation markup. Equivalent targeted checks against all 12 branch quiz files passed: 120 distinct normalized prompts, sequential headings, answer indices, four choice markers and explanation containers. Node full-checkout suite and semantic/source verification remain open.

- [x] 2026-12-15: Solar Q1/Q6/Q8/Q9 explanations expanded against NASA Mercury and planet references; ten answer mappings, four distinct choices, numbering and source presence checked. Full checkout tests and semantic review remain open.

- [x] 2026-12-15: CI executed 15 tests; 14 passed, sharing URL assertion was stale. Updated assertion to verify canonical domain and referral parameters. Improved library title and contextual links for quiz selection. Retest pending.

- [x] 2026-12-15: Geography Q10 replaced redundant water-storage prompt with tidal-range question, verified against NOAA https://oceanservice.noaa.gov/facts/tides.html. Committed readback matched; all ten sections retain sequential numbering, four distinct options and source links. Full semantic audit remains open.

- [x] 2026-12-15: Geography Q8 clarified atmospheric momentum transfer and replaced implausible distractors with distinct ocean-driving mechanisms; reviewed NOAA https://oceanservice.noaa.gov/facts/current.html and https://oceanservice.noaa.gov/education/tutorial_currents/04currents3.html. Ten sections, sequential headings and four unique choices per section checked; full regression pending.

- [x] 2026-12-15: Geography Q7 replaced overlapping water inventory question with coastal estuary identification; NOAA https://oceanservice.noaa.gov/facts/estuary.html reviewed, including freshwater exceptions. Ten numbered sections, four distinct options, answer mapping and source presence validated; exact committed readback passed. Full suite and cross-library semantic review remain open.

- [x] 2026-12-15: Geography Q6 replaced overlapping ocean coverage statistic with Hawaiian archipelago question; NOAA https://oceanservice.noaa.gov/facts/archipelago.html reviewed. Ten sequential sections, distinct options, matching answer keys and source links checked; exact readback passed. Full cross-library semantic audit and regression suite remain pending.

- [x] 2026-12-15: Geography Q5 replaced repeated Pacific answer with mid-ocean ridge question, verified against NOAA https://oceanservice.noaa.gov/facts/midoceanridge.html; Q3 source corrected to https://oceanservice.noaa.gov/facts/oceanwater.html. Ten numbered questions, four distinct indexed choices, answer mappings and source presence validated before and after exact branch readback. Full suite and cross-library review remain open.

- [x] 2026-12-15: Geography Q9 expanded thermohaline explanation with direct NOAA tutorial source https://oceanservice.noaa.gov/education/tutorial_currents/05conveyor1.html. Ten sequential questions, four distinct indexed choices, answer mappings and source presence passed before and after exact committed readback. Full regression and cross-library audit remain open.

- [x] 2026-12-15: Geography Q1/Q2 expanded basin explanations using NOAA largest-ocean and Atlantic references; all ten answer mappings, numbering, distinct choices and source presence passed targeted checks before and after exact committed readback. Full regression and cross-library review remain open.

- [x] 2026-12-15: Repaired malformed Atlantic citation to https://oceanservice.noaa.gov/facts/atlantic.html and clarified Q3 water volume versus surface coverage using NOAA oceanwater.html. All ten question mappings, choice uniqueness, numbering and source presence passed targeted checks and exact branch readback. Full regression and semantic audit remain open.

- [x] 2026-12-15: Science Q2/Q3 checked against NIST SI definitions and amount-of-substance reference; expanded explanations with absolute zero, Celsius intervals and exact particle count. Ten question mappings, unique options, order and source presence checked. Full regression and remaining semantic audit open.

- [x] 2026-12-15: Science Q8/Q10 explanations strengthened using NIST SP 330 section 2 (https://www.nist.gov/pml/special-publication-330/sp-330-section-2). Ten question mappings, distinct options, numbering and source presence passed targeted checks. Full regression and semantic review remain open.

- [x] 2026-12-15: Science Q7/Q9 distinguished sidereal rotation from the lunar phase cycle, added libration context and direct NASA phases citation (https://science.nasa.gov/moon/moon-phases/). Ten answer mappings, distinct options, sequential headings and source presence passed targeted checks. Full regression and semantic review remain open.

- [x] 2026-12-16: Science Q5/Q6 expanded fixed AU definition and opposite-hemisphere seasonal explanation using NASA universe glossary and Earth facts. Ten answer mappings, distinct indexed choices, numbering and source presence passed targeted checks. Full regression and semantic review remain open.

- [x] 2026-12-16: Science Q4 explanation expanded with solar fusion and gravity using NASA https://science.nasa.gov/sun/facts/. Ten answer mappings, unique choices, numbering and source presence checked. Full regression and cross-library semantic review remain open.

- [x] 2026-12-16: Science Q1 clarified Mercury versus Venus and the carbon dioxide greenhouse effect using NASA https://science.nasa.gov/venus/venus-facts/. All ten science explanations now reviewed in staged batches; ten answer mappings, distinct choices, numbering and source presence passed targeted checks. Full regression and cross-library review remain open.

- [x] 2026-12-16: History Q1/Q2 expanded Machu Picchu and Great Pyramid explanations using UNESCO World Heritage references https://whc.unesco.org/en/list/274/ and https://whc.unesco.org/en/list/86/. Ten question mappings, distinct choices, numbering and source presence passed targeted checks. Remaining history source review, full regression and cross-library semantic audit open.

- [x] 2026-12-16: History Q3 clarified the listed-choice scope because Herculaneum was also buried; expanded Pompeii explanation using UNESCO https://whc.unesco.org/en/list/829/. Ten answer mappings, distinct indexed choices, numbering and source presence passed targeted checks. Full regression and remaining source/semantic review open.

- [x] 2026-12-16: History Q4/Q5 expanded Colosseum and Taj Mahal explanations using Oxford Classical Dictionary and UNESCO (https://doi.org/10.1093/acrefore/9780199381135.013.1733 and https://whc.unesco.org/en/list/252/). Ten numbered questions, distinct indexed choices, answer mappings and source presence passed targeted checks. Full regression and semantic review remain open.


- [x] 2026-12-16: History Q6/Q8 expanded cuneiform and Terracotta Army explanations against Metropolitan Museum of Art https://www.metmuseum.org/art/collection/search/327384 and UNESCO https://whc.unesco.org/en/list/441/. Ten sequential questions, four distinct indexed choices, answer mappings and source presence passed targeted checks. Full regression and semantic review remain open.

- [x] 2026-12-16: History Q9/Q10 expanded Silk Roads and Gutenberg explanations using UNESCO https://www.unesco.org/en/silk-roads/about-silk-roads and Library of Congress https://www.loc.gov/exhibits/bibles/interactives/gutenberg/index.html; clarified earlier Korean movable metal type. Ten question mappings, distinct indexed choices, numbering and source presence passed targeted checks. Full regression and cross-library review remain open.

- [x] 2026-12-16: History Q7 expanded Eastern Roman identity and Constantinople chronology using Library of Congress https://guides.loc.gov/byzantine-empire/introduction and Metropolitan Museum of Art Byzantium essay; standardized remaining explanation headings. Ten numbered questions, four distinct indexed choices, answer mappings and source presence passed targeted checks. Full regression and cross-library semantic review remain open.

- [x] 2026-12-16: Expanded all ten US Constitution explanations and replaced generic source links with National Archives primary transcripts (https://www.archives.gov/founding-docs/constitution-transcript and https://www.archives.gov/founding-docs/bill-of-rights-transcript). Targeted numbering, distinct indexed choices, answer mappings and source checks passed. Full regression and semantic review remain open.

- [x] 2026-12-16: National parks Q1 clarified Old Faithful prediction and recharge using NPS https://www.nps.gov/yell/planyourvisit/exploreoldfaithful.htm; Q8 wording clarified that Acadia protects parts of Mount Desert Island. All ten sections passed targeted numbering, choice uniqueness, answer mapping and source-presence checks. Remaining source review and full regression open.

- [x] 2026-12-16: National parks Q2–Q4 expanded Yosemite glacial geology, Everglades hydrologic connections and Arches formation context using direct NPS references. All ten answer mappings, distinct indexed choices, sequential numbering and source presence passed targeted checks. Remaining source review and full regression open.

- [x] 2026-12-17: National parks Q5/Q6 expanded canyon versus rock age and summit elevation/name context using NPS https://www.nps.gov/grca/learn/nature/grca-geology.htm and https://www.nps.gov/dena/learn/management/statistics.htm. All ten answer mappings, sequential headings, distinct indexed choices and source presence passed targeted checks; exact HTML readback passed. Full regression and remaining source review open.

- [x] 2026-12-17: National parks Q7–Q9 expanded nesting ecology, glacial landforms and limestone dissolution using direct NPS references. Ten question numbering, distinct indexed choices, answer mappings and source presence passed targeted checks. Q10 and full regression remain open.

- [x] 2026-12-17: National parks Q10 expanded shield volcano formation and lava textures using NPS https://www.nps.gov/articles/000/shield-volcanoes.htm. All ten questions passed targeted numbering, distinct indexed choices, answer mappings and source presence checks. Full regression and library-wide semantic/source review remain open.

- [x] 2026-12-17: Human body Q1/Q2/Q6 expanded circulation, breathing mechanics and alveolar gas exchange using direct NIH NHLBI references. All ten questions passed targeted numbering, indexed distinct choices, answer mapping and source presence checks. Full regression and remaining source/semantic review open.

- [x] 2026-12-17: Human body Q3/Q7/Q8/Q9 expanded nutrient transport, nephron filtration, cochlear sensory transduction and photoreceptor roles against NIDDK, NIDCD and NEI references; clarified Q8 anatomical wording. Ten question mappings, indexed distinct choices, sequential numbering and source presence passed targeted checks. Q4/Q5/Q10 and full regression remain open.

- [x] 2026-12-17: Human body Q4/Q5/Q10 expanded hemoglobin transport, femur anatomy and insulin/glucagon regulation using OpenStax and NIDDK references; Q10 wording clarified. All ten question mappings, sequential numbering, four distinct indexed choices and source presence passed targeted checks; exact HTML readback passed (c828ea190f85d1964fb4ece967f0502e3785be40). Human body explanation pass complete; full regression and cross-library semantic/source review remain open.
