# Partnerships V1 — review only
Two route renderers and explicit aggregate projection; no public routes registered yet. The nine approved editorial sections, existing Home chrome, horizontal five-project showcase and filterable portfolio with ten ordered Rebel Mix works are implemented. ES / EN / JA; FR/PT/JP support languages. Existing timeline images reused; hero illustration still requires owner selection, theatre photo rights pending. Contact form is an intentionally disabled visual draft; never accepts or claims to receive messages. Official resources is a separate future page. No private email, sponsor claims, analytics raw payloads, or real secrets. Public projection needs owner review of metrics and consent before enabling; no generated images. The new page will be wired to the production routes only after review and contact receiving backend. Existing daily data work is PR #251. Draft English/Japanese copy and project descriptions require editorial confirmation. No modifications to Home or Timeline.

## Contact delivery decision — 29 Nov 2026
Primary destination: owner's existing private email. Native Cloudflare Email Sending (free for verified destinations since 24 Nov 2026) preferred. Staged receiving module sends plain-text email to a fixed server-side recipient and sets Reply-To to the validated visitor address. D1 backup, 90-day retention, bounded daily intake, delivery acceptance/failure tracking. No external email address in source. Configuration pending: onboard a sending domain (verify eligibility first), verify recipient, bind PARTNERSHIPS_EMAIL restricted to owner, set private PARTNERSHIPS_EMAIL_FROM and PARTNERSHIPS_EMAIL_TO; Turnstile server verification, authenticated recovery, scheduled purge and privacy update before activation. No public route, no actual messages sent. Provider acceptance does not prove inbox delivery. No automatic retry until safe duplicate policy decided. Local visual preview: node scripts/preview-partnerships.mjs [optional-private-audience-export.json] from KGBlaze-Information-Center; never commit export; loopback only.

Cloudflare verification: kgblaze.dpdns.org Email Sending enabled, DNS configured, one verified destination address, Free plan. Connect displays native Workers structured send API without token. Staged binding restricts sender; fixed destination read from private PARTNERSHIPS_EMAIL_TO dashboard secret, never in GitHub. Account's Free plan restricts delivery to verified destinations; do not enable public intake before Turnstile and inbox delivery test. Sender is a technical outbound identity, not a publicly advertised inbox.


## Continuity 29 Nov 2026
Streams Charts was discarded by the owner. Discord Widget is the candidate for replacement by the dedicated KGBlaze panel extension; preserve the other extensions and the editorial panels. No Twitch panel work now. Main reconciliation preserves daily API.SH. Public release, audience and third-party projection gates remain disabled. Average watch duration and matched-period Mexico watch-time share are included in the review renderer; disabled providers and stale supplemental source dates are suppressed. Public metric approval remains pending.


Server-side integration candidate: gated portal routes and private admin inbox; Turnstile Siteverify validates exact hostname and action, bounded JSON and origin before D1 or mail. Daily purge tied to independent retention gate, which must remain enabled after intake closes. Public pages, contact and metric gates all false. Client widget and trilingual privacy copy still need completion and end-to-end verification. No real send or deployment.

Client candidate: explicit site key, Turnstile callback, disabled-until-verified button, bounded JSON POST, reset on response; localized success/error text, no secret in HTML. Trilingual privacy copy now describes form, anti-abuse checks, D1 90-day retention and email handling. Pending browser, real Siteverify, binding and inbox acceptance checks; gates remain false.

## Controlled delivery test
Continuity suite run 46241850680: 632 passed, 0 failed on 584f32f. Correct Wrangler Worker-first patterns for Partnerships. Owner-authenticated POST /departures/api/admin/partnerships/contact?action=test-email with header X-Relight-Preview-Only: partnerships-contact-test-email sends a clearly labeled fixed test to configured private recipient; one attempt per UTC day, no visitor data, no public gate activation. The test checks transport acceptance only; actual inbox receipt requires owner confirmation. No secret or address in response. No real send performed in this commit.

## Owner decision — direct email (29 Nov 2026)
Cloudflare accepted the controlled test but Gmail rejected delivery with SMTP 550 5.7.1. Owner explicitly discontinued the form and chose direct Gmail contact instead, using the verified Gmail address as a public professional contact. Render only a mailto draft with localized subject; remove client form and Turnstile and permanently close the public submission route and administrative test-send action. Preserve dormant receiving code, prior records, DNS and integration bindings without further sending or changes. Update the privacy notice. Public portfolio/audience gates remain false pending visual and editorial review. No new generated artwork.

## CP04 — owner-supplied duo artwork and contact note (29 Nov 2026)
Use only the two supplied original illustrations, 1blaze22(1).png and blaze2(1).png. No AI-generated or redrawn image. Raster composition is original art cropped/resized proportionally, female in foreground on left, male behind on right, slight overlap, lower alpha fade. Expected asset public/partnerships/assets/hero-duo.webp (1120x760). Asset upload is still required before merge/release; verify binary against owner-supplied composition and desktop/mobile preview. Main hero only; portfolio subpage keeps compact text. Add trilingual direct-message contact note, preserve direct Gmail draft. All public release gates remain closed.

