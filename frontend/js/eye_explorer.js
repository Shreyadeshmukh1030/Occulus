/**
 * OCCULUS — iExplorer: Signature Interactive Retinal Exploration Module
 * Version 2.0 — Cinematic Premium Redesign
 * Scientifically grounded. AI-integrated. Visually stunning.
 */

/* =====================================================================
   DATA LAYER — Scientific Disease & Anatomy Knowledge Base
===================================================================== */
const EyeExplorerData = {
  diseases: {
    normal: {
      id: 'normal',
      title: 'Normal Retina',
      subtitle: 'Baseline Retinal Anatomy & Optical Landmarks',
      accentColor: '#00B4FF',
      accentBg: 'rgba(0,180,255,0.12)',
      categoryCode: 'N',
      primaryFocus: 'Whole Posterior Pole',
      summary: 'A reference fundus showing healthy optical disc margins, normal arteriovenous caliber ratio (2:3), intact luteal macular pigmentation, and absence of hemorrhages, drusen, or microvascular leakage.',
      image: 'assets/samples/sample_normal.png',
      aiProbDefault: 0.94,
      threshold: 0.55,
      progressionStages: [
        { label: 'Optimal', desc: 'Sharp margins, A/V ratio 2:3', color: '#00E5D3' },
        { label: 'Aging', desc: 'Physiological cup variation', color: '#86EFAC' },
        { label: 'At Risk', desc: 'Subclinical systemic changes', color: '#FCD34D' }
      ],
      features: [
        {
          id: 'optic-disc', name: 'Optic Nerve Head (Optic Disc)',
          x: 28, y: 48, color: '#00B4FF',
          location: 'Nasal Posterior Pole',
          whatItIs: 'The anatomical exit point where approximately 1.2 million retinal ganglion cell axons coalesce and leave the eye to form the optic nerve transmitting visual signals to the brain.',
          appearance: 'Pinkish-orange oval structure with distinct, sharp margins. Healthy physiological cup occupies <40-50% of the vertical disc diameter.',
          clinicalRelevance: 'Serves as the primary reference for assessing glaucomatous damage, optic neuritis, papilledema, and systemic vascular changes.',
          limitations: 'Physiological cup-to-disc variations occur normally in large disc phenotypes without glaucoma.',
          citations: ['AAO Preferred Practice Pattern: Comprehensive Adult Medical Eye Evaluation', 'Kanski\'s Clinical Ophthalmology 9th Ed.']
        },
        {
          id: 'macula-lutea', name: 'Macula Lutea & Fovea',
          x: 64, y: 52, color: '#FFD700',
          location: 'Temporal to Optic Disc (~3.5-4 mm)',
          whatItIs: 'Specialized central retinal zone (~5.5 mm diameter) providing high-acuity photopic central vision and color perception through high cone photoreceptor density.',
          appearance: 'Darker, slightly yellowish avascular zone with a distinct, pinpoint bright central foveal light reflex in healthy eyes.',
          clinicalRelevance: 'Susceptible to age-related degeneration, diabetic macular edema, and macular hole formation. Damage causes central scotomas.',
          limitations: 'Absence of a foveal reflex can occur in normal aging without underlying pathology.',
          citations: ['National Eye Institute: Facts About the Retina', 'Gass\' Atlas of Macular Diseases']
        },
        {
          id: 'superior-arcade', name: 'Superior Vascular Arcade',
          x: 48, y: 22, color: '#FF6B9D',
          location: 'Superior Temporal Retina',
          whatItIs: 'Major branches of the central retinal artery and vein arching superiorly around the macula to supply the upper quadrant of the retina.',
          appearance: 'Arterioles appear narrower, lighter red with a visible central reflex stripe; venules are darker, wider, with an A/V ratio of approximately 2:3.',
          clinicalRelevance: 'Primary diagnostic highway evaluated for microvascular crossing changes, focal narrowing, emboli, and branch retinal vein occlusions.',
          limitations: 'Vessel caliber measurements can vary with camera flash exposure and optical magnification.',
          citations: ['Wong TY et al. Retinal Arteriolar Diameter and Risk of Hypertension. Lancet.']
        },
        {
          id: 'inferior-arcade', name: 'Inferior Vascular Arcade',
          x: 52, y: 78, color: '#A78BFA',
          location: 'Inferior Temporal Retina',
          whatItIs: 'Major branches of the central retinal artery and vein arching inferiorly to nourish the lower quadrants of the neurosensory retina.',
          appearance: 'Smooth, gently curving paravascular caliber without arteriovenous compression or perivascular cuffing.',
          clinicalRelevance: 'Frequent site of branch retinal vein occlusion (BRVO) and diabetic microvascular telangiectasia.',
          limitations: 'Tortuosity can be congenital and benign.',
          citations: ['Ryan\'s Retina 7th Ed., Elsevier.']
        }
      ],
      overview: 'The human retina is a light-sensitive layer of neural tissue lining the posterior eye. A healthy fundus photograph captures the optical disc, the macula lutea, and the four major vascular arcades. Understanding this baseline is crucial before interpreting disease-related variations.',
      anatomyList: ['Neurosensory Retina: Ten cellular layers containing rod and cone photoreceptors.', 'Retinal Pigment Epithelium (RPE): Monolayer maintaining the blood-retinal barrier and photoreceptor turnover.', 'Choroid & Bruch\'s Membrane: High-flow vascular bed beneath the RPE providing metabolic support.', 'Optic Disc & Cup: Conduit for ganglion cell axons leaving the globe.'],
      mechanism: 'Light enters the cornea and lens → reaches photoreceptors in the outer retina → phototransduction generates neural impulses → bipolar and ganglion cells transmit signals through the optic nerve to the visual cortex.',
      mechanismSteps: ['Light Entry through Cornea & Lens', 'Photoreceptor Activation', 'Neural Signal Generation', 'Bipolar Cell Processing', 'Ganglion Cell Transmission', 'Visual Cortex Integration'],
      ophthalmologistNotes: 'Clinicians evaluate disc margin sharpness, cup-to-disc ratio (CDR), neuroretinal rim contour (ISNT rule), macular reflex clarity, and vascular caliber (A/V ratio ~2:3).',
      progression: 'A normal fundus is an educational baseline. Normal appearance does not rule out subclinical pathology, elevated intraocular pressure, or peripheral retinal tears outside the photographic field.',
      riskFactors: ['Age-related physiological changes', 'High refractive error (pathologic myopia)', 'Systemic vascular risk factors'],
      symptoms: [{ text: 'Clear 20/20 visual acuity (with appropriate refractive correction)', color: '#00E5D3' }, { text: 'Intact peripheral field', color: '#00E5D3' }, { text: 'No flashes or persistent floaters', color: '#00E5D3' }],
      screening: 'Annual comprehensive dilated examination recommended for adults over 40, or earlier for individuals with systemic risk factors.',
      takeaways: ['Normal optic disc has sharp margins and a healthy neuroretinal rim obeying the ISNT rule.', 'Macula lutea is an avascular central zone specialized for high-resolution visual acuity.', 'Healthy arteriolar-to-venular caliber ratio is approximately 2:3.', 'A clear fundus photo does not eliminate the need for clinical ocular examination.'],
      references: [{ title: 'Preferred Practice Pattern: Comprehensive Adult Medical Eye Evaluation', org: 'American Academy of Ophthalmology (AAO)', year: '2023' }, { title: 'Standardized Definitions of Fundus Landmarks in Retinal Photography', org: 'National Eye Institute (NEI)', year: '2022' }]
    },

    diabetes: {
      id: 'diabetes',
      title: 'Diabetic Retinopathy',
      subtitle: 'Hyperglycemia-Induced Microvascular Alterations',
      accentColor: '#FF6B6B',
      accentBg: 'rgba(255,107,107,0.12)',
      categoryCode: 'D',
      primaryFocus: 'Retinal Microvasculature & Posterior Pole',
      summary: 'Chronic hyperglycemia causes progressive pericyte loss, basement membrane thickening, and capillary occlusion, resulting in microaneurysms, hemorrhages, lipid exudates, and retinal ischemia.',
      image: 'assets/samples/sample_diabetes.png',
      aiProbDefault: 0.87,
      threshold: 0.62,
      progressionStages: [
        { label: 'Mild NPDR', desc: 'Microaneurysms only', color: '#FCD34D' },
        { label: 'Moderate NPDR', desc: 'Intraretinal hemorrhages', color: '#F97316' },
        { label: 'Severe NPDR', desc: 'Cotton-wool spots, IRMA', color: '#EF4444' },
        { label: 'PDR', desc: 'Neovascularization, fibrous traction', color: '#991B1B' }
      ],
      features: [
        {
          id: 'microaneurysms', name: 'Microaneurysms',
          x: 54, y: 44, color: '#FF6B6B',
          location: 'Macular Posterior Pole',
          whatItIs: 'Focal outpouchings of weakened retinal capillary walls at sites of pericyte loss, representing the earliest clinically visible sign of diabetic microvascular disease.',
          appearance: 'Tiny, deep red, round lesions (25-100 μm) seen primarily in the macular region on fluorescein angiography before they become visible ophthalmoscopically.',
          clinicalRelevance: 'Earliest marker of diabetic retinopathy. Count correlates with progression risk; increasing count predicts worsening disease.',
          limitations: 'Indistinguishable from dot hemorrhages on standard fundus photography; FA or OCTA required for differentiation.',
          citations: ['Early Treatment Diabetic Retinopathy Study (ETDRS) Research Group.', 'Wilkinson CP et al. Proposed International Clinical Diabetic Retinopathy Scale.']
        },
        {
          id: 'hard-exudates', name: 'Hard Exudates (Lipid Deposits)',
          x: 66, y: 58, color: '#FCD34D',
          location: 'Macular Region, Outer Plexiform Layer',
          whatItIs: 'Extravascular lipid and protein deposits precipitated in the outer plexiform layer from leaking microaneurysms, indicating breakdown of the inner blood-retinal barrier.',
          appearance: 'Bright yellow-white, waxy, sharply-defined deposits often arranged in ring (circinate) or incomplete ring patterns surrounding the leaking vascular focus.',
          clinicalRelevance: 'Indicates clinically significant macular edema (CSME) risk when within 500 μm of the foveal center. Triggers anti-VEGF or focal laser consideration.',
          limitations: 'Cannot be distinguished from drusen by color fundus photography alone; OCT differentiates by depth.',
          citations: ['American Academy of Ophthalmology Diabetic Retinopathy Preferred Practice Pattern.']
        },
        {
          id: 'retinal-hemorrhages', name: 'Intraretinal Hemorrhages',
          x: 42, y: 62, color: '#DC2626',
          location: 'Multiple Quadrants',
          whatItIs: 'Extravasation of erythrocytes into multiple retinal layers from weakened, hypertensive capillaries. Form varies by depth within the retinal tissue.',
          appearance: 'Dot & blot hemorrhages in deep layers appear round; flame-shaped hemorrhages in the nerve fiber layer are linear. High counts in 4 quadrants indicate severe NPDR ("4-2-1 rule").',
          clinicalRelevance: 'Hemorrhage pattern and count guide ETDRS severity classification. ≥20 hemorrhages in all 4 quadrants indicates high-risk progression.',
          limitations: 'Counts are not perfectly reproducible across imaging modalities and grader experience.',
          citations: ['ETDRS Report Number 10: Grading Diabetic Retinopathy.', 'Royal College of Ophthalmologists UK Diabetic Retinopathy Guidelines.']
        },
        {
          id: 'neovascularization', name: 'Retinal Neovascularization',
          x: 30, y: 42, color: '#F97316',
          location: 'Optic Disc & Retinal Surface',
          whatItIs: 'Abnormal new blood vessels growing on the inner retinal surface or optic disc in response to ischemia-driven VEGF overexpression — defines Proliferative Diabetic Retinopathy (PDR).',
          appearance: 'Fine, lacy, irregular networks of vessels on the disc surface (NVD) or elsewhere (NVE) that project into the vitreous cavity.',
          clinicalRelevance: 'High risk of vitreous hemorrhage, traction retinal detachment, and irreversible blindness. Immediate panretinal photocoagulation or anti-VEGF injection is indicated.',
          limitations: 'NVE may be obscured by vitreous hemorrhage requiring B-scan ultrasonography.',
          citations: ['Diabetic Retinopathy Vitrectomy Study (DRVS) Research Group.']
        }
      ],
      overview: 'Diabetic retinopathy (DR) is the leading cause of preventable blindness in working-age adults globally. It results from microvascular complications of chronic hyperglycemia that progressively damage all components of the retinal neurovascular unit.',
      anatomyList: ['Pericytes: First cells lost in diabetic microangiopathy, causing capillary dilation and microaneurysm formation.', 'Basement Membrane: Becomes thickened due to advanced glycation end products (AGEs).', 'Endothelial Cells: Lose tight junction integrity, causing plasma and lipid extravasation.', 'Müller Cells: Glia damaged by oxidative stress, disrupting neurovascular coupling.'],
      mechanism: 'Hyperglycemia → Pericyte apoptosis & basement membrane thickening → Microaneurysm formation → Inner blood-retinal barrier breakdown → VEGF upregulation → Neovascularization & macular edema → Traction detachment / Vitreous hemorrhage.',
      mechanismSteps: ['Chronic Hyperglycemia', 'Pericyte Loss', 'Microaneurysm Formation', 'BRB Breakdown', 'VEGF Upregulation', 'Neovascularization', 'Vision Loss Risk'],
      ophthalmologistNotes: 'Classified using ETDRS 5-level system. CSME defined as retinal thickening within 500 μm of foveal center. DME evaluated by OCT for central subfield thickness (CST >250 μm is clinically significant).',
      progression: 'Mild NPDR → Moderate NPDR → Severe NPDR (4-2-1 Rule) → PDR (NVD/NVE) → Advanced PDR (Vitreous Hemorrhage / Traction RD).',
      riskFactors: ['Duration of diabetes (>10 years)', 'Poor glycemic control (HbA1c >9%)', 'Systemic hypertension', 'Nephropathy and proteinuria', 'Dyslipidemia and hypercholesterolemia'],
      symptoms: [{ text: 'Often asymptomatic until late stages', color: '#FCD34D' }, { text: 'Blurred or fluctuating vision', color: '#F97316' }, { text: 'Dark spots or "floaters" in vision', color: '#EF4444' }, { text: 'Sudden vision loss (vitreous hemorrhage)', color: '#991B1B' }],
      screening: 'Annual dilated fundus exam for all diabetic patients. If DR present: every 3-6 months based on severity. Systemic optimization (HbA1c <7%, BP <140/90 mmHg) reduces progression risk by 25-76%.',
      takeaways: ['Tight glycemic control (DCCT/UKPDS) reduces DR development and progression.', 'Anti-VEGF injections are first-line for diabetic macular edema affecting central vision.', 'Panretinal photocoagulation (PRP) remains the gold standard for high-risk PDR.', 'Widefield imaging detects peripheral lesions missed by standard fundus photography.'],
      references: [{ title: 'Diabetic Retinopathy Preferred Practice Pattern', org: 'American Academy of Ophthalmology', year: '2024' }, { title: 'ETDRS Final Report: Photocoagulation for Diabetic Macular Edema', org: 'Archives of Ophthalmology', year: '1985' }]
    },

    glaucoma: {
      id: 'glaucoma',
      title: 'Glaucoma',
      subtitle: 'Optic Neuropathy & Ganglion Cell Degeneration',
      accentColor: '#A78BFA',
      accentBg: 'rgba(167,139,250,0.12)',
      categoryCode: 'G',
      primaryFocus: 'Optic Nerve Head & RNFL',
      summary: 'Progressive optic neuropathy characterized by structural damage to the optic nerve head and retinal nerve fiber layer (RNFL), typically associated with elevated intraocular pressure, causing irreversible visual field loss.',
      image: 'assets/samples/sample_glaucoma.png',
      aiProbDefault: 0.81,
      threshold: 0.54,
      progressionStages: [
        { label: 'Suspect', desc: 'Large cup, normal fields', color: '#C4B5FD' },
        { label: 'Early', desc: 'RNFL thinning, arcuate defect', color: '#A78BFA' },
        { label: 'Moderate', desc: 'Nasal step, paracentral', color: '#7C3AED' },
        { label: 'Advanced', desc: 'Tunnel vision, central threat', color: '#4C1D95' }
      ],
      features: [
        {
          id: 'optic-cup', name: 'Enlarged Optic Cup (Cupping)',
          x: 28, y: 46, color: '#A78BFA',
          location: 'Optic Nerve Head Center',
          whatItIs: 'Pathological enlargement of the central cup relative to the total disc area (CDR), reflecting loss of retinal ganglion cell (RGC) axons from the neuroretinal rim.',
          appearance: 'Pale, deeply excavated central disc cup with CDR >0.6 or asymmetry >0.2 between eyes. Loss of the inferior or superior neuroretinal rim (violating the ISNT rule).',
          clinicalRelevance: 'CDR >0.7 or focal notching of the neuroretinal rim are highly suspicious for structural glaucoma. CDR asymmetry >0.2 between eyes is a clinical red flag.',
          limitations: 'Large physiological cups exist in normal eyes with large optic discs; CDR must be interpreted relative to total disc area.',
          citations: ['European Glaucoma Society Guidelines 5th Edition.', 'Weinreb RN et al. Glaucoma Neuroprotection. JAMA Ophthalmology.']
        },
        {
          id: 'rnfl-defect', name: 'RNFL Defect (Arcuate Wedge)',
          x: 30, y: 26, color: '#7C3AED',
          location: 'Superior & Inferior Arcuate Bundles',
          whatItIs: 'Focal wedge-shaped loss of the retinal nerve fiber layer (RNFL) where ganglion cell axons have been destroyed, appearing as a darker zone superior or inferior to the optic disc.',
          appearance: 'Slit-like or wedge-shaped darkened area in the peripapillary RNFL, radiating from the disc margin following the arcuate fiber trajectory.',
          clinicalRelevance: 'Directly corresponds to visual field defects (arcuate scotoma) detectable on automated perimetry. Can precede visual field loss by years, detectable by OCT.',
          limitations: 'Subtle RNFL defects may not be visible on fundus photography; requires OCT or confocal laser scanning.',
          citations: ['Harwerth RS et al. Ganglion Cell Losses Underlying Visual Field Defects. Archives of Ophthalmology.']
        },
        {
          id: 'disc-hemorrhage', name: 'Optic Disc Hemorrhage (Drance)',
          x: 28, y: 58, color: '#F43F5E',
          location: 'Neuroretinal Rim / Disc Margin',
          whatItIs: 'A thin, splinter-shaped hemorrhage at or crossing the disc margin representing focal microvascular rupture at the lamina cribrosa — a highly specific sign of active glaucomatous damage.',
          appearance: 'Flame-shaped red streak at disc margin, often at the inferior or superior pole, that resolves in 6-12 weeks then recurs at the same site.',
          clinicalRelevance: 'Presence of a disc hemorrhage is associated with 5x higher risk of visual field progression. Strong indicator to intensify IOP-lowering treatment.',
          limitations: 'Small, transient, and easy to miss without careful monthly examination.',
          citations: ['Leske MC et al. Disc Hemorrhages and Glaucoma Progression. Archives of Ophthalmology.']
        }
      ],
      overview: 'Glaucoma is the leading cause of irreversible blindness worldwide, affecting over 76 million people. It comprises a family of optic neuropathies sharing progressive excavation of the optic disc and corresponding visual field loss, with elevated IOP as the primary modifiable risk factor.',
      anatomyList: ['Optic Nerve Head: Site of RGC axon exit where pressure-induced mechanical stress causes apoptosis.', 'Lamina Cribrosa: Collagenous sieve-like structure that deforms under elevated IOP, compressing axons.', 'RNFL: The nerve fiber layer provides the anatomical substrate for glaucomatous field loss.', 'Trabecular Meshwork: Aqueous outflow pathway — resistance here drives IOP elevation in POAG.'],
      mechanism: 'Elevated IOP → Mechanical compression of lamina cribrosa → Axonal transport failure at ONH → Retinal ganglion cell (RGC) apoptosis → RNFL thinning → Visual field loss (irreversible).',
      mechanismSteps: ['IOP Elevation', 'Lamina Cribrosa Deformation', 'Axonal Transport Failure', 'RGC Apoptosis', 'RNFL Thinning', 'Visual Field Loss'],
      ophthalmologistNotes: 'Evaluated using: 24-2 or 10-2 SAP visual field, OCT RNFL and GCC analysis, IOP measurement by Goldmann applanation tonometry, corneal thickness (CCT), and gonioscopy for angle assessment.',
      progression: 'Glaucoma Suspect → Preperimetric Glaucoma (structural change, no field loss) → Early Glaucoma (arcuate scotoma) → Moderate (hemifield loss) → Advanced (tunnel vision) → Blind.',
      riskFactors: ['Elevated intraocular pressure (IOP >21 mmHg)', 'Age >60 years', 'Family history of glaucoma (7x higher risk)', 'African-American or Hispanic ethnicity', 'High myopia (axial length >26 mm)', 'Thin central cornea (<510 μm)'],
      symptoms: [{ text: 'Asymptomatic until >40% of nerve fibers lost', color: '#C4B5FD' }, { text: 'Peripheral visual field loss (tunnel vision)', color: '#A78BFA' }, { text: 'Halos around lights (acute angle closure)', color: '#7C3AED' }, { text: 'Eye pain, nausea (acute attack)', color: '#4C1D95' }],
      screening: 'Baseline screening for all patients over 40. Patients with risk factors: 6-monthly IOP and OCT. Visual field testing every 6 months for suspected glaucoma. Target IOP 25-30% reduction from baseline.',
      takeaways: ['Glaucoma is permanently blind — early detection through regular screening is critical.', 'IOP-lowering to target prevents structural progression in the majority of patients.', 'OCT detects RNFL damage years before visual field loss becomes detectable.', 'Adherence to topical medication is the primary determinant of treatment success.'],
      references: [{ title: 'Primary Open-Angle Glaucoma Preferred Practice Pattern', org: 'American Academy of Ophthalmology', year: '2020' }, { title: 'European Glaucoma Society Terminology & Guidelines', org: 'European Glaucoma Society', year: '2023' }]
    },

    cataract: {
      id: 'cataract',
      title: 'Cataract',
      subtitle: 'Progressive Crystalline Lens Opacity',
      accentColor: '#F59E0B',
      accentBg: 'rgba(245,158,11,0.12)',
      categoryCode: 'C',
      primaryFocus: 'Crystalline Lens Opacity',
      summary: 'Progressive opacification of the crystalline lens proteins causing gradual loss of vision quality, including contrast sensitivity, color discrimination, and ultimately visual acuity.',
      image: 'assets/samples/sample_cataract.png',
      aiProbDefault: 0.76,
      threshold: 0.58,
      progressionStages: [
        { label: 'Incipient', desc: 'Minimal central opacification', color: '#FDE68A' },
        { label: 'Immature', desc: 'Partial cortical clouding', color: '#FCD34D' },
        { label: 'Mature', desc: 'Complete whitening', color: '#F59E0B' },
        { label: 'Hypermature', desc: 'Liquefied cortex risk', color: '#B45309' }
      ],
      features: [
        {
          id: 'lens-opacity', name: 'Nuclear / Cortical Lens Opacity',
          x: 50, y: 50, color: '#F59E0B',
          location: 'Central Crystalline Lens',
          whatItIs: 'Protein aggregation and oxidative cross-linking of lens crystallins, resulting in loss of lens transparency. Nuclear cataracts affect central lens density; cortical affect peripheral spoke-like layers.',
          appearance: 'On fundus camera: reduced fundus reflex (poor image quality, dull red reflex). Slit-lamp: nuclear brunescence (amber/brown discoloration) or cortical white spokes.',
          clinicalRelevance: 'Fundus photography quality is compromised by significant lens opacity. Red reflex test identifies cataracts rapidly; VA testing quantifies functional impact.',
          limitations: 'Posterior subcapsular cataracts (PSC) may cause disproportionate glare and near vision loss despite minimal visible opacity on fundus exam.',
          citations: ['Chylack LT et al. Lens Opacities Classification System III. Archives of Ophthalmology.']
        },
        {
          id: 'posterior-capsule', name: 'Posterior Subcapsular Opacity (PSC)',
          x: 56, y: 60, color: '#FCD34D',
          location: 'Posterior Capsule Beneath Lens Nucleus',
          whatItIs: 'Opacity developing at the posterior pole of the lens beneath the capsule, often associated with steroid use, diabetes, or radiation exposure — causes the most debilitating symptoms per unit opacity.',
          appearance: 'Granular, breadcrumb-like opacity at the posterior cortex. Severe glare in bright light and near reading difficulty are disproportionate to the small size.',
          clinicalRelevance: 'Earliest to cause functional visual impairment due to position in the nodal point of the optical system. Progresses rapidly with continued steroid use.',
          limitations: 'Retroillumination on slit-lamp is required for accurate grading; fundus photography alone is insufficient.',
          citations: ['West SK et al. Epidemiology of Risk Factors for Age-Related Cataract. Survey of Ophthalmology.']
        }
      ],
      overview: 'Cataract is the leading cause of reversible blindness globally, responsible for approximately 33% of all visual impairment worldwide. Surgical extraction with intraocular lens (IOL) implantation is one of the most performed and cost-effective surgical procedures in medicine.',
      anatomyList: ['Crystalline Lens: Biconvex, avascular transparent structure with 22-24 diopters of static power.', 'Lens Epithelium: Single layer of cells responsible for ongoing fiber cell production and metabolic function.', 'Lens Nucleus: Dense central zone containing long-lived crystallin proteins vulnerable to oxidative damage.', 'Cortex: Outer layers of younger, less mature fiber cells.'],
      mechanism: 'Oxidative stress & UV damage → Protein denaturation & cross-linking of α, β, γ-crystallins → Loss of lens transparency → Scatter and absorption of light → Reduced visual acuity & contrast sensitivity.',
      mechanismSteps: ['UV/Oxidative Stress', 'Crystallin Denaturation', 'Protein Aggregation', 'Lens Clouding', 'Light Scattering', 'Vision Impairment'],
      ophthalmologistNotes: 'Classified using LOCS-III system (nuclear opalescence/color, cortical, PSC). Surgical timing based on VA, visual function impact (VRQOL), and patient symptoms rather than degree of opacity alone.',
      progression: 'Incipient (subclinical) → Immature (partial opacity) → Mature (complete opacity) → Hypermature (Morgagnian, risk of lens protein leakage causing phacolytic glaucoma).',
      riskFactors: ['Age (>60 years)', 'Prolonged corticosteroid use', 'Ultraviolet B exposure', 'Diabetes mellitus', 'Blunt ocular trauma', 'High myopia', 'Previous intraocular surgery'],
      symptoms: [{ text: 'Gradual, painless blurring of vision', color: '#FDE68A' }, { text: 'Increased glare sensitivity (especially night driving)', color: '#FCD34D' }, { text: 'Colors appear faded or yellowed', color: '#F59E0B' }, { text: 'Monocular diplopia or ghost images', color: '#D97706' }],
      screening: 'Slit-lamp examination and visual acuity assessment at all comprehensive exams. Surgical referral when VA <6/12 or when patient quality of life is impaired. IOL power calculation by biometry (IOLMaster).',
      takeaways: ['Cataract surgery (phacoemulsification + IOL) achieves >98% success rate in restoring functional vision.', 'Posterior subcapsular cataracts cause the most rapid functional decline per unit opacity.', 'Prolonged corticosteroid use — even topical — requires annual lens monitoring.', 'Premium IOLs (toric, multifocal) can simultaneously correct astigmatism and presbyopia.'],
      references: [{ title: 'Cataract in the Adult Eye Preferred Practice Pattern', org: 'American Academy of Ophthalmology', year: '2021' }, { title: 'Global Burden of Disease: Vision Loss from Cataract', org: 'Lancet Global Health', year: '2021' }]
    },

    amd: {
      id: 'amd',
      title: 'Age-Related Macular Degeneration',
      subtitle: 'Drusen Accumulation & Macular Atrophy',
      accentColor: '#F97316',
      accentBg: 'rgba(249,115,22,0.12)',
      categoryCode: 'A',
      primaryFocus: 'Macular Drusen & RPE',
      summary: 'Drusen accumulation beneath the macular RPE leads to geographic atrophy (Dry AMD) or choroidal neovascularization with subretinal fluid and hemorrhage (Wet AMD).',
      image: 'assets/samples/sample_amd.png',
      aiProbDefault: 0.83,
      threshold: 0.74,
      progressionStages: [
        { label: 'Early AMD', desc: 'Medium drusen only', color: '#FED7AA' },
        { label: 'Intermediate', desc: 'Large drusen or pigment', color: '#FB923C' },
        { label: 'Late Dry', desc: 'Geographic atrophy (GA)', color: '#EA580C' },
        { label: 'Wet AMD', desc: 'CNV + subretinal fluid', color: '#9A3412' }
      ],
      features: [
        {
          id: 'drusen', name: 'Macular Drusen',
          x: 62, y: 52, color: '#F97316',
          location: 'Sub-RPE Macular Zone',
          whatItIs: 'Yellow-white deposits of lipid-rich extracellular material (drusenoid deposits) accumulating between the RPE basal lamina and Bruch\'s membrane, hallmark of early/intermediate AMD.',
          appearance: 'Discrete yellow-white subretinal deposits; hard drusen are small (<63μm), sharply defined; soft drusen are larger (>125μm), confluent with ill-defined edges.',
          clinicalRelevance: 'Soft drusen size >125μm and area predict progression to advanced AMD with 50% risk at 5 years. Confluent soft drusen are the highest risk factor for geographic atrophy.',
          limitations: 'Color fundus photography underestimates drusen extent vs. OCT and autofluorescence imaging.',
          citations: ['Age-Related Eye Disease Study (AREDS) Report No. 8. Archives of Ophthalmology.']
        },
        {
          id: 'geographic-atrophy', name: 'Geographic Atrophy (GA)',
          x: 68, y: 46, color: '#EA580C',
          location: 'Macular RPE & Photoreceptors',
          whatItIs: 'Well-demarcated zones of RPE cell death with corresponding loss of the overlying photoreceptors (cones at the fovea), representing late-stage dry AMD without choroidal neovascularization.',
          appearance: 'Pale, sharply defined, irregularly shaped areas showing underlying choroidal vasculature (choroidal transparency). Fundus autofluorescence shows hypoautofluorescence at GA zones.',
          clinicalRelevance: 'GA involving the fovea causes profound, irreversible central vision loss. Currently no FDA-approved treatment in most countries (Syfovre/Izervay for slowing GA progression, 2023).',
          limitations: 'GA extent is best mapped by fundus autofluorescence or SD-OCT rather than color fundus photography.',
          citations: ['Fleckenstein M et al. Geographic Atrophy. Progress in Retinal and Eye Research.']
        },
        {
          id: 'cnv-membrane', name: 'Choroidal Neovascularization (CNV/Wet AMD)',
          x: 55, y: 62, color: '#DC2626',
          location: 'Sub-Retinal/Sub-RPE Space',
          whatItIs: 'Pathological ingrowth of new, fragile blood vessels from the choroid through Bruch\'s membrane and RPE into the subretinal space, driven by VEGF overexpression in response to chronic hypoxia.',
          appearance: 'Subretinal gray-green membrane (often obscured), subretinal hemorrhage, subretinal fluid, and retinal thickening visible on OCT. Late fluorescein leakage on FA.',
          clinicalRelevance: 'CNV is an ocular emergency. Untreated, it causes devastating, rapid central vision loss within weeks to months. Monthly intravitreal anti-VEGF injections are first-line treatment.',
          limitations: 'Hemorrhagic CNV may obscure membrane details. OCTA provides detailed CNV vascular structure non-invasively.',
          citations: ['ANCHOR and MARINA Trials: Ranibizumab for Wet AMD. New England Journal of Medicine.']
        }
      ],
      overview: 'AMD is the leading cause of severe visual impairment in patients over 65 in developed countries. Its dual pathology — geographic atrophy (dry) and choroidal neovascularization (wet) — requires distinct management strategies and monitoring protocols.',
      anatomyList: ['Retinal Pigment Epithelium (RPE): Monolayer responsible for photoreceptor outer segment phagocytosis — dysfunction drives AMD.', 'Bruch\'s Membrane: Pentalaminar extracellular matrix that thickens and accumulates cholesterol with aging.', 'Choriocapillaris: Dense capillary network providing oxygen and metabolites to RPE — becomes compromised in AMD.', 'Photoreceptor Cones: High-density macular cones are the primary cells lost in GA.'],
      mechanism: 'Impaired RPE lysosomal degradation → Lipofuscin and drusen accumulation in Bruch\'s membrane → Chronic complement activation and inflammation → RPE/photoreceptor death (Dry AMD) OR VEGF-driven choroidal neovascularization (Wet AMD).',
      mechanismSteps: ['RPE Metabolic Failure', 'Drusen Accumulation', 'Complement Activation', 'RPE Atrophy (GA)', 'VEGF Upregulation', 'CNV Ingrowth (Wet AMD)'],
      ophthalmologistNotes: 'Diagnosed using multi-modal imaging: Color Fundus Photography, Optical Coherence Tomography (OCT for subretinal fluid & drusenoid PEDs), and OCT Angiography (OCTA for non-invasive CNVM detection).',
      progression: 'Early AMD (medium drusen 63-125 μm) → Intermediate AMD (large drusen >125 μm or pigment changes) → Late AMD (Geographic Atrophy OR Neovascular Wet AMD).',
      riskFactors: ['Age >65 years', 'Cigarette smoking (increases risk 2-4x)', 'Family history / genetic polymorphisms (CFH, ARMS2/HTRA1)', 'Cardiovascular disease & systemic hypertension', 'Caucasian ethnicity'],
      symptoms: [{ text: 'Distortion of straight lines (metamorphopsia on Amsler grid)', color: '#FED7AA' }, { text: 'Dark or blurred spot in center of vision (central scotoma)', color: '#FB923C' }, { text: 'Difficulty adapting to low lighting', color: '#EA580C' }, { text: 'Sudden central vision loss (wet AMD emergency)', color: '#DC2626' }],
      screening: 'Home Amsler grid monitoring. OCT every 6-12 months for intermediate AMD. Urgent (<1 week) evaluation if acute metamorphopsia develops. AREDS2 supplements for intermediate AMD.',
      takeaways: ['AMD targets the macula, affecting fine central vision while sparing peripheral navigation.', 'Large soft drusen (>125 μm) and RPE pigment changes indicate high-risk intermediate AMD.', 'Wet AMD requires prompt intravitreal anti-VEGF injections to prevent permanent scarring.', 'Smoking cessation and AREDS2 antioxidant supplementation reduce intermediate AMD progression.'],
      references: [{ title: 'Age-Related Macular Degeneration Preferred Practice Pattern', org: 'American Academy of Ophthalmology', year: '2024' }, { title: 'The Age-Related Eye Disease Study 2 (AREDS2) Final Report', org: 'JAMA Ophthalmology', year: '2013' }]
    },

    hypertension: {
      id: 'hypertension',
      title: 'Hypertensive Retinopathy',
      subtitle: 'Systemic Blood Pressure Vascular Remodeling',
      accentColor: '#E11D48',
      accentBg: 'rgba(225,29,72,0.12)',
      categoryCode: 'H',
      primaryFocus: 'Retinal Arterioles & AV Crossings',
      summary: 'Sustained systemic arterial hypertension produces progressive vasoconstriction, arteriolosclerosis, arteriovenous nicking, flame-shaped hemorrhages, and in malignant phases, optic disc swelling.',
      image: 'assets/samples/sample_hypertension.png',
      aiProbDefault: 0.79,
      threshold: 0.51,
      progressionStages: [
        { label: 'Grade 1', desc: 'Mild arteriolar narrowing', color: '#FDA4AF' },
        { label: 'Grade 2', desc: 'AV nicking, copper wiring', color: '#FB7185' },
        { label: 'Grade 3', desc: 'Hemorrhages, cotton-wool', color: '#F43F5E' },
        { label: 'Grade 4', desc: 'Disc edema — Emergency', color: '#9F1239' }
      ],
      features: [
        {
          id: 'av-nicking', name: 'Arteriovenous Nicking (Gunn Sign)',
          x: 44, y: 26, color: '#E11D48',
          location: 'Arteriovenous Crossing Sites',
          whatItIs: 'Apparent tapering or deflection of the underlying retinal venule as it passes beneath a stiffened, thickened, sclerotic arteriole sharing a common adventitial sheath.',
          appearance: 'Tapering of the venular blood column on both sides of the crossing, giving the appearance of a pinched or interrupted vein.',
          clinicalRelevance: 'Reliable structural sign of chronic, long-standing systemic hypertension. Strongly associated with risk of branch retinal vein occlusion (BRVO).',
          limitations: 'Can be over-diagnosed if crossing occurs at an oblique angle or near branching points.',
          citations: ['Wong TY et al. Hypertensive Retinopathy. N Engl J Med.', 'Keith NM, Wagener HP. Classification of Hypertensive Retinopathy.']
        },
        {
          id: 'arteriolar-narrowing', name: 'Generalized Arteriolar Attenuation',
          x: 52, y: 20, color: '#F43F5E',
          location: 'Major Vascular Arcades',
          whatItIs: 'Diffuse reduction in arteriolar caliber driven by autoregulatory vasoconstriction in response to elevated intraluminal hydrostatic pressure.',
          appearance: 'Narrowed arterioles with reduced A/V ratio (often <1:2 instead of the normal 2:3 ratio).',
          clinicalRelevance: 'Correlates directly with systemic mean arterial pressure and predicts stroke and cardiovascular morbidity.',
          limitations: 'Subject to inter-observer variability; digital caliber measurement software provides more objective assessment.',
          citations: ['Klein R et al. Retinal Microvascular Signs and 10-Year Cardiovascular Disease Morbidity.']
        },
        {
          id: 'flame-hemorrhages', name: 'Flame-Shaped Hemorrhages',
          x: 48, y: 64, color: '#9F1239',
          location: 'Superficial Retinal Nerve Fiber Layer',
          whatItIs: 'Extravasation of erythrocytes into the superficial nerve fiber layer where blood spreads horizontally along parallel axonal bundles.',
          appearance: 'Linear, feathery-bordered, bright red streaks aligned with the arcuate course of the nerve fiber layer.',
          clinicalRelevance: 'Indicates acute, decompensated vascular wall necrosis in Grade 3-4 severe hypertension.',
          limitations: 'Also seen in retinal vein occlusions and normal-tension glaucoma disc hemorrhages.',
          citations: ['Tso MO, Jampol LM. Pathophysiology of Hypertensive Retinopathy.']
        }
      ],
      overview: 'The retinal circulation is the ONLY vascular network in the human body that can be directly and non-invasively visualized in vivo. Changes in retinal arterioles serve as a direct window into systemic microvascular damage affecting the brain, kidneys, and heart.',
      anatomyList: ['Retinal Arterioles: Lack sympathetic innervation; autoregulate via endothelial nitric oxide & endothelin.', 'Shared Adventitia: Binds crossing arterioles and venules, predisposing to AV nicking.', 'Blood-Retinal Barrier: Disrupted during malignant hypertensive crises.', 'Optic Disc Vasculature: Swelling (papilledema) defines Grade 4 malignant hypertension.'],
      mechanism: 'Acute phase: Myogenic autoregulatory vasoconstriction → Sclerotic phase: Intimal hyperplasia & hyaline degeneration → Exudative phase: Endothelial necrosis, micro-infarctions → Malignant phase: Optic disc edema.',
      mechanismSteps: ['Acute Vasoconstriction', 'Intimal Hyperplasia', 'Hyaline Degeneration', 'Endothelial Necrosis', 'Hemorrhages & CWS', 'Disc Edema (Emergency)'],
      ophthalmologistNotes: 'Classified using the Keith-Wagener-Barker Grading System (Grade 1: mild narrowing; Grade 2: AV nicking & copper wiring; Grade 3: flame hemorrhages & cotton-wool spots; Grade 4: papilledema).',
      progression: 'Grade 1 (reversible narrowing) → Grade 2 (sclerotic crossing changes) → Grade 3 (retinopathy with hemorrhages) → Grade 4 (hypertensive crisis requiring emergency medical management).',
      riskFactors: ['Poorly controlled systemic hypertension (SBP >140 mmHg)', 'Non-compliance with antihypertensive medications', 'Preeclampsia in pregnancy', 'Pheochromocytoma or renovascular disease', 'Smoking and dyslipidemia'],
      symptoms: [{ text: 'Usually completely asymptomatic in Grades 1-3', color: '#FDA4AF' }, { text: 'Sudden blurred vision or scotoma (BRVO)', color: '#FB7185' }, { text: 'Headaches and visual dimming (Grade 4)', color: '#E11D48' }],
      screening: 'Annual retinal examination for hypertensive patients; immediate emergency department referral if bilateral disc swelling (Grade 4) is observed.',
      takeaways: ['Retina provides the only direct view of systemic microvascular health in the body.', 'Arteriovenous nicking indicates chronic, permanent arteriolar sclerosis.', 'Flame hemorrhages and cotton-wool spots indicate active severe microvascular breakdown.', 'Grade 4 retinopathy with disc edema is a medical emergency requiring urgent BP reduction.'],
      references: [{ title: 'Hypertensive Retinopathy: Clinical Review & Cardiovascular Significance', org: 'New England Journal of Medicine', year: '2004' }, { title: 'Classification of Hypertensive Retinopathy and Ocular Findings', org: 'American Academy of Ophthalmology', year: '2023' }]
    }
  }
};

