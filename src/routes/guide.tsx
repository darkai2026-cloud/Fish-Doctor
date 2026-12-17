import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Search } from "lucide-react";
import { loadAuthUser } from "@/lib/farm-profile";
import { PageSkeleton } from "@/components/PageSkeleton";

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
  // ── Original 8 ──────────────────────────────────────────────────────────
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
  // ── 50 New Species ───────────────────────────────────────────────────────
  {
    id: "grass-carp",
    name: "Grass Carp",
    scientific: "Ctenopharyngodon idella",
    origin: "Native to major rivers of eastern Asia, particularly the Amur and Pearl River basins in China and Russia. Now introduced on every continent for weed control and aquaculture.",
    about: "A large, fast-growing herbivore that consumes aquatic vegetation at remarkable rates, making it invaluable for biological weed control in ponds. Active swimmer that prefers the mid-water column and leaps readily when startled.",
    water: "Temperature: 20–30°C · pH: 6.5–8.5 · Dissolved Oxygen: >4 mg/L · Ammonia: <0.05 ppm unionized.",
    feeding: "Primarily aquatic macrophytes, terrestrial grasses, and leafy vegetables; supplement with 28–30% protein pellets when vegetation is scarce. Feed once to twice daily.",
    diseases: "Susceptible to grass carp reovirus (causing hemorrhagic disease), bacterial gill disease, and Ichthyophthirius (white spot). Maintain good aeration and avoid overcrowding.",
    breeding: "Does not reproduce in still ponds; spawns in fast-flowing rivers or via hormone induction in hatcheries. Eggs are semi-buoyant and require flowing water to hatch.",
  },
  {
    id: "silver-carp",
    name: "Silver Carp",
    scientific: "Hypophthalmichthys molitrix",
    origin: "Native to major rivers of eastern Asia from the Amur basin south to the Pearl River in China. Introduced globally as a filter-feeder in polyculture systems.",
    about: "Filter-feeding planktivore that clarifies water by consuming phytoplankton and zooplankton. Known for leaping dramatically out of the water when disturbed by boat engines.",
    water: "Temperature: 20–30°C · pH: 6.5–8.5 · Dissolved Oxygen: >4 mg/L · Tolerates moderate turbidity.",
    feeding: "Filters phytoplankton, zooplankton, and fine detritus through gill rakers. No supplemental feeding needed in productive ponds; benefits from fertilization to boost natural productivity.",
    diseases: "Vulnerable to bacterial septicemia and spring viremia. Regular pond water exchange and avoiding high stocking density reduce risk.",
    breeding: "Migratory river spawner; commercial hatcheries use hypophysation (hormone injection) to strip and fertilize eggs. Eggs are semi-buoyant and hatch in 20–40 hours.",
  },
  {
    id: "bighead-carp",
    name: "Bighead Carp",
    scientific: "Hypophthalmichthys nobilis",
    origin: "Native to lowland rivers of eastern China; widely introduced across Asia, Europe, and North America for polyculture and water quality management.",
    about: "Large filter-feeder with a distinctive large head and low-set eyes. It consumes zooplankton more heavily than silver carp, making the two species complementary in polyculture ponds.",
    water: "Temperature: 18–30°C · pH: 6.5–8.5 · Dissolved Oxygen: >4 mg/L.",
    feeding: "Zooplankton and phytoplankton filtered through gill rakers; no pelleted feed required in well-fertilized ponds. Pond fertilization with organic manure sustains natural food.",
    diseases: "Bacterial hemorrhagic septicemia and anchor worms (Lernaea). Routine pond disinfection and quarantine of new stock prevent outbreaks.",
    breeding: "Cannot spawn in still water; hatchery production relies on hormone injection, hand-stripping, and incubation in Zoug jars or McDonald hatching jars.",
  },
  {
    id: "blue-tilapia",
    name: "Blue Tilapia",
    scientific: "Oreochromis aureus",
    origin: "Native to the Jordan River, Nile, Niger, and Senegal River systems in North and West Africa. Introduced to aquaculture operations in the Americas and Middle East.",
    about: "Cold-tolerant tilapia species with a blue-grey sheen; slightly more aggressive than Nile tilapia and commonly hybridized to produce all-male fry. Tolerates salinities up to 20 ppt.",
    water: "Temperature: 20–30°C (tolerates down to 8°C short-term) · pH: 7.0–9.0 · Dissolved Oxygen: >3 mg/L.",
    feeding: "Omnivore; floating pellets 28–32% protein fed twice daily at 2–4% body weight. Grazes on algae and detritus in earthen ponds.",
    diseases: "Streptococcosis, Ich, and Columnaris. Its cold tolerance means it can be treated with brief chilling to reduce parasite loads in controlled settings.",
    breeding: "Mouthbrooder; females hold eggs and larvae in the mouth for 10–14 days. Hybridizes with Nile tilapia for all-male monosex culture.",
  },
  {
    id: "mozambique-tilapia",
    name: "Mozambique Tilapia",
    scientific: "Oreochromis mossambicus",
    origin: "Native to coastal rivers of southeastern Africa from Mozambique to South Africa's KwaZulu-Natal. One of the earliest tilapia species introduced globally for aquaculture.",
    about: "Highly adaptable tilapia that tolerates brackish water up to 36 ppt and poor water quality. Smaller bodied than Nile tilapia but extremely hardy; considered invasive in many tropical regions.",
    water: "Temperature: 20–35°C · pH: 6.0–9.0 · Dissolved Oxygen: >2 mg/L · Tolerates salinity to 36 ppt.",
    feeding: "Opportunistic omnivore consuming algae, detritus, aquatic insects, and commercial pellets (25–30% protein). Feed twice daily at 2–3% body weight.",
    diseases: "Epizootic Ulcerative Syndrome (EUS), Streptococcus, and columnaris. Resistant to many common freshwater parasites.",
    breeding: "Prolific mouthbrooder; sexually matures at 3–5 months. Use all-male stocking to control populations and prevent stunting.",
  },
  {
    id: "snakehead",
    name: "Giant Snakehead",
    scientific: "Channa micropeltes",
    origin: "Native to Indochina and the Malay Archipelago, inhabiting large rivers, lakes, and swamps from Thailand to Borneo.",
    about: "Largest snakehead species, reaching over 1 m and 20 kg. Aggressive apex predator with accessory air-breathing; bright red-and-black juveniles fade to grey-green in adults.",
    water: "Temperature: 24–30°C · pH: 5.5–7.5 · Dissolved Oxygen: >3 mg/L (can breathe atmospheric air).",
    feeding: "Obligate carnivore; juveniles eat live feeder fish, gradually trained to frozen fish pieces and high-protein (45–50%) carnivore pellets. Feed once daily.",
    diseases: "Bacterial ulceration, columnaris, and internal parasites (trematodes). Aggressive conspecifics cause wounds that become infected; individual rearing is preferred.",
    breeding: "Build circular floating nests of aquatic vegetation; both parents guard eggs and fry vigorously. Naturally spawns in warm months.",
  },
  {
    id: "striped-snakehead",
    name: "Striped Snakehead",
    scientific: "Channa striata",
    origin: "Widespread across South and Southeast Asia, from India and Sri Lanka through Southeast Asia to southern China. Inhabits rice paddies, ponds, and slow rivers.",
    about: "Hardy air-breathing predator widely consumed in Asia and Africa. Adapts readily to pond culture, tolerates poor water quality, and is prized for its medicinal wound-healing reputation.",
    water: "Temperature: 22–30°C · pH: 6.0–8.0 · Dissolved Oxygen: >2 mg/L (breathes air at surface).",
    feeding: "Carnivore; small fish, frogs, and invertebrates in the wild. In culture, feeds on trash fish or moist pellets (40–45% protein). Train to dry pellets gradually.",
    diseases: "Bacterial hemorrhagic septicemia, Aeromonas infections, and anchor worms. Good water management prevents most outbreaks.",
    breeding: "Builds foam or vegetation nests at the water surface; pairs guard eggs and fry for 2–3 weeks. Induced breeding is practiced in hatcheries.",
  },
  {
    id: "walking-catfish",
    name: "Walking Catfish",
    scientific: "Clarias batrachus",
    origin: "Native to South and Southeast Asia, from India through Indochina and the Malay Archipelago. Widely farmed across Asia and introduced inadvertently to Florida.",
    about: "Air-breathing catfish named for its ability to migrate overland between water bodies on rainy nights using its pectoral spines. Extremely tolerant of oxygen-depleted water.",
    water: "Temperature: 24–30°C · pH: 6.0–8.0 · Dissolved Oxygen: >1 mg/L (supplemented by air breathing).",
    feeding: "Omnivore; accepts a wide range of feeds including low-cost aquaculture pellets (35–40% protein), farm by-products, and invertebrates. Feed twice daily.",
    diseases: "Bacterial ulceration, Saprolegnia fungus, and Trichodina parasites. Overcrowding accelerates disease; screen pond edges to prevent escape.",
    breeding: "Nest-builder; excavates mud nests in shallow water. Both parents guard eggs. Hatchery production via hormone injection is routine.",
  },
  {
    id: "sharptooth-catfish",
    name: "Sharptooth Catfish",
    scientific: "Clarias gariepinus",
    origin: "Native across sub-Saharan Africa and the Levant, inhabiting rivers, floodplains, ponds, and even semi-arid water sources.",
    about: "Known as Sharptooth Catfish in southern Africa — the same species as African Catfish. Recognized as the backbone of African aquaculture for its extraordinary growth rate and hardiness.",
    water: "Temperature: 24–30°C · pH: 6.5–8.0 · Dissolved Oxygen: >3 mg/L · Tolerates hypoxic conditions via accessory air breathing.",
    feeding: "High-protein pellets (40–45% protein for juveniles, 32–38% for growers) fed 2–3 times daily at 3–5% body weight. Supplement with farm waste proteins if available.",
    diseases: "Crack-head disease (EUS), bacterial ulceration, and Trichodina at high stocking densities. Grade fish regularly to prevent cannibalism.",
    breeding: "Hatchery-induced spawning using carp pituitary extract or synthetic hormone; eggs hatch in 24–30 hours at 27°C.",
  },
  {
    id: "nile-perch",
    name: "Nile Perch",
    scientific: "Lates niloticus",
    origin: "Native to the Congo, Niger, Senegal, and Volta river basins and Lake Chad; controversially introduced to Lake Victoria in the 1950s.",
    about: "One of the world's largest freshwater fish, reaching 200 kg. A voracious apex predator commercially important in East and West Africa; Lake Victoria Nile perch is a major export commodity.",
    water: "Temperature: 22–28°C · pH: 6.5–8.5 · Dissolved Oxygen: >5 mg/L.",
    feeding: "Obligate carnivore; juveniles eat invertebrates and small fish, adults consume fish almost exclusively. High-protein (45–50%) sinking pellets or trash fish in culture.",
    diseases: "Bacterial ulceration, Aeromonas septicemia, and fin rot. High stocking density increases aggression and wound infections.",
    breeding: "Pelagic broadcast spawner; females release up to 16 million floating eggs. Hatchery breeding uses hormone induction; larvae require rotifers and Artemia as first feed.",
  },
  {
    id: "victoria-perch",
    name: "Victoria Perch",
    scientific: "Lates niloticus",
    origin: "Marketed as 'Victoria Perch' when harvested from Lake Victoria (Uganda, Kenya, Tanzania). Biologically identical to Nile Perch.",
    about: "The Lake Victoria population of Nile Perch, famous for the white, mild, boneless fillet exported to Europe and Asia. Supports the livelihoods of millions of fishers and processors around Lake Victoria.",
    water: "Temperature: 22–28°C · pH: 7.0–8.5 · Dissolved Oxygen: >5 mg/L · Lake Victoria averages 24–26°C.",
    feeding: "Carnivore; in the lake feeds on haplochromine cichlids and other fish. Farmed juveniles accept high-protein pellets (45–50%) and trash fish.",
    diseases: "Bacterial gill disease and ulcers common in caged culture. Cage site selection with strong water flow reduces disease pressure.",
    breeding: "Pelagic broadcast spawner; eggs float and hatch in 20–24 hours. Cage aquaculture operations on Lake Victoria source juveniles from wild capture or hatcheries.",
  },
  {
    id: "vundu-catfish",
    name: "Vundu Catfish",
    scientific: "Heterobranchus longifilis",
    origin: "Native to major river systems of tropical Africa including the Congo, Niger, Volta, Nile, and Lake Tanganyika drainages.",
    about: "One of Africa's largest freshwater catfish, reaching up to 1.5 m and 55 kg. Air-breathing like Clarias relatives, it is prized for its firm, flavorful flesh and increasingly targeted for aquaculture.",
    water: "Temperature: 24–30°C · pH: 6.5–8.0 · Dissolved Oxygen: >3 mg/L · Tolerates low oxygen via accessory breathing organ.",
    feeding: "Omnivorous carnivore; accepts trash fish, offal, and high-protein aquaculture pellets (40–45% protein). Feed once or twice daily.",
    diseases: "Bacterial ulcers, Saprolegnia, and Ichthyophthirius. Similar disease profile to Clarias catfish; grading prevents cannibalism injuries.",
    breeding: "Breeds during rainy season in flooded areas; hatchery production via pituitary hormone injection mirrors African Catfish protocols.",
  },
  {
    id: "labeo-carp",
    name: "Labeo Carp",
    scientific: "Labeo rohita / Labeo coubie",
    origin: "Labeo rohita (Rohu) is native to South Asian rivers; Labeo coubie is a West African species from the Niger, Volta, and Senegal basins widely eaten in Ghana and Nigeria.",
    about: "Herbivorous-to-omnivorous bottom-feeders with a distinctive thick-lipped, downturned mouth adapted for grazing on periphyton and detritus. Important food fish across both regions.",
    water: "Temperature: 22–32°C · pH: 6.5–8.0 · Dissolved Oxygen: >4 mg/L.",
    feeding: "Grazes on algae, detritus, and supplementary sinking pellets (28–32% protein). Responds well to pond fertilization; feed twice daily.",
    diseases: "Argulosis (fish louse), Aeromonas bacterial infections, and EUS. Maintain pond hygiene and avoid overfeeding.",
    breeding: "Migratory river spawner; hatchery breeding via hormone injection and incubation in circular tanks is well established.",
  },
  {
    id: "milkfish",
    name: "Milkfish",
    scientific: "Chanos chanos",
    origin: "Found throughout the Indo-Pacific from East Africa to Hawaii, inhabiting coastal mangroves, estuaries, and open sea. The national fish of the Philippines.",
    about: "Hardy euryhaline fish that tolerates fresh, brackish, and full seawater. The backbone of Philippine and Indonesian aquaculture ('bangus'), valued for its rich flavor despite numerous small bones.",
    water: "Temperature: 23–32°C · pH: 6.5–8.5 · Dissolved Oxygen: >3 mg/L · Salinity: 0–35 ppt.",
    feeding: "Filter-feeder and benthic grazer on algae and detritus ('lab-lab') in ponds. Supplement with rice bran, soybean, or formulated pellets (25–30% protein).",
    diseases: "Bacterial spotting, Ichthyophthirius in freshwater, and viral nervous necrosis in marine settings. Good water quality management is the primary preventive.",
    breeding: "Spawns in the open ocean; fry migrate to coastal nurseries. Hatchery production via hormone-induced spawning is now commercially established in the Philippines.",
  },
  {
    id: "asian-sea-bass",
    name: "Asian Sea Bass (Barramundi)",
    scientific: "Lates calcarifer",
    origin: "Native to the Indo-Pacific, from the Persian Gulf through South and Southeast Asia to northern Australia. Inhabits coastal waters, estuaries, and freshwater rivers.",
    about: "Protandrous hermaphrodite that begins life as male and transitions to female at 3–4 years. Fast-growing, euryhaline predator with excellent flesh quality and wide commercial appeal.",
    water: "Temperature: 26–32°C · pH: 7.0–8.5 · Dissolved Oxygen: >5 mg/L · Salinity: 0–35 ppt.",
    feeding: "Obligate carnivore; trained to floating pellets (45–50% protein) in hatcheries. Feed twice daily at 1–3% body weight; FCR below 1.5.",
    diseases: "Viral nervous necrosis (VNN), bacterial hemorrhagic septicemia, and lymphocystis. VNN vaccination is now standard in commercial hatcheries.",
    breeding: "Spawns in estuaries and coastal waters; hormone-induced spawning in hatcheries is routine. Larvae fed rotifers and Artemia for 30 days before weaning to pellets.",
  },
  {
    id: "grouper",
    name: "Tiger Grouper",
    scientific: "Epinephelus fuscoguttatus",
    origin: "Distributed across the Indo-Pacific from the Red Sea to the Pacific Islands, inhabiting coral reefs and rocky coastal areas.",
    about: "High-value marine carnivore prized across Southeast Asia and China. Grows to 100 cm; popular for live fish trade, commanding premium prices in Hong Kong and Chinese restaurants.",
    water: "Temperature: 25–32°C · pH: 7.8–8.3 · Dissolved Oxygen: >5 mg/L · Salinity: 25–35 ppt.",
    feeding: "Carnivore; trash fish or moist pellets (48–52% protein) in sea cages. Feed once daily; overfeeding rapidly degrades water quality in cage environments.",
    diseases: "Viral nervous necrosis (VNN), Cryptocaryon (marine Ich), bacterial ulceration, and sea lice. Cage hygiene and biosecurity are critical.",
    breeding: "Protogynous hermaphrodite; hatchery production via hormone induction. Larvae require rotifers and Artemia; juvenile supply has historically relied on wild capture.",
  },
  {
    id: "red-snapper",
    name: "Red Snapper",
    scientific: "Lutjanus campechanus / Lutjanus argentimaculatus",
    origin: "L. campechanus is native to the Gulf of Mexico and western Atlantic; L. argentimaculatus (mangrove red snapper) spans the Indo-Pacific from East Africa to Fiji.",
    about: "Commercial marine fish prized for firm, sweet white flesh. Mangrove red snapper is the principal farmed species in Southeast Asia, tolerating low salinity and adapting to cage culture.",
    water: "Temperature: 24–32°C · pH: 7.8–8.3 · Dissolved Oxygen: >5 mg/L · Salinity: 5–35 ppt.",
    feeding: "Carnivore; trash fish or high-protein pellets (45–50% protein) fed once daily in sea cages. Train juveniles to pellets early to reduce trash fish dependency.",
    diseases: "Vibriosis, Cryptocaryon, and bacterial fin rot. Rotation of cage sites prevents sediment buildup and pathogen accumulation.",
    breeding: "Pelagic broadcast spawner; hatchery production established in Southeast Asia using hormone induction. Larvae require live feeds for first 2–3 weeks.",
  },
  {
    id: "pompano",
    name: "Golden Pompano",
    scientific: "Trachinotus blochii",
    origin: "Found throughout the Indo-Pacific from East Africa to Fiji, inhabiting sandy coastal waters and estuaries. One of the most commercially important marine cage-culture species in Southeast Asia.",
    about: "Fast-growing, deep-bodied marine fish reaching harvest size (500 g) in just 5–6 months in sea cages. Excellent flesh quality and high market value make it a leading cage aquaculture species in China and Southeast Asia.",
    water: "Temperature: 24–32°C · pH: 7.8–8.3 · Dissolved Oxygen: >5 mg/L · Salinity: 15–35 ppt.",
    feeding: "Carnivore; trained readily to floating pellets (42–48% protein). Feed twice daily at 2–4% body weight; excellent FCR of 1.2–1.5.",
    diseases: "Cryptocaryon (marine white spot), vibriosis, and monogenean gill flukes. Maintain good water flow through cages and avoid overstocking.",
    breeding: "Pelagic spawner; hatchery production well established in China and Southeast Asia. Larvae transition from rotifers to Artemia to microdiets over 30 days.",
  },
  {
    id: "yellowfin-tuna",
    name: "Yellowfin Tuna",
    scientific: "Thunnus albacares",
    origin: "Circumtropical, found in deep oceanic waters across the Atlantic, Indian, and Pacific Oceans. Farmed experimentally in sea cages in the Pacific and Mediterranean.",
    about: "One of the most commercially valuable tuna species. Farming is challenging due to their large size, high oxygen demand, and sensitivity to handling. Full-cycle aquaculture is ongoing in Japan, Australia, and Mexico.",
    water: "Temperature: 18–31°C · pH: 7.9–8.3 · Dissolved Oxygen: >6 mg/L · Salinity: 32–36 ppt · Requires very high water flow through large offshore cages.",
    feeding: "Obligate carnivore; fed mackerel, sardines, or high-protein pellets (55–60% protein). Feed continuously during daylight hours; FCR is high (~10:1 on wet feed).",
    diseases: "Bacterial septicemia, internal parasites, and traumatic injuries from net collisions at high speeds. Disease management focuses on biosecurity and low-stress handling.",
    breeding: "Full-cycle hatchery production achieved in Japan and a few commercial operations; most sea-cage operations still use wild-caught juveniles ('ranching').",
  },
  {
    id: "atlantic-salmon",
    name: "Atlantic Salmon",
    scientific: "Salmo salar",
    origin: "Native to the North Atlantic, from North America's eastern seaboard to northern Europe and Iceland. Farmed primarily in Norway, Chile, Scotland, and Canada.",
    about: "The world's most important farmed finfish by value. Anadromous by nature but raised entirely in sea cages; known for omega-3-rich flesh and efficient feed conversion.",
    water: "Temperature: 8–14°C (optimal) · pH: 6.5–8.0 · Dissolved Oxygen: >8 mg/L · Salinity: 28–34 ppt in sea cages.",
    feeding: "High-protein, high-fat carnivore pellets (40–45% protein, 28–32% fat); fed by automated feeders 24 hours a day. FCR typically 1.1–1.2.",
    diseases: "Sea lice (Lepeophtheirus salmonis), Infectious Salmon Anaemia (ISA), amoebic gill disease, and Yersinia ruckeri (enteric redmouth). Extensive vaccination and IPM protocols used.",
    breeding: "Eggs stripped in freshwater hatcheries in autumn; smolts transferred to sea cages after 1–2 years. Triploidy and all-female stocking prevent escapees from interbreeding.",
  },
  {
    id: "coho-salmon",
    name: "Coho Salmon",
    scientific: "Oncorhynchus kisutch",
    origin: "Native to Pacific coastal rivers from Alaska to Baja California; major farmed species in Chile, Norway, and Japan.",
    about: "Smaller than Atlantic salmon; matures faster (18 months to harvest in sea cages). Valued for firm, red-orange flesh and efficient conversion; important in Chilean export markets.",
    water: "Temperature: 8–16°C · pH: 6.5–8.0 · Dissolved Oxygen: >8 mg/L · Salinity: 25–34 ppt.",
    feeding: "High-protein, high-fat pellets (42–48% protein); automated feeding 2–4 times daily. Good FCR of 1.1–1.3 when managed well.",
    diseases: "Bacterial kidney disease (BKD), sea lice, and Ichthyophonus. Strict biosecurity between freshwater and sea phases reduces mortality.",
    breeding: "Eggs stripped in freshwater hatcheries; smolts sea-transferred at 6–12 months. Matures and dies after first spawning (semelparous).",
  },
  {
    id: "channel-catfish",
    name: "Channel Catfish",
    scientific: "Ictalurus punctatus",
    origin: "Native to central North America, from the Great Plains to the Gulf of Mexico. The most commercially important freshwater fish farmed in the United States.",
    about: "Hardy omnivore with barbels for taste-detecting food in murky water. Lacks scales; thrives in warm earthen ponds and tolerates a wide range of water conditions.",
    water: "Temperature: 20–30°C · pH: 6.5–8.5 · Dissolved Oxygen: >4 mg/L (stressed below 2 mg/L).",
    feeding: "High-protein floating pellets (28–36% protein) fed once daily at 2–3% body weight. Restrict feeding when water temperature exceeds 32°C or falls below 10°C.",
    diseases: "Enteric Septicemia of Catfish (ESC, caused by Edwardsiella ictaluri), columnaris, and Ichthyophthirius. ESC is the leading cause of economic loss in US catfish farming.",
    breeding: "Nest spawner; males guard eggs in hollow structures. Hatchery production via natural spawning in pen units or hormone induction; eggs hatched in paddle-wheel jars.",
  },
  {
    id: "blue-catfish",
    name: "Blue Catfish",
    scientific: "Ictalurus furcatus",
    origin: "Native to major river systems of central and eastern North America, from the Missouri and Ohio rivers to the Gulf of Mexico.",
    about: "Largest North American catfish species, reaching over 60 kg. Farmed less commonly than channel catfish but hybridized with it to produce fast-growing, disease-resistant 'blue-channel' hybrids.",
    water: "Temperature: 18–28°C · pH: 6.5–8.5 · Dissolved Oxygen: >4 mg/L.",
    feeding: "Omnivorous carnivore; accepts high-protein pellets (32–38% protein). Slower to wean to formulated feeds than channel catfish.",
    diseases: "Similar disease profile to channel catfish (ESC, columnaris). Hybrid offspring show improved disease resistance against ESC.",
    breeding: "Nest spawner in natural riverine habitat; hatchery hybridization with channel catfish requires hormone induction and artificial fertilization.",
  },
  {
    id: "largemouth-bass",
    name: "Largemouth Bass",
    scientific: "Micropterus salmoides",
    origin: "Native to eastern North America; introduced worldwide for sport fishing and pond management. Farmed in the USA and China.",
    about: "Iconic sport fish and efficient predator used in pond management to control forage fish populations. High-value aquaculture species in China where fillets are exported to premium markets.",
    water: "Temperature: 18–28°C · pH: 6.5–8.5 · Dissolved Oxygen: >5 mg/L.",
    feeding: "Obligate carnivore; juveniles require live feeder fish, then trained over 4–6 weeks to high-protein pellets (45–50% protein). Feed once daily.",
    diseases: "Bass Largemouth Virus (LMBV), bacterial ulceration, and Ichthyophthirius. Stress from handling and poor water quality are primary triggers.",
    breeding: "Male builds and guards a shallow gravel nest in spring. Hormone induction used in Chinese hatcheries; larvae raised in earthen nursery ponds.",
  },
  {
    id: "striped-bass",
    name: "Striped Bass",
    scientific: "Morone saxatilis",
    origin: "Native to the Atlantic coast of North America from the Gulf of St. Lawrence to the Gulf of Mexico. Anadromous, spawning in freshwater rivers.",
    about: "Prized sport and food fish known for distinctive horizontal stripes. Farmed in freshwater ponds and tanks after successful domestication in the 1980s; one parent of the popular Hybrid Striped Bass.",
    water: "Temperature: 16–26°C · pH: 6.5–8.0 · Dissolved Oxygen: >6 mg/L.",
    feeding: "Carnivore; high-protein sinking pellets (40–45% protein) fed twice daily. Effective FCR of 1.5–2.0.",
    diseases: "Bacterial diseases (Aeromonas, Mycobacterium), viral hemorrhagic septicemia, and columnaris. Stress from low oxygen or high temperatures heightens susceptibility.",
    breeding: "Hatchery breeding via hormone induction in spring; eggs and sperm stripped, fertilized, and incubated in hatching jars. Larvae fed live Artemia initially.",
  },
  {
    id: "hybrid-striped-bass",
    name: "Hybrid Striped Bass",
    scientific: "Morone chrysops × Morone saxatilis",
    origin: "An artificial hybrid between White Bass and Striped Bass, developed in US hatcheries in the 1960s and now farmed across North America.",
    about: "Grows faster and survives better than either parent species in pond conditions. The dominant farmed bass species in the US inland aquaculture industry, valued for mild white flesh.",
    water: "Temperature: 20–28°C · pH: 6.5–8.5 · Dissolved Oxygen: >5 mg/L.",
    feeding: "Carnivore trained to floating pellets (40–45% protein); feed twice daily at 2–3% body weight. FCR typically 1.5–2.0 in well-managed ponds.",
    diseases: "Bacterial gill disease, columnaris, and Ichthyophthirius. Prone to chronic low-oxygen stress in summer; emergency aeration is essential.",
    breeding: "Sterile; must be produced each generation by hormone-induced spawning of parental species in hatcheries. Striped Bass female × White Bass male for best survival.",
  },
  {
    id: "barramundi",
    name: "Barramundi",
    scientific: "Lates calcarifer",
    origin: "Native to the Indo-Pacific coastal and estuarine systems, from the Persian Gulf through South and Southeast Asia to northern Australia. Australia's premier farmed fish.",
    about: "Euryhaline protandrous hermaphrodite adaptable to freshwater ponds, brackish systems, and sea cages. Fast growth (500 g in 6 months), mild white flesh, and low omega-3 fat make it popular across global markets.",
    water: "Temperature: 26–32°C · pH: 7.0–8.5 · Dissolved Oxygen: >5 mg/L · Salinity: 0–35 ppt.",
    feeding: "Obligate carnivore; readily trains to floating pellets (45–50% protein). Feed twice daily; excellent FCR of 1.2–1.6.",
    diseases: "Viral nervous necrosis (VNN), bacterial hemorrhagic septicemia, and lymphocystis. VNN vaccination and strict biosecurity essential in hatcheries.",
    breeding: "Hatchery production via hormone induction; pair or mass spawning in circular tanks. Larvae fed rotifers and Artemia for 20–25 days before pellet weaning.",
  },
  {
    id: "jade-perch",
    name: "Jade Perch",
    scientific: "Scortum barcoo",
    origin: "Endemic to the Lake Eyre drainage system of inland Australia (Barcoo and Cooper Creek river systems).",
    about: "Hardy Australian freshwater fish with the highest omega-3 content of any freshwater species tested. Fast-growing and tolerant of high temperatures and poor water quality, making it suited to aquaponics.",
    water: "Temperature: 18–32°C · pH: 6.5–8.5 · Dissolved Oxygen: >3 mg/L · Tolerates moderate salinity.",
    feeding: "Omnivore; accepts floating pellets (28–35% protein) and plant-based diets readily. Feed twice daily; thrives in aquaponics systems.",
    diseases: "Generally hardy; occasional bacterial infections and anchor worms. Minimal disease pressure compared to most farmed species.",
    breeding: "Spawns during warming temperatures in spring/summer; hatchery production via hormone induction. Eggs adhesive; collected and incubated separately.",
  },
  {
    id: "silver-perch",
    name: "Silver Perch",
    scientific: "Bidyanus bidyanus",
    origin: "Endemic to the Murray-Darling Basin in southeastern Australia. A threatened species in the wild due to habitat modification and introduced predators.",
    about: "Omnivorous freshwater fish well suited to warm-water pond culture and aquaponics. Slower growing than barramundi but hardier, more herbivorous, and producing excellent white flesh.",
    water: "Temperature: 16–28°C · pH: 6.5–8.5 · Dissolved Oxygen: >4 mg/L.",
    feeding: "Omnivore with herbivorous tendency; accepts high-plant-protein pellets (28–35% protein) and aquaponics bio-film. Feed twice daily.",
    diseases: "Ich, Epizootic Haematopoietic Necrosis (EHN) virus, and bacterial infections. Quarantine all wild-sourced stock.",
    breeding: "Spawns in spring/early summer when water warms above 20°C; hormone induction used in hatcheries. Eggs broadcast and incubated in hatching jars.",
  },
  {
    id: "murray-cod",
    name: "Murray Cod",
    scientific: "Maccullochella peelii",
    origin: "Endemic to the Murray-Darling River system in southeastern Australia; Australia's largest freshwater fish, reaching 1.8 m and 113 kg.",
    about: "Iconic apex predator of Australian freshwater; a premium aquaculture species for the high-end restaurant trade. Aggressive, territorial, and requires individual tank culture to prevent cannibalism.",
    water: "Temperature: 10–24°C (optimal 18–22°C) · pH: 6.5–8.0 · Dissolved Oxygen: >6 mg/L.",
    feeding: "Obligate carnivore; trained from live feed to high-protein floating pellets (48–55% protein). Feed once daily; overfeeding rapidly degrades water quality.",
    diseases: "Epizootic Haematopoietic Necrosis (EHN), bacterial ulceration, and lymphocystis. Biosecurity strict; virus-free water supply essential.",
    breeding: "Males guard eggs laid in rock or pipe structures; hatchery production in spring using hormone induction. Larvae cannibalistic; graded every 2 weeks.",
  },
  {
    id: "yellowtail-amberjack",
    name: "Yellowtail Amberjack",
    scientific: "Seriola lalandi / Seriola quinqueradiata",
    origin: "S. lalandi is circumglobal in temperate and subtropical waters; S. quinqueradiata (Japanese Yellowtail or 'Hamachi') is native to the Pacific Ocean and intensively farmed in Japan.",
    about: "Fast-growing, pelagic schooling fish with rich, fatty flesh prized in Japanese cuisine as 'Hamachi' (juvenile) and 'Buri' (adult). Japan's most important marine cage-culture species by volume.",
    water: "Temperature: 16–26°C · pH: 7.9–8.3 · Dissolved Oxygen: >6 mg/L · Salinity: 30–35 ppt.",
    feeding: "Carnivore; traditionally fed raw mackerel and sardines in Japan. Transition to formulated pellets (48–52% protein) ongoing. Feed twice daily.",
    diseases: "Vibriosis, Kudoa (soft flesh parasite), and lymphocystis. Sea lice can be an issue in cage culture; bath treatments used.",
    breeding: "Juveniles (wild or hatchery-raised) stocked into sea cages; full-cycle hatchery production established in Japan and Norway.",
  },
  {
    id: "red-drum",
    name: "Red Drum (Redfish)",
    scientific: "Sciaenops ocellatus",
    origin: "Native to the western Atlantic Ocean and Gulf of Mexico, from Massachusetts south to Mexico. Farmed in the USA, China, and Middle East.",
    about: "Euryhaline marine fish tolerating full freshwater to hypersaline conditions, making it adaptable to inland aquaculture. Popular sport and food fish with mild, sweet flesh.",
    water: "Temperature: 18–32°C · pH: 7.5–8.5 · Dissolved Oxygen: >5 mg/L · Salinity: 0–35 ppt.",
    feeding: "Carnivore; accepts high-protein pellets (40–45% protein) and trash fish. Feed twice daily at 1–3% body weight.",
    diseases: "Vibriosis, columnaris in freshwater, and Cryptocaryon in marine settings. Generally robust; disease incidence low under good management.",
    breeding: "Pelagic broadcast spawner; hatchery production well established. Larvae fed Artemia and rotifers for 2–3 weeks before pellet weaning.",
  },
  {
    id: "flounder",
    name: "Flounder",
    scientific: "Paralichthys olivaceus / Paralichthys lethostigma",
    origin: "P. olivaceus (Japanese Flounder) is native to the northwest Pacific; P. lethostigma (Southern Flounder) inhabits the US Atlantic and Gulf coasts. Both are major aquaculture species.",
    about: "Flatfish that lie on the seafloor with both eyes migrating to one side during metamorphosis from larvae. Prized in Japanese cuisine as sashimi; among the highest-value aquaculture species in East Asia.",
    water: "Temperature: 10–22°C · pH: 7.5–8.5 · Dissolved Oxygen: >6 mg/L · Salinity: 20–35 ppt.",
    feeding: "Obligate carnivore; trained from live feed to sinking pellets (48–55% protein). Feed once daily; benthic feeding behavior requires sinking diets.",
    diseases: "Viral hemorrhagic septicemia (VHS), bacterial fin rot, Cryptocaryon, and lymphocystis. Stringent biosecurity in hatcheries essential.",
    breeding: "Pelagic broadcast spawner; hatchery production well established with hormone induction. Larval metamorphosis at 30–40 days is a critical production bottleneck.",
  },
  {
    id: "turbot",
    name: "Turbot",
    scientific: "Scophthalmus maximus",
    origin: "Native to European coastal waters from the Black Sea to Norway and the British Isles. Farmed intensively in Norway, France, Spain, China, and Chile.",
    about: "Diamond-shaped flatfish considered a culinary delicacy in Europe and China. Adapts well to intensive recirculating aquaculture systems (RAS) due to its high stocking density tolerance.",
    water: "Temperature: 10–22°C · pH: 7.5–8.3 · Dissolved Oxygen: >7 mg/L · Salinity: 25–35 ppt.",
    feeding: "Carnivore; sinking pellets (50–55% protein, 15–20% fat). Feed twice daily; benthic feeding habit requires sinking or slow-sinking diets.",
    diseases: "Flexibacterium (bacterial fin rot), Cryptobia and Trichodina parasites, and Vibrio. RAS systems reduce but do not eliminate disease pressure.",
    breeding: "Pelagic broadcast spawner; hatchery production via hormone induction. Larvae raised in green-water systems on rotifers and Artemia for 50–60 days.",
  },
  {
    id: "halibut",
    name: "Atlantic Halibut",
    scientific: "Hippoglossus hippoglossus",
    origin: "Native to the cold North Atlantic from the Bay of Biscay to the Barents Sea and from Newfoundland to Virginia. The world's largest flatfish, reaching 300 kg.",
    about: "Slow-growing premium flatfish with firm, white, mild flesh. The holy grail of European marine aquaculture; full-cycle production was only achieved in the 1990s and remains expensive due to slow growth.",
    water: "Temperature: 6–14°C · pH: 7.5–8.3 · Dissolved Oxygen: >8 mg/L · Salinity: 30–35 ppt.",
    feeding: "Carnivore; sinking high-protein pellets (50–55% protein, 20–25% fat). Feed once daily; growth slow (2–3 kg/year) makes production economics challenging.",
    diseases: "Halibut nodavirus (NNV), Ichthyobodo (Costia), bacterial fin rot, and Flexibacteria. Larvae are notoriously fragile; first-feeding mortality is the main production bottleneck.",
    breeding: "Hatchery production via hormone induction; first-feeding larvae require copepod nauplii (not Artemia) — a major production constraint distinguishing halibut from other flatfish.",
  },
  {
    id: "sturgeon",
    name: "Siberian Sturgeon",
    scientific: "Acipenser baerii",
    origin: "Native to the Ob River and other Siberian river systems draining to the Arctic Ocean. The most widely farmed sturgeon species globally.",
    about: "Primitive, cartilaginous-skeleton fish farmed primarily for caviar (unfertilized eggs) and white flesh. Long-lived and slow-maturing; females may require 7–10 years to produce first caviar.",
    water: "Temperature: 10–22°C (optimal 18–20°C) · pH: 7.0–8.0 · Dissolved Oxygen: >7 mg/L.",
    feeding: "Bottom feeder; sinking high-protein pellets (40–50% protein, 15–20% fat). Feed once or twice daily; avoid overfeeding to maintain water quality.",
    diseases: "Bacterial hemorrhagic septicemia, Columnaris, and Ichthyophthirius. Sensitive to handling stress; use minimal-contact protocols.",
    breeding: "Females mature at 7–10 years; eggs stripped by ultrasound-guided catheter or surgical extraction. Females can produce multiple caviar harvests if managed carefully.",
  },
  {
    id: "beluga-sturgeon",
    name: "Beluga Sturgeon",
    scientific: "Huso huso",
    origin: "Native to the Caspian, Black, and Adriatic Sea basins and their inflowing rivers. Critically endangered in the wild; the source of the world's most prized caviar.",
    about: "The world's largest freshwater fish, historically reaching 7 m and 1,500 kg. Beluga caviar commands the highest global prices; farming is strictly regulated and increasingly important for conservation.",
    water: "Temperature: 10–20°C · pH: 7.0–8.0 · Dissolved Oxygen: >7 mg/L.",
    feeding: "Large carnivore; sinking pellets with high fish meal content (45–55% protein). Feed once daily; juveniles accept Artemia and chopped earthworms initially.",
    diseases: "Columnaris and bacterial hemorrhagic septicemia. Stress during handling is the primary mortality trigger.",
    breeding: "Females mature at 15–25 years in the wild; aquaculture breeding via hormone induction at 10–12 years. Hybridization with sterlet produces faster-maturing 'Bester' caviar fish.",
  },
  {
    id: "paddlefish",
    name: "American Paddlefish",
    scientific: "Polyodon spathula",
    origin: "Native to the Mississippi River basin and Great Lakes in North America. Farmed in the USA and China as a caviar substitute and food fish.",
    about: "Filter-feeding relative of sturgeon named for its distinctive paddle-shaped rostrum. The only surviving member of its family in the Americas; its eggs are marketed as 'American caviar'.",
    water: "Temperature: 15–25°C · pH: 6.5–8.0 · Dissolved Oxygen: >5 mg/L.",
    feeding: "Filter-feeder consuming zooplankton; no supplemental pelleted feed needed in productive pond or tank systems. Pond fertilization drives production.",
    diseases: "Bacterial septicemia and columnaris when stressed. Relatively hardy; optimal management focuses on water temperature and plankton productivity.",
    breeding: "Migratory river spawner; hatchery production via hormone induction in spring. Eggs and sperm stripped and fertilized artificially; larvae fed Artemia.",
  },
  {
    id: "white-amur",
    name: "White Amur",
    scientific: "Ctenopharyngodon idella",
    origin: "The name 'White Amur' is used in Eastern Europe and North America for Grass Carp, native to major rivers of eastern Asia from the Amur to the Pearl River.",
    about: "Same species as Grass Carp. Triploid (sterile) White Amur are used widely for biological weed control in golf courses and water bodies without risk of establishing wild populations.",
    water: "Temperature: 20–30°C · pH: 6.5–8.5 · Dissolved Oxygen: >4 mg/L.",
    feeding: "Herbivore; aquatic macrophytes and terrestrial grasses. Supplement with grain-based or plant-protein pellets (28–30% protein) when vegetation is exhausted.",
    diseases: "Grass carp reovirus (hemorrhagic disease) and bacterial gill disease. Triploid individuals show no increased disease susceptibility over diploids.",
    breeding: "Cannot spawn in still water; triploid White Amur are produced in hatcheries by pressure- or cold-shocking fertilized eggs to prevent polar body extrusion.",
  },
  {
    id: "black-carp",
    name: "Black Carp",
    scientific: "Mylopharyngodon piceus",
    origin: "Native to major river systems of eastern China and the Amur River. Used in Chinese polyculture for over 1,000 years to control snail populations.",
    about: "Largest of the Chinese carps, reaching 1.5 m and 70 kg. Molariform pharyngeal teeth crush snails, bivalves, and crustaceans, making it invaluable for controlling snail-borne parasites in polyculture ponds.",
    water: "Temperature: 20–30°C · pH: 6.5–8.5 · Dissolved Oxygen: >4 mg/L.",
    feeding: "Specialist molluscivore; fed live or frozen snails, freshwater mussels, and clams. Can be transitioned to high-protein (40%) sinking pellets in intensive culture.",
    diseases: "Bacterial hemorrhagic septicemia and anchor worms. Generally robust under good management.",
    breeding: "Migratory river spawner; hatchery production via hormone induction. Considered invasive outside Asia; regulated in the USA.",
  },
  {
    id: "rohu",
    name: "Rohu",
    scientific: "Labeo rohita",
    origin: "Native to rivers of the Indian subcontinent (Indus, Ganges, Brahmaputra, and Mahanadi systems). The most important farmed fish in South Asia.",
    about: "Large cyprinid with brilliant silver scales and an arched back. Feeds on plant material and detritus in the mid-water column; a staple fish in Indian, Bangladeshi, and Pakistani aquaculture.",
    water: "Temperature: 22–32°C · pH: 6.5–8.0 · Dissolved Oxygen: >4 mg/L.",
    feeding: "Column-feeder on decayed plant material, phytoplankton, and supplementary pellets (28–32% protein). Feed twice daily; thrives in polyculture with Catla and Mrigal.",
    diseases: "Argulosis, Epizootic Ulcerative Syndrome (EUS), and bacterial hemorrhagic septicemia. Avoid sudden temperature changes.",
    breeding: "Migratory river spawner; commercial hatchery production via hormone injection is the foundation of South Asian aquaculture. Eggs hatch in 15–18 hours.",
  },
  {
    id: "catla",
    name: "Catla",
    scientific: "Catla catla",
    origin: "Native to the river systems of the Indian subcontinent, particularly the Ganges, Brahmaputra, and Indus plains. The fastest-growing Indian major carp.",
    about: "Surface and upper column feeder with a large, upturned mouth adapted to filter zooplankton and floating detritus. The dominant species in Indian carp polyculture ('IMC polyculture').",
    water: "Temperature: 24–32°C · pH: 6.5–8.5 · Dissolved Oxygen: >4 mg/L.",
    feeding: "Filter-feeder on zooplankton and phytoplankton supplemented with rice bran, mustard cake, or fishmeal-based pellets (28–32% protein). Feed twice daily.",
    diseases: "Argulosis, EUS, and tail/fin rot (Aeromonas). Regular pond liming and water exchange reduce disease incidence.",
    breeding: "Hatchery breeding via hormone induction; eggs broadcast-fertilized and hatched in hatching pits. Hatcheries produce hundreds of millions of seed annually in India and Bangladesh.",
  },
  {
    id: "mrigal",
    name: "Mrigal",
    scientific: "Cirrhinus cirrhosus",
    origin: "Native to the river plains of South Asia, particularly the Ganges and Brahmaputra systems. The third pillar of Indian Major Carp (IMC) polyculture alongside Rohu and Catla.",
    about: "Bottom-feeding cyprinid with a pointed snout and inferior mouth adapted to graze on bottom detritus and benthic algae. Completes the three-tier feeding niche in IMC polyculture.",
    water: "Temperature: 22–30°C · pH: 6.5–8.0 · Dissolved Oxygen: >4 mg/L.",
    feeding: "Bottom grazer on decomposed organic matter, benthic algae, and supplemental sinking pellets (28–32% protein). Responds well to pond bottom fertilization.",
    diseases: "EUS, Aeromonas infections, and anchor worms. Maintain good pond hygiene and avoid overfeeding.",
    breeding: "Migratory spawner; hatchery production via hormone induction mirrors Rohu and Catla protocols.",
  },
  {
    id: "mahseer",
    name: "Golden Mahseer",
    scientific: "Tor putitora",
    origin: "Native to fast-flowing rivers of the Himalayas and Indian subcontinent (Indus, Ganges, Brahmaputra drainage systems). Considered the 'tiger of the rivers' by sport anglers.",
    about: "Large, powerful cyprinid reaching 2.75 m and 54 kg. Critically important in South Asian river culture and increasingly farmed for restocking and aquaculture, particularly in India and Nepal.",
    water: "Temperature: 10–25°C · pH: 6.5–7.5 · Dissolved Oxygen: >7 mg/L · Requires well-oxygenated, clear, fast-flowing conditions.",
    feeding: "Omnivore; algae, invertebrates, and fruits in the wild. Adapts to commercial pellets (32–38% protein) in pond culture. Feed twice daily.",
    diseases: "Bacterial ulceration, Saprolegnia, and anchor worms. Sensitive to water temperature fluctuations and oxygen depletion.",
    breeding: "Migratory hill-river spawner; hatchery production via hormone induction on gravel substrate. Difficult to breed; natural rivers are preferred production sites.",
  },
  {
    id: "tigerfish",
    name: "African Tigerfish",
    scientific: "Hydrocynus vittatus / Hydrocynus goliath",
    origin: "H. vittatus is widespread across sub-Saharan African river systems (Zambezi, Limpopo, Congo); H. goliath (Goliath Tigerfish) is endemic to the Congo River basin.",
    about: "Ferocious freshwater predator with interlocking razor teeth, iconic in African sport fishing. Limited aquaculture exists; valued for sport fishing tourism and as a trophy species.",
    water: "Temperature: 20–28°C · pH: 6.5–7.8 · Dissolved Oxygen: >6 mg/L · Requires clean, well-oxygenated water.",
    feeding: "Obligate piscivore; live fish or fresh fish pieces only. Difficult to wean to pellets; production is limited primarily to restocking programs.",
    diseases: "Bacterial ulceration from handling and crowding injuries. Stress is the primary pathogen trigger; low-density, large-volume tanks required.",
    breeding: "Seasonal river spawner during floods; captive breeding is experimental and rarely successful at commercial scale.",
  },
  {
    id: "thai-catfish",
    name: "Thai Catfish",
    scientific: "Clarias batrachus",
    origin: "Native to South and Southeast Asia from India and Sri Lanka to the Malay Archipelago, inhabiting rice paddies, ponds, and slow-moving rivers.",
    about: "Air-breathing catfish with a compact, muscular body widely consumed across Southeast Asia. Smaller and lighter-colored than African Catfish, with milder flavor; a staple of Thai and Vietnamese street food.",
    water: "Temperature: 24–30°C · pH: 6.0–8.0 · Dissolved Oxygen: >1 mg/L (supplemented by air breathing).",
    feeding: "Omnivore; accepts farm waste, low-cost pellets (35–40% protein), and invertebrates. Feed twice daily at 3–5% body weight.",
    diseases: "Bacterial ulceration, Aeromonas, and Trichodina. Escape prevention is essential as it can migrate overland and become invasive.",
    breeding: "Nest-builder in shallow ponds; pairs guard eggs. Hormone-induced hatchery production is standard practice across Thailand, Vietnam, and Indonesia.",
  },
  {
    id: "swai",
    name: "Swai (Iridescent Shark)",
    scientific: "Pangasianodon hypophthalmus",
    origin: "Native to the Mekong and Chao Phraya river basins in mainland Southeast Asia. Farmed primarily in Vietnam (marketed as 'Swai' or 'Tra') and exported globally.",
    about: "Also known as Basa/Pangasius; 'Swai' is the US market name for Vietnamese-farmed Pangasius. Massive production in Vietnam's Mekong Delta makes it among the world's cheapest farmed white fish.",
    water: "Temperature: 24–30°C · pH: 6.5–7.5 · Dissolved Oxygen: >3.5 mg/L.",
    feeding: "Floating pellets (28–32% protein) fed twice daily. Avoid overfeeding; fatty liver disease is a common consequence of excessive feeding in intensive ponds.",
    diseases: "Bacillary Necrosis of Pangasius (BNP), red spot disease (motile Aeromonas), and columnaris. Good water management is the primary preventive measure.",
    breeding: "Hatchery breeding via hormone induction; Vietnam produces hundreds of millions of seed annually to supply its massive grow-out sector.",
  },
  {
    id: "bocourti-catfish",
    name: "Bocourti Catfish",
    scientific: "Pangasius bocourti",
    origin: "Native to the Mekong River basin in Vietnam, Cambodia, Laos, and Thailand. Historically the original 'Basa' species marketed in the USA before P. hypophthalmus dominated trade.",
    about: "Round-bellied, milder-tasting catfish with higher fat content than P. hypophthalmus. Less intensively farmed than Swai but preferred in Vietnamese domestic cuisine for its richer flavor.",
    water: "Temperature: 24–30°C · pH: 6.5–7.5 · Dissolved Oxygen: >3 mg/L.",
    feeding: "Omnivore; sinking or floating pellets (28–35% protein) fed twice daily at 2–3% body weight. Tolerates higher organic-load ponds.",
    diseases: "Bacillary Necrosis (BNP), Aeromonas red spot, and gill diseases. Similar disease management to P. hypophthalmus.",
    breeding: "Hatchery breeding via hormone induction; eggs adhesive. Less commercially intensive than Swai production but well-established in Vietnam and Cambodia.",
  },
  {
    id: "giant-gourami",
    name: "Giant Gourami",
    scientific: "Osphronemus goramy",
    origin: "Native to Sundaland (Sumatra, Borneo, Java, and the Thai-Malay Peninsula). Widely distributed across Southeast Asia through aquaculture introductions.",
    about: "Largest of the gourami family, reaching 70 cm and 9 kg. Air-breathing labyrinth fish that is an important food fish in Indonesia and Thailand, valued for its firm flesh and ease of culture.",
    water: "Temperature: 20–30°C · pH: 6.5–8.0 · Dissolved Oxygen: >2 mg/L (breathes air at surface).",
    feeding: "Herbivore-omnivore; accepts water spinach, cassava leaves, fruits, and floating plant-protein pellets (28–32% protein). Feed once to twice daily.",
    diseases: "Bacterial ulceration, Aeromonas, and Ichthyophthirius. Generally robust; overcrowding and poor hygiene are the main disease drivers.",
    breeding: "Nest-builder; male constructs a floating nest of plant material and guards eggs. Hatchery breeding via hormone induction is practiced in Indonesia.",
  },
  {
    id: "snakeskin-gourami",
    name: "Snakeskin Gourami",
    scientific: "Trichopodus pectoralis",
    origin: "Native to the Mekong Delta and surrounding lowlands of Thailand, Laos, Cambodia, and Vietnam; introduced to Indonesia and the Philippines for aquaculture.",
    about: "Hardy, air-breathing gourami widely consumed dried and salted across Southeast Asia. Tolerates low-oxygen conditions exceptionally well due to its labyrinth organ; popular for small-scale rural aquaculture.",
    water: "Temperature: 22–30°C · pH: 6.0–7.5 · Dissolved Oxygen: >1 mg/L (air breathing).",
    feeding: "Omnivore; algae, aquatic plants, insects, and low-cost pellets (25–30% protein). Feed twice daily; thrives on agricultural by-products.",
    diseases: "Bacterial ulceration and Ichthyophthirius. Very resistant to disease under typical rural pond conditions.",
    breeding: "Male builds a large floating bubble nest and guards eggs and larvae for 2–3 days. Easy to breed; pairs spawn readily in still ponds with floating vegetation.",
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
  const [pageLoading, setPageLoading] = useState(true);

  useEffect(() => {
    if (!loadAuthUser()) {
      void navigate({ to: "/signup", replace: true });
    }
    setPageLoading(false);
  }, [navigate]);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? FISH_MANUALS.filter(
        f => f.name.toLowerCase().includes(q) || f.scientific.toLowerCase().includes(q)
      )
    : FISH_MANUALS;

  if (pageLoading) return <PageSkeleton variant="guide" />;

  if (selected) {
    return (
      <div className="min-h-dvh bg-background font-sans text-foreground">
        <div className="mx-auto min-h-dvh max-w-[420px] px-4 pt-5 pb-10">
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
          <span className="ml-auto text-xs text-muted-foreground">{FISH_MANUALS.length} species</span>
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