### CP04 revision — independent artwork layers
Owner requested composition directly in the page rather than a merged image. Replace the combined WebP with two cropped, proportionally unaltered original-art WebP layers. Common alpha fade via CSS mask, independent CSS custom properties for position and scale, female foreground. Transparent overlay prevents direct right-click image saving only inside the hero; it is not DRM, and public image URLs remain accessible to browsers and developer tools. No generated artwork. Require both binaries before release; verify the two Git blob hashes in asset README. Public gates remain false.

## CP05 — El limbo expandable film gallery
Reuse Stage 44 selected square crop (Git blob 3a9ec90c4cb2326d29bc950db4e529d117d28dde) without duplication or changing Timeline. The other Stage 44 original candidate was requested but not recovered as a file; do not invent or replace it. Reserve up to three additional slots in public/partnerships/assets/el-limbo/ and register only verified uploaded files in src/partnerships-limbo.mjs. Featured card links to expandable portfolio entry. Facts from editorial V08: announced premiere, July 2025 KGBlaze screening, precise on-screen credits using artistic alias, no raw credits. Full credits, posters and additional stills remain pending verified assets/editorial review. All public gates unchanged.


### Stage 44 source recovery
Both original uploaded stills are located and visually verified in the owner's library: image(20261129-014716).png (interior) and image(20261129-014909).png (park). The library did not authorize raw-byte materialization in this session. The existing approved Timeline crop remains the only deployed-source still in the gallery manifest; no missing-image placeholders. Keep slots extensible for the two recovered sources and further approved stills.


## CP05 — Direct URL review release
Owner requested continuation of deployment. Enable the direct Partnerships and portfolio routes for browser review, retaining noindex/nofollow, no-store, no Home announcement or navigation promotion, and all contact intake and audience/third-party publication flags disabled. This is accessible to anyone with the link; it is not an authenticated private preview. Existing approved public Timeline image only; additional recovered originals not exportable in this session. Canonical trailing-slash redirects and explicit route tests. No new data or artwork. Final navigation and public audience approval remain separate.


### Original stills integrated
The reattached Stage 44 source PNGs were successfully materialized with their exact conversation references, converted without cropping to 1440x810 WebP and transferred with matching Git blob SHAs. Gallery includes both full frames, park then interior. The existing square crop stays in Timeline and the project card, avoiding a duplicate in the gallery. Reserve 04 and 05 for up to two new frames. No audience or contact gate changes.


### CP05 — four-frame Limbo gallery
Owner supplied two further original stills, beach and scene by the wall. Both are integrated as 1440x810 WebP with full frame preserved and byte-verified Git blobs. Four localized gallery entries; original Timeline/card crop retained separately. No generated art or new disclosure of audience data. No contact or public gate changes.


## V05 release candidate
Owner approved general page and option B; exact Spanish reach copy uses presencia en el extranjero. Restore recovered V05 layout with seven allowlisted paths (main, catalogue, five details), shared chrome, locale persistence, real audience projection, historical Twitch dated aggregates and no public third-party growth. No image generation or contact backend. Existing thumbnails only; missing media stay as text. Detailed project editorial review follows. Public audience flag requested by owner; raw storage remains restricted. CI and deployment must be verified separately.


## V06 production refinements
Fix unreachable duplicate carousel positions (clamped, distinct stops, responsive dots, arrow endpoints); compact hero with original art; localize affiliation names from official YouTube/Twitch/Epic documentation; Twitch hours beside followers and full-width community engagement beneath geography. Animate numeric labels and graph bars once per panel intersection, reduced-motion and no-JS fallbacks. YouTube geography uses same-period total views, no renormalization or invented countries; disclose partial report coverage. Observed public 29,938 views, Mexico 20.7%, Peru 1.9%, Nicaragua 1.3%, Argentina 0.4%, Bolivia 0.3%, US 0.2%; privacy limits possible, actual omitted rows not verified. No changes to data source gates or other surfaces.

### Geography scale refinement
Owner confirmed Mexico annual value and requested improved secondary bars. Direct Studio review: 29 Nov 2025–28 Nov 2026 total 30,094 views, Mexico 6,212 (20.6%) and 529.4h (33.4%); lifetime 22.4% views and 37.2% hours; 28-day 9.8% views. Public API projection same requested annual bounds: 29,938 total, Mexico 20.7%/33.4%; small snapshot discrepancy, no adjustment of source numbers. Secondary geography now uses a labelled local axis (0–5% for current data, dynamic multiple of 5 up to 100). True numeric shares and total denominator unchanged; animation uses scaled visual width, demographics and Twitch retain 0–100. No new disclosure or data source change.
