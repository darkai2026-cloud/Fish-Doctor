import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Search } from "lucide-react";
import { loadAuthUser } from "@/lib/farm-profile";

export const Route = createFileRoute("/guide")({
  head: () => ({
    meta: [
      { title: "Fish Guide — Fish Doctor" },
      { name: "description", content: "Complete fish manual: origin, water quality, feeding, and disease care." },
    ],
  }),
  component: GuidePage,
});

interface FishManual {
  id: string;
  name: string;
  scientific: string;
  origin: string;
  about: string;
  water: string;
  feeding: string;
  diseases: string;
  breeding: string;
}

const FISH_MANUALS: FishManual[] = [
  {
    id: "tilapia",
    name: "Nile Tilapia",
    scientific: "Oreochromis niloticus",
    origin: "Native to the Nile River basin, East and West Africa (including Ghana's Volta basin), and widely farmed across tropical freshwater ponds.",
    about: "Hardy, fast-growing omnivorous fish prized for firm white meat and high tolerance of pond conditions. They are active daytime feeders and thrive in warm, green-water ponds.",
    water: "Temperature: 25–30°C · pH: 6.5–8.5 · Dissolved Oxygen: >4 mg/L · Ammonia: 0 ppm (toxic above 0.05 ppm unionized).",
    feeding: "Feed 2–3 times daily at 3–5% of body weight. Use 32–38% protein floating pellets for fingerlings and 28–30% for growers.",
    diseases: "Watch for Streptococcus (pop-eye, erratic swimming), Columnaris (white mouth/saddleback), and Ich (white spots). Maintain clean water and avoid overcrowding.",
    breeding: "Mouthbrooders: females incubate fertilized eggs in their mouths for 10–14 days. Separate fry into nursery ponds to prevent cannibalism.",
  },
  {
    id: "catfish",
    name: "African Catfish",
    scientific: "Clarias gariepinus",
    origin: "Native across Africa and the Middle East, inhabiting rivers, swamps, and floodplains.",
    about: "Scaleless, air-breathing fish with an accessory breathing organ that lets them survive low-oxygen water. Fast growers that require grading by size to prevent cannibalism.",
    water: "Temperature: 24–30°C · pH: 6.5–8.0 · Dissolved Oxygen: >3 mg/L (can breathe air, but grows best with good aeration).",
    feeding: "High-protein diet: 40–45% protein for juveniles, 35–38% for adults. Feed 2–3 times daily, mostly in morning and evening.",
    diseases: "Susceptible to crack-head disease (vitamin C/mineral deficiency), bacterial ulceration, and fungal infections after rough handling.",
    breeding: "Induced spawning in hatcheries using pituitary or synthetic hormone; eggs hatch in 24–30 hours at 27°C.",
  },
  {
    id: "mudfish",
    name: "African Mudfish",
    scientific: "Clarias anguillaris",
    origin: "West and North Africa, common in Niger, Chad, and Volta river systems.",
    about: "Closely related to the African Catfish, known for extreme resilience in muddy or seasonal ponds and rich flavor.",
    water: "Temperature: 24–29°C · pH: 6.5–7.8 · Tolerates turbid water, but regular partial water changes boost growth.",
    feeding: "Omnivorous carnivore: floating pellets (35–40% protein) supplemented with small invertebrates or kitchen/farm protein scraps.",
    diseases: "Skin ulcers from sharp pond edges and external parasites (Trichodina). Keep pond bottoms clean of rotting feed.",
    breeding: "Naturally spawns during rainy season floods; hatchery-bred via hormone induction.",
  },
  {
    id: "carp",
    name: "Common Carp",
    scientific: "Cyprinus carpio",
    origin: "Originally from Eurasia (Danube & Black Sea basins), now farmed worldwide in earthen ponds.",
    about: "Bottom-dwelling omnivore that roots in pond sediment. Gentle, long-lived, and often raised in polyculture with Tilapia.",
    water: "Temperature: 20–28°C · pH: 6.8–8.2 · Dissolved Oxygen: >5 mg/L.",
    feeding: "Sinking or slow-sinking pellets (25–32% protein), grains, and natural pond benthos. Feed twice daily.",
    diseases: "Koi Herpesvirus (KHV), Spring Viremia of Carp, and anchor worms. Quarantine all new stock for 14 days.",
    breeding: "Spawns in spring/warm rains on submerged vegetation or spawning mats; adhesive eggs hatch in 3–4 days.",
  },
  {
    id: "pangasius",
    name: "Pangasius (Basa)",
    scientific: "Pangasianodon hypophthalmus",
    origin: "Mekong and Chao Phraya river basins in Southeast Asia.",
    about: "Streamlined, schooling catfish that grows rapidly in deep ponds and cages. Can gulp air at the surface.",
    water: "Temperature: 24–30°C · pH: 6.5–7.5 · Dissolved Oxygen: >3.5 mg/L.",
    feeding: "Floating pellets (28–32% protein) twice daily. Avoid overfeeding to prevent fatty liver.",
    diseases: "Bacillary Necrosis of Pangasius (BNP) and red spot disease. Keep stocking density balanced and water fresh.",
    breeding: "Migratory river spawner; commercially bred using hormone induction in hatcheries.",
  },
  {
    id: "koi",
    name: "Koi",
    scientific: "Cyprinus rubrofuscus",
    origin: "Bred in Japan from wild Asian carp in the 19th century (Niigata Prefecture).",
    about: "Ornamental pond fish valued for vivid patterns and calm, social behavior. Can recognize their keeper and live 25+ years.",
    water: "Temperature: 15–25°C · pH: 7.0–8.0 · Dissolved Oxygen: >6 mg/L · Needs strong biological filtration.",
    feeding: "Color-enhancing floating pellets in warm months; switch to wheat-germ low-protein feed below 12°C.",
    diseases: "Ulcer disease, fin rot, anchor worms, and gill flukes. Test ammonia and nitrite weekly.",
    breeding: "Spawns on spawning brushes in spring; sort fry early for pattern quality.",
  },
  {
    id: "goldfish",
    name: "Goldfish",
    scientific: "Carassius auratus",
    origin: "Domesticated in China over 1,000 years ago from wild Prussian carp.",
    about: "Hardy freshwater fish suited for backyard ponds and tanks. Social and curious, they produce heavy waste and need good filtration.",
    water: "Temperature: 18–24°C · pH: 7.0–7.8 · Ammonia/Nitrite: 0 ppm.",
    feeding: "Sinking or pre-soaked pellets (30% protein) + occasional blanched peas/greens to prevent swim bladder issues.",
    diseases: "Swim bladder disorder, Ich, fin rot, and dropsy (pinecone scales). Never overfeed.",
    breeding: "Egg-scatterers triggered by a slight rise in spring water temperature.",
  },
  {
    id: "trout",
    name: "Rainbow Trout",
    scientific: "Oncorhynchus mykiss",
    origin: "Native to cold-water tributaries of the Pacific Ocean in North America and Asia.",
    about: "High-value cold-water carnivore requiring crystal-clear, flowing, oxygen-rich water.",
    water: "Temperature: 10–18°C (stressed above 21°C) · pH: 6.5–8.0 · Dissolved Oxygen: >7 mg/L.",
    feeding: "High-protein carnivore pellets (42–48% protein) fed 2–4 times daily.",
    diseases: "Furunculosis, Ich, and Saprolegnia fungus. Sensitive to low oxygen and warm water.",
    breeding: "Cool-water spawner; eggs are stripped and incubated in dark hatching trays.",
  },
];

