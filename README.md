# BoxMaker

**Parametric, rugged 3D-printable storage with configurable spring-return and springless latches.**

> **AI-assisted project.** The design, source code and technical documentation were developed with AI assistance, guided by human requirements and design feedback. Automated CAD tests do not substitute for physical validation. Independently check fit, closure, material, spring force and retention before use.

BoxMaker generates separate watertight solids for the box, lid, latch and optional Gridfinity surfaces. The browser preview is interactive, and the same geometry is exported as STL or 3MF alongside laid-out print plates, fit coupons, assembly notes and dimensioned hardware drawings. The CAD checks are not a load, drop, sealing or fatigue rating.

## Getting started

Requirements: a current browser with WebGL and a current Node.js LTS release (with npm), plus Python 3 for the simple local web server. The main CAD runs on the browser using WebAssembly; no account or external service is required. Internet connectivity is needed once to install the pinned npm dependencies.

```sh
git clone https://github.com/fns/boxmaker.git
cd boxmaker
npm ci
npm start
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000) in your browser. The static server is bound to the local machine. Do not double-click index.html as a file: modules and WebAssembly need HTTP. Stop the server with Ctrl+C.

The default mode needs neither PHP nor a slicer. To try the optional **native renderer** instead, stop the static server and run:

```sh
BOXMAKER_NODE="$(command -v node)" php -S 127.0.0.1:8000
```

Use a current PHP CLI with `proc_open` enabled. If the endpoint is unavailable, the browser falls back to local WebAssembly. Both servers are intended for trusted local development, not as public Internet services.

On macOS, the optional slicer bridge can be installed after PrusaSlicer is installed:

```sh
./install-slicer-bridge.sh
```

For a nonstandard app location, set `BOXMAKER_PRUSASLICER_APP` to the full `.app` path before running the installer. It runs only in the signed-in user's session, accepts only the local server's exact origins on port 8000, and opens mesh-only 3MFs in PrusaSlicer without initiating slicing or printing. The bridge isn't needed for manual STL/3MF import; Windows and Linux users can simply download those files. Stop it with `launchctl bootout gui/$(id -u)/com.haromkutya.boxmaker-slicer`; remove the corresponding LaunchAgent if you no longer want login startup.

Run the CAD and print-layout regression tests with `npm test`.

## Static web hosting

After installing dependencies, run `npm run build:static` to create a fresh `dist/` directory. Serve only that directory under your public web path. It contains the browser application, WebAssembly and third-party notices, not the native PHP renderer, installation script, local PrusaSlicer bridge, tests or git metadata. The public build never attempts to access the local bridge or native renderer; to print, download and import the selected plate manually. The build includes a narrow Apache `.htaccess` with the required MIME mappings. Upload this hidden file too. It requires `mod_mime` and an override policy permitting `AddType` (normally `AllowOverride FileInfo`). If unavailable, remove the file and configure the same MIME mappings at server level: `.mjs` as `application/javascript` (or `text/javascript`) and `.wasm` as `application/wasm`.

## License

The BoxMaker source is released under the [MIT License](LICENSE). Third-party dependencies retain their own licenses (see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)). Dependencies are installed by npm rather than included in this repository.

## Design and engineering

Dependencies are pinned locally; no CDN or account. Real watertight solids, shared mesh for preview and export. Project presets saved in the browser and exportable as JSON.

## V2 lock

- Double shear M3 × 30 pivot and striker pins with Nyloc nuts. 12 mm thick rigid individually replaceable rocker, lower push paddle, asymmetric upper closing ramp, nearly horizontal striker capture face and two positive travel stops. Push the bottom paddle toward the box; the upper hook rotates outward. Lower the lid normally to snap the hook back over the striker. The opening force bears inward against the hard stop, not the spring.
- One **actual steel compression spring** per lock: Ø4.5 × 10 mm nominal free size, Ø0.50 wire, closed ends. Mateza music-wire spring 1.81 N/mm (see V2.2); Lee Spring LCM050AE 02 S (1.51 N/mm) is an alternative. https://www.leespring.com/compression-specific-new/433341 and https://www.leespring.de/download/LeeSpring_25Series_EU_Eng.pdf#page=58
- Blind opposed pockets with flared mouths and initial preload. Default nominal center-to-center seating length 8.4 mm, at 17° release 5.53 mm. Positive release stop near 17.5°, before the spring reaches solid height. Spring force calculated from catalogue rate ≈2.42 to 6.76 N for the 1.51 N/mm spring, not measured finger force. Nominal striker free travel 0.27 mm at default settings. Independent vertical clearance param (default 0.23 mm) and joint clearance.
- Auto latch count uses one centered button up to 145 mm shell width for one-thumb release; multiple locks must be pressed together. Multiple movable rockers remain independently replaceable. Actual load and stiffness are not rated; choose the appropriate count and check retention before carrying contents.
- Use actual M3 hardware; a partial thread screw does not guarantee a smooth 30 mm shank. Secure Nyloc nuts while keeping pivot free and axially constrained.

## Manufacturing

V2 Full-motion coupon: exactly three parts. The front and rear joints are cropped from the actual configured geometry, aligned along X, joined by printable rails, preserving their actual Y/Z distance and hinge/striker motion. Assemble three M3 × 30 pins and one compression spring. Test the spring return, automatic cam engagement, low free play, deliberate thumb release and gentle pull on the closed jig before printing the full box. Cycle repeatedly and inspect for binding/wear. Geometry checks are not fatigue or load certification.

Unchanged: separately printable lid and base, M3 × 30 hinge, foot underside ramp, optional three Gridfinity surfaces, removable top plate and M3 countersunk hardware, dividers, rounded corners, ribs, STL/3MF exports. FDM 0.4 nozzle / 0.2 layers, ABS/ASA or PETG, 4–5 perimeters for body and 5–6 for rockers. Verify real clearances and slicer support decisions. No claim of waterproofness or drop rating.

## Automated checks

`node test.mjs`: twelve dimension/clearance configurations, manifold indexed topology, closed assembly, sampled 0–180° opening, 0–17° manual release, inward load-contact position, both positive stops, actual spring envelope/working length, pin and lid close-cam paths sampled down to 0.025° near snap, safe return to the stop, and full-motion coupon hinge sweep. No physical spring or printer tests performed.

References surveyed in V1: https://obloid.app/tools/hinged-box ; https://alpaco.it/generators/box/ ; https://gridfinitygenerator.com/en/box .

## V2.1 print workflow

- Updating a parameter displays a prominent stale-preview warning and disables geometry exports until the newest generated solid passes all nominal checks. An impossible configuration keeps the last valid preview clearly marked stale.
- Top stacking is disabled for new/reset projects. Named saved projects keep their explicit values.
- Material selection controls brim recommendations, based on the projected area of actual first-layer faces, footprint length, narrow/tall geometry and disconnected Gridfinity feet. The plan reserves the largest recommended brim around each part (plus 2 mm on each side) so a global brim setting fits. These are conservative recommendations, not automatically applied slicer settings; inspect your material and bed adhesion.
- Exact bed dimensions and conservative projected part envelopes, 90° placement rotation, packed individual plates, separate plan for parts exceeding the physical bed or recommended brim margin. Select any plate for STL/3MF ZIP or one plate 3MF and for direct PrusaSlicer handoff. The ZIP includes every printable plate and the brim plan.
- Direct send: local launch agent uses **127.0.0.1:47823 only** and fixed authorized BoxMaker origins, validates bounded mesh-only 3MF without external links, saves a unique orange-tagged file to Downloads/BoxMaker - Slicer plates, and calls the existing PrusaSlicer with a new-instance request. No slicing, no profiles, no G-code, no printer commands. Other Macs require the same helper installed locally. To install, run `./install-slicer-bridge.sh` from the BoxMaker source on a Mac with existing PrusaSlicer. To stop: `launchctl bootout gui/$(id -u)/com.haromkutya.boxmaker-slicer`. The built-in PrusaSlicer links accept Printables URLs; the helper does not bypass that restriction or expose any LAN command endpoint.
- Test: `npm test` runs twelve mechanical cases plus plate bounds, collision and completeness tests for seven printer/size/material cases with and without brim reservation.

## V2.2 update
- Exterior Gridfinity feet and top stacking OFF by default; interior pockets ON. Independent switches.
- Native local CAD: a same-origin PHP endpoint accepts a bounded, scalar-only JSON configuration, runs a fixed native Node geometry executable, and returns validated mesh data in compact base64 arrays. No shell, external services, or public network listener. Client caches recent geometry and updates print/material/name/colors without regenerating the CAD. Persistent worker fallback if native rendering is unavailable.
- Adaptive print plates: reserve recommended brim margin where possible, then reduce only the reservation when a physically fitting large part needs a separate plate. Recommendations remain visible. Oversized parts are explicitly selectable as unplaced, never silently dropped. TPU spring parts are on their own TPU plate.
- Actual compression spring source: Mateza PRUZTL 0,5x04,5-10, OD 4.5 mm × L0 10 mm × wire 0.5 mm. Manufacturer catalogue k=1.81 N/mm, min working length 5.1 mm. Current nominal minimum seat separation 5.44 mm in steel mode. Product: https://www.mateza.eu/e-shop/coil-spring-compression-d-d-4-5-0-5-mm-l-10-mm ; catalogue: https://www.mateza.eu/files/product/PDF_ATT/PRUZINY_TLACNE_0,5.pdf . Lee Spring LCM050AE 02 S remains stainless alternative.
- Optional printed TPU 95A bow spring: two curved 0.9 mm arms, free length 11 mm, 3.2 mm thickness, chamfered end pads and corresponding keyed, relieved seats. Print flat, separately from rigid shell. Nominal seat span 9.10 mm closed and 6.21 mm at release; deformed profile clearance tested with constant arc-length approximation; small intended elastomer end-contact evaluated separately. NOT a certified force/fatigue simulation. Use motion coupon and test actual preload, return, accidental release and wear. Do not print bow in rigid ABS/PLA.
- Slicer bridge now invokes the native PrusaSlicer executable with --no-single-instance and validates the unique project's recent-file entry before success. Existing slicer project unchanged; no slicing or printer command. The displayed BOM is a grouped list of actual non-printed hardware; optional TPU spring appears as printable, not purchase.

## V2.3

Arbitrary rotation is on by default for print-bed placement. The planner samples real mesh convex footprints in 0.5° increments, uses conservative padded hull clearance, and tries diagonal free-corner packing. The 6×1 box fits the 250×220 mm bed on two plates with reduced brim reservation; check the displayed brim warning before slicing. Exact transforms are exported into each plate 3MF. BOM includes direct product links, dimensioned SVG hardware drawings, and downloadable copies in the print ZIP.

## V2.3.1

Trimmed the rocker’s exposed upper tip by 1.5 mm and added a 0.6 mm outer chamfer without changing the working cam line or capture shoulder. All 12 CAD and 14 plate-layout regression cases pass; physical force and durability still require testing.

## V2.4

Prefer bed center is enabled by default. After packing, center the actual brim-padded contours as a group, then compact individual parts toward the center with convex collision checks while retaining the original plate count, orientation, material separation, brim and safety clearance. Turn the option off to return to the original packing. This is a geometric placement heuristic, not a measured bed-temperature map. The exported 3MF and print plan use the same positions.

### V2.5 — optional heat-set pin retention
- Standard: M3 × 30 and DIN 985 Nyloc nuts, unchanged. Alternate: CNC Kitchen standard M3 × 5.7 brass heat-set inserts (Ø4.6 mm OD, 4.0 mm nominal physical hole, 1.6 mm supplier minimum wall). See [manufacturer’s dimensions/design guide](https://cnckitchen.com/s/CNCKitchen_Heat-Set-Insert-Dimensions-and-Design-Guidelines.pdf) and [exact insert](https://cnckitchen.store/products/heat-set-insert-m3-x-5-7-100-pieces). Their later [hole-size experiment](https://cnckitchen.com/blog/are-our-heat-set-insert-datasheets-wrong) supports 4.2 mm as a typical **CAD** starting point; calibrate horizontal bore on the coupon using 4.0–4.4 mm pilot adjustment, same material and perimeters.
- The +X receiving ears of every hinge, rocker pivot and striker are widened outwards; inner running clearances stay unchanged. Chamfered outer entry and 45° self-supporting pilot roof; seat depth 6.7 mm = insert length + 1 mm relief. Install brass flush from the outer face, let cool, clear any displaced material; put M3 × 30 from the opposite side. With nominal 30 mm face span and 0.3 mm head clearance, screw engagement is 5.4 mm and tip is ~0.3 mm recessed. Screw must act as an axle, not a clamp: retain with a suitable removable low-strength threadlocker **on mating metal only** and verify no squeeze on the moving knuckle or rocker. Prefer smooth bearing shank where available, inspect actual thread runout and ensure frequent cycling does not wear plastic.
- The receiver’s conservative radial material above the teardrop roof remains ≥1.78 mm at Ø4.4 CAD, even with 0.4 mm barrel-end chamfer. Wide receiving ears are not unsupported add-on blocks. The actual full-motion coupon includes the same outer-face pockets. BOM counts one insert per hinge and two per latch, drawings roll with selected mode. Independent top Gridfinity panel still uses plain M3 through nuts.
- CAD verifies insert cavity/shaft clearance on complete box, actual pilot on coupon, minimum nominal residual wall and thread engagement, plus existing closed/lift/sweep/stop tests. Physical heat-set pull-out, strength, retention, actual spring force, wear and printed clearances require testing. Do not mount loads or assume a protective rating.

### V2.6 — recessed locknuts and lower-profile latch

Choose standard Nyloc, recessed DIN 985 Nyloc, or CNC Kitchen inserts. The recessed option uses M3×30 pins and 5.75 mm AF × 5.2 mm deep hexagonal sockets on the outer receiving ear, for 5.5 mm AF × 4 mm high M3 DIN 985 nuts. The nut's nylon ring faces outward. A 3.3 mm short flat roof bridge has sloped adjacent walls; print the motion coupon in the actual filament and orientation. The screw tip projects nominally 0.9 mm beyond the nylon while remaining 0.3 mm below the receiving face. Seat the nut on its shoulder, leave approximately 0.3 mm head clearance, never preload the moving joint. CAD checks cover nut and shaft fit, antirotation, pull-through shoulder contact, and full motion.

The optional Low-profile latch reduces the closed projection from 13.4 to 11.9 mm (standard Nyloc), 13.7 to 12.1 mm (insert), or 14.2 to 12.6 mm (recessed Nyloc); release at 17° projects approximately 19.1 mm instead of 20.6 mm. It retains the spring seat geometry and both stops, but reduces the positive-contact moment arm; standard is the default for robustness. Print the coupon first and validate assembled retention, auto-close and thumb operation under real tolerances before printing the full box. Neither mode is certified for structural strength or drop resistance.

### V2.7 — vertical Gridfinity bin sizing

Choose Height mode → Gridfinity bin Z units independently of the XY dimension mode. A unit is 7 mm from the bottom of the feet to the rim; the optional default 4.4 mm stacking lip covers common 3.8–4.4 mm profiles (see [Gridfinity Rebuilt](https://github.com/kennetek/gridfinity-rebuilt-openscad/blob/main/gridfinity-rebuilt-bins.scad)). The extra clearance above the bin defaults to 1 mm. Lid usable height stays as selected, and base usable height is calculated. For a 6U bin with lip and default settings, the bin is 46.4 mm high; closed clearance is 47.4 mm, with base usable height 28.45 mm.

Closed clearance is `baseH + (insideGrid ? 4.65 : 0) + joint gap + lidH - topHardware`: seat datum is the socket bottom (or plain floor); the 4.65 mm baseplate socket receives the bin feet rather than being added to bin height. Optional top plate through-fasteners reserve the larger of 2.4 mm nut height and actual countersunk screw protrusion. The base is never shorter than 24 mm to preserve the latch. A shorter bin can have extra headroom, indicated in the UI. Z mode uses narrower seam locator pads inside the 1.05 mm nominal perimeter clearance and tests the actual assembled bin envelope. Non-standard bins, protruding contents, and vertical stacks with alternate lip geometry must be measured; CAD does not certify FDM tolerances. Legacy mm projects retain their original geometry.

### V2.8 — positive closure and anti-rattle tuning

The return spring and positive-lock hook geometry are retained; the holding roof remains flat so an opening load does not cam the latch out. Nominal striker clearance is now 0.15 mm (previously 0.23); separate M3 bore diametral clearance defaults to 0.20 mm (nominal Ø3.20 mm, previously Ø3.50 at the default fit). The ordinary joint clearance remains independent. Hard closure lands on the base rim meet the lid underside at closing, and are included in the motion coupon. An optional 0–0.30 mm land relief allows calibration if the print closes too tightly. Nominal upward play is ~0.19 mm standard/~0.174 mm low-profile for default dimensions; nominal downward travel is under 0.001 mm in the fixed-axis CAD check.

Actual hardware and FDM shrinkage can cause additional play. Fit the pins and verify free motion first; adjust bore clearance for the real printer/filament. If there is still rattle, apply progressively thin PET/Kapton shim layers to the closure lands (or use the included printable 0.2/0.4/0.6/0.8 mm shims; secure to the land, never leave loose inside a box) to preload the lid against the flat hook, without clamping the moving pins or forcing the lid shut. Check automatic closure, the 17° release and retention on the full-motion coupon. The CAD motion checks do not certify physical preload, material elasticity or load capacity.

### Reuse a click-pen compression spring (optional)

A spring salvaged from a retractable pen is often about 25 mm long. Choose one near the nominal Ø4.5 mm size (CAD envelope OD 4.0–4.5 mm, ID at least 3.2 mm). Select **Reused click-pen spring (trimmed)** under Return spring. Enter the actual measured OD and wire diameter (default 4.3 / 0.4 mm). The base pocket diameter is OD + 0.7 mm, and the 1.4 mm integral center guide tapers from ID − 0.8 to ID − 1.3 mm, locating the open cut end from the inside; the opposite rocker pocket remains the existing flat-ended seat. With suitable cutters and eye protection, secure the offcut and trim to 10 mm free length, keeping one original flat closed end; remove the burr, fit the open end over the guide, the original flat end into the rocker. Salvaged springs have unverified diameter, wire size, rate and fatigue life; the 3D spring and drawing are schematic. Measure both diameters, check that the spring returns the rocker reliably and compresses without coil bind below the actual stop length (about 5.4 mm nominal) before assembling and testing a full motion coupon. Do not force the spring or clip further to compensate for a binding mechanism. The guide does not carry the latch load. Catalogue steel and TPU alternatives are unchanged. CAD checks use a conservative full annular envelope using the entered OD and computed ID through the full release stroke and separately verify the guide remains clear; real spring fit and force require physical testing.

### V2.9 — closer striker capture, easier pin installation

The M3 striker capture floor rises from −2.4 to −1.65 mm relative to its center; nominal roof clearance defaults to 0.05 mm (previously 0.15). The inboard side of the capture groove receives a local swept pin relief to preserve the 17° release. The retaining region stays flat and positive: a ±0.2° perturbation test confirms outward motion reduces allowable lift and inward motion increases it, so lifting biases the rocker into its stop rather than camming it open. Default fixed-axis upward play falls from 0.190 to 0.090 mm (standard) and 0.174 to 0.074 mm (low profile), while closure lands still stop nominal downward motion.

Bore clearances are independent: hinge/pivot ears Ø3.20 mm, moving rocker Ø3.25 mm, fixed striker Ø3.30 mm by default. All bores have a 0.55 mm axial lead-in; the heat-set/recessed receiving faces retain their dedicated entries. Secure the striker screw to the lid ears without deformation or squeezing the movable rocker; the hinge and pivot must turn freely. Diametral tolerances are CAD dimensions, not guaranteed printed dimensions. Conservatively summing the nominal radial offsets gives approximately 0.565 mm one-sided upper allowance (0.415 if striker is fixed) versus 0.590 mm in V2.8 at the old defaults. This is a geometric tolerance estimate, not measured physical travel. Use the existing motion coupon and reprint just the matching rocker first (same axes, spring pockets and release stroke).

**Physical fit observation (29 December 2026):** Only the matching V2.9 rocker was reprinted for the existing V2.8 base and lid coupon. The closed lid initially moved about 1 mm vertically, even while the rocker was held against its stop. The upper M3 striker could move slightly in the lid ears. Securing that stationary screw nearly eliminated the observed play. Check striker security separately from the free-turning lower pivot and hinge, without bending the printed ears. The exact residual travel and a complete V2.9 print remain unmeasured; no further narrowing of the capture groove is justified by this observation.

### V2.9.1 — tighter stationary striker

The upper lid striker alone now defaults to Ø3.15 mm (previously Ø3.30; V2.8 coupon Ø3.20). Its independent diametral clearance remains adjustable, now 0.05–0.85 mm. The 0.55 mm axial lead-in remains. The capture groove, its 0.05 mm roof clearance, striker center, moving rocker, lower pivot and hinge are unchanged. The former 0.30 mm default in the current draft migrates once to 0.15 mm; named saved projects retain their explicit values. Print the lid coupon in its normal orientation first; if the actual screw is still loose, try Ø3.10 or Ø3.05 mm, or increase clearance if the screw does not slide in without forcing or spreading the ears. CAD diameter is not a measured printed diameter. Secure the stationary striker without deforming the ears; confirm free closure, release and spring return. The mixed V2.8/V2.9 physical success was achieved by securing the screw, not by a measured bore correction.

### V2.9.2 — steeper spring-seat underside

The metal/pen spring-seat support ramp now rises at 50° relative to the print bed (40° from vertical), replacing the 30.5° ramp. The TPU seat has the same 50° supporting underside instead of its small horizontal overhang. Material is added below the seat; the spring pocket, pen guide, stop, hinge, moving rocker, lid and striker fit are unchanged. Standard configurations preserve the new angle down to the build surface. Exception: if a very shallow box with external Gridfinity feet would put the new ramp root below its floor transition, the original underside is retained and a slicer-support warning is shown. This targets the spring-block underside only, not a guarantee of support-free printing for the entire model.

### V2.9.3 — tangent lower pivot-ear support

A slicer preview revealed the lower pivot barrels projecting below their shallow reinforcement wedges. The front base ears now have a 50° tangent ramp to the lower/outboard quadrant; the previous steepness error and protruding circular edge are removed without changing the bore, pivot center, lid ears, rocker, spring seat or hardware. Very shallow footed boxes may retain the prior shape to preserve the external Gridfinity transition; the app flags this exception. Inspect the printed underside; no blanket promise of support-free printing.

## V2.10.0 — Identification

The **Identification** panel adds independently switchable front, rear, left,
right and top adhesive-label areas: 0.20 mm blind recess, 0.50 mm wide
chamfer, and 0.40 mm total placement allowance. Requested width/height
are shared, but the actual dimensions are solved independently on flat
surfaces. Existing hinge/latch sweeps, corner protection, ribs and the
interior floor remain intact. The UI shows the usable dimensions per face
and explicitly reports reduced areas (or rejects impossible combinations).

The front slide-in card holder admits the card from above when the lid is
closed. Measured card thickness is 0.2–1.2 mm, with 0.35 mm nominal guide
clearance and a 2 mm top reveal. On the standard ribbed 3×2 body the
32.2 × 12 mm card holder uses a 1.65 mm tapered backing over existing ribs;
total front projection is 3.85 mm with the default 0.50 mm card. The
downward-facing exterior facets are at least 50.4° to the bed in tested
cases. No structural rib is cut away. On very narrow front faces the slot
may be infeasible; the generator rejects rather than cut into the latch.

For top custom text, choose **Press-in chamfered plate** or **Debossed
directly in lid**. The first is a separate 1.2 mm printed nameplate with
0.4 mm perimeter chamfers and 1 mm blind pocket, leaving at least 2 mm roof
thickness, approximately 0.22 mm proud of the roof. Per-side clearance is
0.05–0.35 mm (default 0.12 mm); small tapered fit nibs are nominally 0.06 mm
interference at the default setting. Above about 0.18 mm the nibs no longer
have nominal interference. Calibrate on the included exact top pocket and
plaque fit coupons. Print the plaque face up; deburr the entry, never force
it, and check retention in the real printed part. Short bridge span is
capped by the 14 mm pocket height; inspect the face-down lid in the slicer.
The direct text option is 0.40 mm recessed with 0.22 mm tapered entry.
The deterministic original vector lettering supports Latin uppercase,
Hungarian accents, digits and common punctuation. Unsupported or too-small
text is rejected rather than silently altered. The top stacking grid,
adhesive top label and custom text cannot share a top surface.

The labels default to off; previous base/lid/latch meshes and mechanical
motion coupons are byte-for-byte unchanged with identification disabled.
The extra press-in plaque is included in individual STL/3MF, arbitrarily
rotated print layouts, save/import JSON and fit coupon exports. The ZIP
includes nominal per-face dimensions and instructions in Identification.txt,
plus the actual card/sticker dimensions in the nonprinted-item BOM.
The original material, pin, spring and mechanical validation still applies.
These are CAD checks; real FDM adhesion, card fit, press retention and
legibility must be tested physically.

The desktop workbench keeps the 3D/print-bed viewport fixed. The left configuration panel and the manufacturing/BOM area underneath the viewer scroll independently. On narrow screens the compact viewer sticks to the top while the configuration and details stay in normal page flow.

V2.10.1 makes the fixed preview more compact and adds a draggable resize handle below it (keyboard arrows also work; double-click resets). Desktop and mobile height preferences persist independently in browser localStorage, outside the project and its presets. No CAD geometry changed.


## V2.11.0 — V5 Pull-release latch (31 December 2026)

New projects default to the V5 rocker. Its pivot and spring pocket move with the lid; the fixed striker is on the base. Reach beneath the 12 mm grip, pull outward to release, and lift with the same grip. Two latches use two hands. The physical single-latch V5 coupon with a salvaged Ø4.3 × 10 mm pen spring was accepted on 31 December. Full-box two-latch operation, long-term wear and load capacity are not yet physically validated.

V5 preserves the tested front-face-down rocker geometry, M3 × 30 pins and normal external Nyloc nuts. Choose the reused pen or steel compression spring. Nominal seat distance is 8.4 mm closed, 5.93 mm at the checked 21° release and approximately 5.81 mm at the 22.25° hard stop. The CAD motion, spring annulus and closed/return paths are checked against the actual configured solids; no physical spring force or fatigue guarantee. Print the fit coupon and check the slicer, spring fit and reliable capture. The grip is not a carrying handle.

Recessed Nyloc, heat-set inserts, low-profile and printed TPU remain available with **Legacy push-release**. Older saved/imported projects keep their legacy mechanism until the user deliberately changes the selector; Reset starts a fresh V5 project. Unsupported V5 combinations are explicitly rejected, not silently switched. All original layout, Gridfinity, identification, divider and sizing options remain available, subject to the CAD checks.

The original legacy regression matrix remains intact with the push mechanism selected. The new V5 suite adds 18 configurations plus explicit compatibility guards, including one through four locks, minimum and tall boxes, shallow footed, deep boxes, custom partitions, stackable Gridfinity, identification, tolerance extremes, both coil spring types, oriented watertight STL/3MF and export/plate checks.

## V2.11.1 — full-height compartment dividers

The fixed compartment option now creates aligned integral 2.0 mm base and lid walls. The base divider extends to 0.10 mm below the rim (previously 2.10 mm below); the lid divider extends from the inner roof to 0.20 mm above the base rim at the default 0.30 mm vertical end clearance. The gap is independently adjustable from 0.15 to 0.80 mm, subject to closure land/joint relief. Both wall halves print in their normal bed orientations; the roof-down lid walls stand vertically and require no separate assembly. CAD checks verify material coverage on each separator plane, the intentional clearance, closed and hinge sweep, and clearance for top fastener nuts. Real FDM accuracy and material flex determine the actual gap; objects thinner than it may migrate.

Front locator pads are moved within the compartments when needed, instead of cutting openings into the divider. Dense, small configurations may use narrower pads. Gridfinity interior remains unchanged and is mutually exclusive with fixed dividers. Optional external stacking plates keep original screw locations where possible, moving them within the socket floors only when necessary to avoid divider walls; impossible combinations are rejected explicitly.


## V2.11.2 — optional perimeter cord seal
A separate experimental continuous rounded rectangular groove in the base rim, for measured 1.5–2.5 mm flexible cord (default 1.75 mm). Groove width is 1.25× diameter and depth is 0.8× diameter minus the nominal joint gap, giving 20% nominal squeeze and 78.5% nominal gland fill. Use soft silicone or TPU filament, cut and fit to the actual circumference, with a clean butt join. Requires sufficient wall thickness and hard closure lands with ≤0.05 mm relief; validity includes the entire unbroken groove and opposing mating surface. No water/dust ingress rating. Check actual cord compression and latch engagement on a small printed box, avoid forcing closure. No change when disabled.

## V2.11.3 — experimental manual snap latch
An independently designed springless swing lever, distinct from the physically accepted V5 mechanism (which remains default). Standard M3 × 30 pins and external Nyloc nuts only; no low-profile, insert or recessed variant until validated. The rigid upper shoulder captures the fixed lid striker, and a 1.7 mm integral lower flexure snaps over it. Adjustable engagement 0.25–0.65 mm (start at 0.45). The lever opens outward to a broad integral approximately 100° stop, above the bench plane even for shallow boxes; it must be closed manually after lowering the lid. PETG suggested, print on side. Nominal CAD flex travel is a kinematic approximation, not physical spring-force, material fatigue, or strength certification. Print fit coupon and verify repeated engagement/release and actual loads. Do not lift the box by the lever. V5 and legacy pull/push shapes remain unchanged; optional perimeter cord seal and full-height dividers are compatible subject to their own clearance guards. Inspired by the general manual snap principle found in the Rugged Box models; no third-party code or mesh geometry was reused.

Reference for the general concept: Stephen Kent (bulbasaur0), [Gridfinity Rugged Storage Box](https://github.com/smkent/monoscad/tree/main/gridfinity/rugged-box), [CC BY-SA 4.0 model license](https://github.com/smkent/monoscad/blob/main/gridfinity/rugged-box/LICENSE). The upstream README describes optional clip/draw latches and a 1.75 mm filament lip seal. BoxMaker uses an independently created geometry and no upstream SCAD or meshes.

## V2.11.4 — flat lid-mounted experimental snap (replaces V2.11.3 snap)
The snap selector now uses an inverted original compact clip pivoting on the lid, with a fixed base striker; earlier experimental snap parts are incompatible and must be regenerated. Standard M3 ×30/Nyloc remains, no coil spring. Closed forward projection is 9.6 mm from the front wall; pull the lower grip outward and lift the lid with the same grip, holding until the striker clears. For the 2×1 motion coupon, approximately 6° opening is enough to return the clip; the exact hold angle depends on box depth. Press the clip inward to engage after lowering the lid. Nominal 30° outward release and full hinge sweep checked; the physical clip may move farther, no separate outward stop. A broad integral stop behind the rigid neck resists inward motion under upward lid loading. Adjust snap engagement 0.25–0.65 mm (default 0.45); physical release force and fatigue still require testing. V5, legacy, optional seal and compartment geometry unchanged.

## V2.11.5 — accepted flat lid snap coupon (2027-01-01)
The middle clip on the marked three-variant physical test plate (two lines; 0.45 mm engagement) was accepted by the designer. Its production geometry is unchanged; the markings only identify test pieces. The springless lid-mounted option is now **Flat lid snap**, with 0.45 mm as the recommended engagement. Other values (0.25–0.65 mm) remain adjustable and require fit tests. Standard external M3 Nyloc hardware only; follow the existing side-print orientation. No measured fatigue life, drop rating, seal performance, or complete-box retention is asserted. V5 Pull-release remains the new-project default; existing projects keep their explicit mechanism and engagement.