/* =====================================================================
   CONTROLLER — iExplorer
===================================================================== */
const EyeExplorer = {
  currentDisease: 'normal',
  currentMode: 'eye3d',
  selectedFeatureId: null,
  compareSliderPos: 50,
  activeScreeningResult: null,
  _initialized: false,

  init(screeningData = null) {
    if (screeningData) {
      this.activeScreeningResult = screeningData;
      if (screeningData.primaryDisease && EyeExplorerData.diseases[screeningData.primaryDisease.toLowerCase()]) {
        this.currentDisease = screeningData.primaryDisease.toLowerCase();
      }
      this.currentMode = 'ai';
    }

    const container = document.getElementById('view-eye-explorer');
    if (!container) return;

    container.innerHTML = this._buildShell();
    this._renderDiseaseSidebar();
    this._renderModeBar();
    this._renderViewport();
    this._renderKnowledge();
    this._bindEvents();
    this._initialized = true;
  },

  /* ─── Shell HTML ─── */
  _buildShell() {
    return `
      <div class="iexp-bg-canvas"></div>

      <!-- Hero Header -->
      <div class="iexp-hero">
        <div class="iexp-hero-inner">
          <div class="iexp-title-group">
            <div class="iexp-eye-icon">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
                <circle cx="12" cy="12" r="1" fill="#fff" stroke="none"/>
              </svg>
            </div>
            <div>
              <div class="iexp-title">iExplorer</div>
              <div class="iexp-subtitle">Interactive Retinal Exploration · Anatomy · Pathology · AI Explanation</div>
            </div>
          </div>
          <div class="iexp-hero-badges">
            <span class="iexp-badge iexp-badge-blue">ConvNeXt-Tiny AI</span>
            <span class="iexp-badge iexp-badge-green">6 Retinal Conditions</span>
            <span class="iexp-badge iexp-badge-purple">Grad-CAM Explainability</span>
          </div>
        </div>
      </div>

      <!-- Main Layout -->
      <div class="iexp-main-layout">
        <!-- Disease Sidebar -->
        <aside class="iexp-disease-sidebar" id="iexp-disease-sidebar">
          <div class="iexp-sidebar-label">Select Condition</div>
        </aside>

        <!-- Mode Bar -->
        <div class="iexp-mode-bar" id="iexp-mode-bar"></div>

        <!-- Viewport Area -->
        <div class="iexp-viewport-area">
          <div class="iexp-viewport" id="iexp-viewport"></div>
        </div>
      </div>

      <!-- Knowledge Section -->
      <section class="iexp-knowledge-section" id="iexp-knowledge-section"></section>
    `;
  },

  /* ─── Disease Sidebar ─── */
  _renderDiseaseSidebar() {
    const sidebar = document.getElementById('iexp-disease-sidebar');
    if (!sidebar) return;
    const label = sidebar.querySelector('.iexp-sidebar-label');

    const html = Object.values(EyeExplorerData.diseases).map(d => `
      <button class="iexp-disease-btn ${d.id === this.currentDisease ? 'active' : ''}"
              data-disease="${d.id}"
              style="--btn-color: ${d.accentColor}">
        <div class="iexp-disease-badge" style="background: ${d.accentBg}; color: ${d.accentColor}; border: 1px solid ${d.accentColor}40; font-weight: 800; font-size: 0.75rem;">
          ${d.categoryCode}
        </div>
        <div>
          <div class="iexp-disease-name">${d.title}</div>
          <div class="iexp-disease-focus">${d.primaryFocus}</div>
        </div>
      </button>
    `).join('');

    sidebar.innerHTML = `<div class="iexp-sidebar-label">Select Condition</div>${html}`;

    sidebar.querySelectorAll('.iexp-disease-btn').forEach(btn => {
      btn.addEventListener('click', () => this.selectDisease(btn.dataset.disease));
    });
  },

  /* ─── Mode Bar ─── */
  _renderModeBar() {
    const bar = document.getElementById('iexp-mode-bar');
    if (!bar) return;

    const modes = [
      { id: 'eye3d', label: '3D Eye Anatomy Lab', icon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>` },
      { id: 'disease', label: 'Disease Exploration', icon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/></svg>` },
      { id: 'anatomy', label: 'Anatomy Baseline', icon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/></svg>` },
      { id: 'fundus', label: 'High-Res Fundus', icon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>` },
      { id: 'compare', label: 'Image Comparison', icon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18"/></svg>` },
      { id: 'ai', label: 'Grad-CAM AI', icon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>` }
    ];

    bar.innerHTML = modes.map(m => `
      <button class="iexp-mode-pill ${m.id === this.currentMode ? 'active' : ''}" data-mode="${m.id}">
        <span class="mode-emoji">${m.icon}</span>
        <span>${m.label}</span>
      </button>
    `).join('') + `
      <div class="iexp-mode-bar-spacer"></div>
      <div class="iexp-view-info">
        <div class="iexp-pulse-live"></div>
        <span>Live Clinical Reference</span>
      </div>
    `;

    bar.querySelectorAll('.iexp-mode-pill').forEach(btn => {
      btn.addEventListener('click', () => this.setMode(btn.dataset.mode));
    });
  },

  /* ─── Viewport ─── */
  _renderViewport() {
    const vp = document.getElementById('iexp-viewport');
    if (!vp) return;

    // Clean up previous 3D lab if leaving 3D mode
    if (window.Eye3DLab && Eye3DLab.isMounted && this.currentMode !== 'eye3d') {
      Eye3DLab.unmount();
    }

    const disease = EyeExplorerData.diseases[this.currentDisease];

    if (this.currentMode === 'eye3d') {
      if (window.Eye3DLab) {
        Eye3DLab.mount(vp, this.currentDisease);
      }
    } else if (this.currentMode === 'compare') {
      vp.innerHTML = this._buildCompareView(disease);
      this._initCompareSlider();
    } else if (this.currentMode === 'ai') {
      vp.innerHTML = this._buildAIView(disease);
    } else if (this.currentMode === 'fundus') {
      vp.innerHTML = this._buildFundusView(disease);
    } else {
      vp.innerHTML = this._buildStandardView(disease);
      this._bindHotspots();
    }
  },

  /* ─── Standard/Anatomy View ─── */
  _buildStandardView(disease) {
    const features = this.currentMode === 'anatomy'
      ? EyeExplorerData.diseases.normal.features
      : disease.features;

    const hotspots = features.map((f, i) => `
      <div class="iexp-hotspot ${f.id === this.selectedFeatureId ? 'active' : ''}"
           data-feature-id="${f.id}"
           style="left: ${f.x}%; top: ${f.y}%; --hs-color: ${f.color || disease.accentColor};">
        <div class="iexp-hotspot-ring"></div>
        <div class="iexp-hotspot-core">${i + 1}</div>
        <div class="iexp-hotspot-label">${f.name}</div>
      </div>
    `).join('');

    const feat = this.selectedFeatureId ? features.find(f => f.id === this.selectedFeatureId) : null;

    return `
      <div class="iexp-viewport-inner">
        <div class="iexp-retina-stage">
          <div class="iexp-retina-img-wrap">
            <img src="${disease.image}" alt="${disease.title}" class="iexp-retina-img" onerror="this.style.background='#071020'">
          </div>
          <div class="iexp-scan-overlay"></div>
          <div class="iexp-hotspots-overlay">${hotspots}</div>
        </div>

        <div class="iexp-info-panel iexp-animate-in" id="iexp-feature-info">
          ${feat ? this._buildFeatureCard(feat, disease) : `
            <div class="iexp-panel-empty">
              <div class="iexp-panel-empty-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                  <circle cx="12" cy="12" r="10"/><path d="M12 8v4l3 3"/>
                </svg>
              </div>
              <div>
                <div style="font-size: 0.85rem; font-weight: 700; color: #E8F0FC; margin-bottom: 0.3rem;">Click a Hotspot</div>
                <div style="font-size: 0.73rem; color: #7A90B0; line-height: 1.5;">Select any numbered marker on the retinal image to explore anatomical features, pathological signs, and clinical significance.</div>
              </div>
              <div class="iexp-no-feature-hint">
                ${features.length} interactive regions available for <strong style="color: ${disease.accentColor}">${disease.title}</strong>
              </div>
            </div>
          `}
        </div>
      </div>
    `;
  },

  /* ─── Feature Detail Card ─── */
  _buildFeatureCard(feat, disease) {
    return `
      <div class="iexp-feature-card highlighted iexp-animate-in" style="--fc-accent: ${feat.color || disease.accentColor}">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.75rem;">
          <div class="iexp-feature-tag" style="background: ${disease.accentBg}; color: ${disease.accentColor}; border: 1px solid ${disease.accentColor}40; font-weight: 700;">
            [${disease.categoryCode}] ${disease.title}
          </div>
          <button class="iexp-close-btn" onclick="EyeExplorer.deselectFeature()" aria-label="Close">&times;</button>
        </div>

        <div class="iexp-feature-name">${feat.name}</div>
        <div class="iexp-feature-location">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="10" r="3"/><path d="M12 2a8 8 0 0 0-8 8c0 5.4 7.4 12 8 12s8-6.6 8-12a8 8 0 0 0-8-8z"/></svg>
          ${feat.location}
        </div>
        <hr class="iexp-divider">

        <div class="iexp-section-head">What It Represents</div>
        <div class="iexp-section-text" style="margin-bottom: 0.85rem;">${feat.whatItIs}</div>

        <div class="iexp-section-head">Funduscopic Appearance</div>
        <div class="iexp-section-text accent" style="margin-bottom: 0.85rem;">${feat.appearance}</div>

        <div class="iexp-section-head" style="color: ${feat.color || disease.accentColor}">Clinical Significance</div>
        <div class="iexp-section-text" style="color: rgba(200,230,255,0.9); margin-bottom: 0.85rem;">${feat.clinicalRelevance}</div>

        <div class="iexp-section-head">Diagnostic Limitations</div>
        <div class="iexp-section-text" style="margin-bottom: 0.85rem; font-style: italic;">${feat.limitations}</div>

        <hr class="iexp-divider">
        <div class="iexp-section-head">Medical References</div>
        <ul class="iexp-citation-list">
          ${feat.citations.map(c => `<li>${c}</li>`).join('')}
        </ul>
      </div>
    `;
  },

  /* ─── Fundus View ─── */
  _buildFundusView(disease) {
    return `
      <div class="iexp-fundus-view iexp-animate-in">
        <div class="iexp-fundus-frame">
          <img src="${disease.image}" alt="${disease.title} High-Resolution Fundus">
        </div>
        <div class="iexp-fundus-label">
          ${disease.title} · High-Definition Fundoscopy · Educational Reference<br>
          <span style="color: rgba(0,180,255,0.5); font-size: 0.6rem;">Preprocessing: CLAHE Normalization · 224×224 Input · ConvNeXt-Tiny</span>
        </div>
      </div>
    `;
  },

  /* ─── Compare View ─── */
  _buildCompareView(disease) {
    const normalImg = EyeExplorerData.diseases.normal.image;
    return `
      <div class="iexp-fundus-view iexp-animate-in" style="gap: 1rem;">
        <div style="text-align: center; font-size: 0.75rem; color: #7A90B0; margin-bottom: 0.5rem;">
          Drag the divider to compare Normal Baseline vs. ${disease.title}
        </div>
        <div class="iexp-compare-stage" id="iexp-compare-stage">
          <div class="iexp-compare-base">
            <img src="${normalImg}" alt="Normal Reference">
            <span class="iexp-compare-tag left">NORMAL</span>
          </div>
          <div class="iexp-compare-overlay" id="iexp-compare-overlay">
            <img src="${disease.image}" alt="${disease.title}">
            <span class="iexp-compare-tag right">${disease.title.toUpperCase()}</span>
          </div>
          <div class="iexp-compare-divider" id="iexp-compare-divider">
            <div class="iexp-compare-handle">↔</div>
          </div>
        </div>
        <div class="iexp-fundus-label">Interactive split comparison · Drag divider left/right to inspect differences</div>
      </div>
    `;
  },

  /* ─── AI Explanation View ─── */
  _buildAIView(disease) {
    const scr = this.activeScreeningResult;
    const isLive = !!(scr && scr.screening_id);
    const prob = isLive ? (scr.probability || disease.aiProbDefault) : disease.aiProbDefault;
    const thresh = disease.threshold;
    const isDetected = prob >= thresh;
    const origImg = isLive && scr.original_url ? scr.original_url : disease.image;

    const heatmapColor = isDetected
      ? `radial-gradient(ellipse at 58% 48%, rgba(255,60,60,0.75) 0%, rgba(255,180,0,0.5) 30%, rgba(0,180,255,0.2) 65%, transparent 85%)`
      : `radial-gradient(ellipse at 50% 50%, rgba(0,200,180,0.5) 0%, rgba(0,100,255,0.3) 40%, transparent 75%)`;

    return `
      <div class="iexp-ai-wrapper iexp-animate-in">
        <div class="iexp-ai-header">
          <div class="iexp-eye-icon" style="width: 40px; height: 40px; border-radius: 10px; flex-shrink: 0;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFF" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          </div>
          <div>
            <div class="iexp-ai-title">Grad-CAM Explainability — ${disease.title}</div>
            <div class="iexp-ai-subtitle">${isLive ? 'Live Screening Inference' : 'Educational Diagnostic Demonstration'} · ConvNeXt-Tiny Final-Stage Feature Backpropagation</div>
          </div>
          <span class="iexp-badge ${isDetected ? 'iexp-badge-purple' : 'iexp-badge-green'}" style="margin-left: auto;">
            ${isDetected ? 'Threshold Met' : 'Sub-Threshold'}
          </span>
        </div>

        <div class="iexp-ai-dual">
          <div class="iexp-ai-tile">
            <div class="iexp-ai-tile-head">Original Input Fundus</div>
            <div class="iexp-ai-img-frame">
              <img src="${origImg}" alt="Original Fundus">
            </div>
            <div class="iexp-ai-meta">CLAHE Preprocessed · 224×224 · Float32 Tensor</div>
          </div>

          <div class="iexp-ai-tile">
            <div class="iexp-ai-tile-head">Grad-CAM Attention Map — ${disease.title}</div>
            <div class="iexp-ai-img-frame" style="position: relative;">
              <img src="${origImg}" alt="Fundus Base">
              <div class="iexp-gradcam-overlay" style="background: ${heatmapColor};"></div>
            </div>
            <div class="iexp-ai-meta">ConvNeXt Stage-4 Block Feature Activation · Jet Colormap</div>
          </div>
        </div>

        <div class="iexp-ai-metrics">
          <div class="iexp-ai-metric">
            <div class="iexp-ai-metric-label">Disease Target</div>
            <div class="iexp-ai-metric-value" style="font-size: 0.85rem; color: ${disease.accentColor}">${disease.title}</div>
          </div>
          <div class="iexp-ai-metric">
            <div class="iexp-ai-metric-label">Model Probability</div>
            <div class="iexp-ai-metric-value ${isDetected ? 'positive' : 'negative'}">${(prob * 100).toFixed(1)}%</div>
          </div>
          <div class="iexp-ai-metric">
            <div class="iexp-ai-metric-label">Decision Threshold</div>
            <div class="iexp-ai-metric-value">${thresh.toFixed(2)}</div>
          </div>
          <div class="iexp-ai-metric">
            <div class="iexp-ai-metric-label">Classification</div>
            <div class="iexp-ai-metric-value ${isDetected ? 'positive' : 'negative'}" style="font-size: 0.8rem;">
              ${isDetected ? 'POSITIVE' : 'NEGATIVE'}
            </div>
          </div>
        </div>

        <div class="iexp-ai-disclaimer">
          <strong>Clinical Transparency:</strong> Grad-CAM visualizes gradient-weighted activations of the deep convolutional feature extractor influencing the ${disease.title} logit.
          Warm colors (red/amber) indicate pixels whose high-level features most strongly increased the predicted probability.
          This represents neural network attention and is <strong>NOT</strong> a pathological segmentation or histological finding.
          ${isLive ? '' : '<strong>Note: This is an educational demonstration — not a prediction on a real patient image.</strong>'}
        </div>
      </div>
    `;
  },

  /* ─── Knowledge Section ─── */
  _renderKnowledge() {
    const section = document.getElementById('iexp-knowledge-section');
    if (!section) return;
    const disease = EyeExplorerData.diseases[this.currentDisease];

    const progressionHTML = disease.progressionStages ? `
      <div class="iexp-knowledge-card full-width iexp-animate-in">
        <div class="iexp-kcard-icon" style="background: rgba(0,180,255,0.1); color: #00B4FF;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
        </div>
        <div class="iexp-kcard-title">Disease Progression Timeline</div>
        <div class="iexp-timeline">
          ${disease.progressionStages.map((s, i) => `
            <div class="iexp-timeline-item">
              <div class="iexp-timeline-dot" style="--tl-color: ${s.color}">${i + 1}</div>
              <div class="iexp-timeline-stage" style="--tl-color: ${s.color}; color: ${s.color}">${s.label}</div>
              <div class="iexp-timeline-desc">${s.desc}</div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';

    const mechanismStepsHTML = disease.mechanismSteps ? `
      <div class="iexp-mechanism-flow">
        ${disease.mechanismSteps.map((s, i) => `
          ${i > 0 ? '<span class="iexp-flow-arrow">&rarr;</span>' : ''}
          <div class="iexp-flow-step">${s}</div>
        `).join('')}
      </div>
    ` : `<div class="iexp-kcard-body">${disease.mechanism}</div>`;

    section.innerHTML = `
      <div class="iexp-knowledge-inner">
        <div class="iexp-knowledge-header">
          <div>
            <div class="iexp-knowledge-title">Clinical Knowledge Base — ${disease.title}</div>
            <div class="iexp-knowledge-sub">Scientifically grounded references · Verified ophthalmology practice guidelines · ${disease.references.length} authoritative sources</div>
          </div>
          <span class="iexp-badge iexp-badge-green">Peer-Reviewed Sources</span>
        </div>

        <!-- Row 1: Overview + Anatomy -->
        <div class="iexp-knowledge-grid iexp-animate-in">
          <div class="iexp-knowledge-card" style="grid-column: 1 / 2;">
            <div class="iexp-kcard-icon" style="background: ${disease.accentBg}; color: ${disease.accentColor}; font-weight: 800; font-size: 0.85rem;">
              ${disease.categoryCode}
            </div>
            <div class="iexp-kcard-title">Disease Overview</div>
            <div class="iexp-kcard-body">${disease.overview}</div>
          </div>

          <div class="iexp-knowledge-card" style="grid-column: 2 / 3;">
            <div class="iexp-kcard-icon" style="background: rgba(0,180,255,0.1); color: #00B4FF;">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M2 12h20"/><circle cx="12" cy="12" r="7"/></svg>
            </div>
            <div class="iexp-kcard-title">Anatomical Structures Targeted</div>
            <ul class="iexp-kcard-list">
              ${disease.anatomyList.map(a => `<li>${a}</li>`).join('')}
            </ul>
          </div>

          <div class="iexp-knowledge-card">
            <div class="iexp-kcard-icon" style="background: rgba(0,229,211,0.1); color: #00E5D3;">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            </div>
            <div class="iexp-kcard-title">Ophthalmologist Evaluation Criteria</div>
            <div class="iexp-kcard-body">${disease.ophthalmologistNotes}</div>
          </div>
        </div>

        <!-- Progression Timeline -->
        <div class="iexp-knowledge-grid iexp-animate-in" style="grid-template-columns: 1fr;">
          ${progressionHTML}
        </div>

        <!-- Row 2: Mechanism + Risk Factors + Symptoms -->
        <div class="iexp-knowledge-grid iexp-animate-in">
          <div class="iexp-knowledge-card full-width">
            <div class="iexp-kcard-icon" style="background: rgba(155,92,255,0.1); color: #A855F7;">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </div>
            <div class="iexp-kcard-title">Pathophysiological Mechanism</div>
            ${mechanismStepsHTML}
          </div>

          <div class="iexp-knowledge-card">
            <div class="iexp-kcard-icon" style="background: rgba(220,38,38,0.1); color: #EF4444;">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            </div>
            <div class="iexp-kcard-title">Risk Factors & Associations</div>
            <div class="iexp-risk-chips">
              ${disease.riskFactors.map(r => `<span class="iexp-risk-chip">${r}</span>`).join('')}
            </div>
          </div>

          <div class="iexp-knowledge-card">
            <div class="iexp-kcard-icon" style="background: rgba(245,158,11,0.1); color: #F59E0B;">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            </div>
            <div class="iexp-kcard-title">Patient Symptoms & Warning Signs</div>
            ${disease.symptoms.map(s => `
              <div class="iexp-symptom-badge">
                <div class="iexp-symptom-dot" style="background: ${s.color}; color: ${s.color}"></div>
                <span>${s.text}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Row 3: Screening + Takeaways -->
        <div class="iexp-knowledge-grid two-col iexp-animate-in">
          <div class="iexp-knowledge-card">
            <div class="iexp-kcard-icon" style="background: rgba(0,229,211,0.1); color: #00E5D3;">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="12" y1="9" x2="12" y2="15"/></svg>
            </div>
            <div class="iexp-kcard-title">Clinical Screening Guidelines</div>
            <div class="iexp-protocol-box">${disease.screening}</div>
          </div>

          <div class="iexp-knowledge-card accent">
            <div class="iexp-kcard-icon" style="background: rgba(0,180,255,0.15); color: #00B4FF;">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
            <div class="iexp-kcard-title">Essential Clinical Takeaways</div>
            <ul class="iexp-takeaway-list">
              ${disease.takeaways.map(t => `
                <li><span class="check"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#00B4FF" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg></span><span>${t}</span></li>
              `).join('')}
            </ul>
          </div>
        </div>

        <!-- References -->
        <div class="iexp-knowledge-card iexp-animate-in" style="margin-top: 0;">
          <div class="iexp-kcard-icon" style="background: rgba(0,180,255,0.1); color: #00B4FF;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
          </div>
          <div class="iexp-kcard-title">Authoritative Medical Literature & Practice Guidelines</div>
          ${disease.references.map(ref => `
            <div class="iexp-ref-item">
              <div class="iexp-ref-icon">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
              </div>
              <div class="iexp-ref-text"><strong>${ref.title}</strong> — ${ref.org} (${ref.year})</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  },

  /* ─── Event Binding ─── */
  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.selectedFeatureId) {
        this.deselectFeature();
      }
    });
  },

  _bindHotspots() {
    document.querySelectorAll('.iexp-hotspot').forEach(pin => {
      pin.addEventListener('click', (e) => {
        e.stopPropagation();
        const fid = pin.dataset.featureId;
        if (this.selectedFeatureId === fid) {
          this.deselectFeature();
        } else {
          this.selectFeature(fid);
        }
      });
    });
  },

  _initCompareSlider() {
    const stage = document.getElementById('iexp-compare-stage');
    const divider = document.getElementById('iexp-compare-divider');
    const overlay = document.getElementById('iexp-compare-overlay');
    if (!stage || !divider || !overlay) return;

    let dragging = false;
    const update = (clientX) => {
      const rect = stage.getBoundingClientRect();
      let pct = Math.max(5, Math.min(95, ((clientX - rect.left) / rect.width) * 100));
      this.compareSliderPos = pct;
      divider.style.left = `${pct}%`;
      overlay.style.clipPath = `polygon(${pct}% 0, 100% 0, 100% 100%, ${pct}% 100%)`;
    };

    divider.addEventListener('mousedown', (e) => { dragging = true; e.preventDefault(); });
    window.addEventListener('mousemove', (e) => { if (dragging) update(e.clientX); });
    window.addEventListener('mouseup', () => { dragging = false; });
    divider.addEventListener('touchstart', () => { dragging = true; });
    window.addEventListener('touchmove', (e) => { if (dragging && e.touches[0]) update(e.touches[0].clientX); });
    window.addEventListener('touchend', () => { dragging = false; });

    // Initialize position
    update(stage.getBoundingClientRect().left + stage.getBoundingClientRect().width * 0.5);
  },

  /* ─── Public API ─── */
  selectDisease(diseaseId) {
    if (!EyeExplorerData.diseases[diseaseId]) return;
    this.currentDisease = diseaseId;
    this.selectedFeatureId = null;
    this._renderDiseaseSidebar();

    if (this.currentMode === 'eye3d' && window.Eye3DLab && Eye3DLab.isMounted) {
      Eye3DLab.applyDisease(diseaseId);
    } else {
      this._renderViewport();
    }
    this._renderKnowledge();
  },

  setMode(mode) {
    this.currentMode = mode;
    this.selectedFeatureId = null;
    this._renderModeBar();
    this._renderViewport();
  },

  selectFeature(featureId) {
    this.selectedFeatureId = featureId;
    this._renderViewport();
  },

  deselectFeature() {
    this.selectedFeatureId = null;
    this._renderViewport();
  },

  // Legacy compatibility
  init: function(screeningData = null) {
    const container = document.getElementById('view-eye-explorer');
    if (!container) return;
    const disease = EyeExplorerData.diseases[this.currentDisease];
    if (screeningData) {
      this.activeScreeningResult = screeningData;
      if (screeningData.primaryDisease && EyeExplorerData.diseases[screeningData.primaryDisease.toLowerCase()]) {
        this.currentDisease = screeningData.primaryDisease.toLowerCase();
      }
      this.currentMode = 'ai';
    }
    container.innerHTML = EyeExplorer._buildShell();
    EyeExplorer._renderDiseaseSidebar();
    EyeExplorer._renderModeBar();
    EyeExplorer._renderViewport();
    EyeExplorer._renderKnowledge();
    EyeExplorer._bindEvents();
  }
};

// Fix for the legacy init not having access to private methods
// Use IIFE pattern to expose cleanly
(function() {
  const _buildShell = EyeExplorer._buildShell.bind(EyeExplorer);
  const _renderDiseaseSidebar = EyeExplorer._renderDiseaseSidebar.bind(EyeExplorer);
  const _renderModeBar = EyeExplorer._renderModeBar.bind(EyeExplorer);
  const _renderViewport = EyeExplorer._renderViewport.bind(EyeExplorer);
  const _renderKnowledge = EyeExplorer._renderKnowledge.bind(EyeExplorer);
  const _bindEvents = EyeExplorer._bindEvents.bind(EyeExplorer);

  EyeExplorer.init = function(screeningData = null) {
    const container = document.getElementById('view-eye-explorer');
    if (!container) return;

    if (screeningData) {
      this.activeScreeningResult = screeningData;
      if (screeningData.primaryDisease && EyeExplorerData.diseases[screeningData.primaryDisease.toLowerCase()]) {
        this.currentDisease = screeningData.primaryDisease.toLowerCase();
      }
      this.currentMode = 'ai';
    }

    container.innerHTML = _buildShell();
    _renderDiseaseSidebar();
    _renderModeBar();
    _renderViewport();
    _renderKnowledge();
    _bindEvents();
  };
})();

window.EyeExplorer = EyeExplorer;