const SECTIONS = [
  { key: "origin",   heading: "Where They Come From" },
  { key: "about",    heading: "About & Behavior" },
  { key: "water",    heading: "Water & Habitat" },
  { key: "feeding",  heading: "Feeding & Growth" },
  { key: "diseases", heading: "Diseases & Care" },
  { key: "breeding", heading: "Breeding & Stocking" },
] as const;

function GuidePage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<FishManual | null>(null);

  useEffect(() => {
    if (!loadAuthUser()) {
      void navigate({ to: "/signup", replace: true });
    }
  }, [navigate]);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? FISH_MANUALS.filter(
        f => f.name.toLowerCase().includes(q) || f.scientific.toLowerCase().includes(q)
      )
    : FISH_MANUALS;

  /* ── Detail note view ── */
  if (selected) {
    return (
      <div className="min-h-dvh bg-background font-sans text-foreground">
        <div className="mx-auto min-h-dvh max-w-[420px] px-4 pt-5 pb-10">
          {/* Header */}
          <header className="flex items-center gap-3 mb-6">
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Back to list"
              className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft shrink-0"
            >
              <ArrowLeft className="size-5" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-primary">{selected.name}</h1>
              <p className="text-xs italic text-muted-foreground">{selected.scientific}</p>
            </div>
          </header>

          {/* Note body */}
          <div className="space-y-5">
            {SECTIONS.map(({ key, heading }) => (
              <div key={key}>
                <h2 className="text-sm font-bold text-primary mb-1">{heading}</h2>
                <p className="text-sm text-foreground leading-relaxed">{selected[key]}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* ── List view ── */
  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] px-4 pt-5 pb-10">
        <header className="flex items-center gap-3 mb-4">
          <Link to="/" aria-label="Back" className="grid size-9 place-items-center rounded-full bg-card text-primary shadow-soft shrink-0">
            <ArrowLeft className="size-5" />
          </Link>
          <div className="flex items-center gap-2">
            <BookOpen className="size-5 text-mind" />
            <h1 className="text-lg font-bold text-primary">Fish Guide</h1>
          </div>
        </header>

        <div className="relative mb-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search any fish species…"
            className="w-full rounded-2xl border border-body/15 bg-card py-2.5 pl-10 pr-4 text-sm text-primary outline-none placeholder:text-muted-foreground/60 focus:border-primary"
          />
        </div>

        <ul className="divide-y divide-body/10">
          {filtered.map(fish => (
            <li key={fish.id}>
              <button
                type="button"
                onClick={() => setSelected(fish)}
                className="flex w-full items-center justify-between py-3 text-left"
              >
                <div>
                  <p className="text-sm font-semibold text-primary">{fish.name}</p>
                  <p className="text-xs italic text-muted-foreground">{fish.scientific}</p>
                </div>
                <span className="text-muted-foreground text-lg leading-none">›</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
