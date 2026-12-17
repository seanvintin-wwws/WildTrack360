/**
 * Threatened mammals, birds, reptiles and frogs in Victoria, for the Condition 13
 * reminder: an authorisation holder must tell DEECA within 48 hours of receiving
 * wildlife listed under the Flora and Fauna Guarantee Act 1988.
 *
 * Source: FFG Act Threatened List, July 2026 (52 mammals, 112 birds, 41 reptiles,
 * 15 amphibians). DEECA updates it, so check for a newer edition each year:
 * https://www.environment.vic.gov.au/conserving-threatened-species/threatened-list
 *
 * Fish and invertebrates are left out: Condition 1 excludes fish, and shelters
 * do not take invertebrates.
 */
export const FFG_LIST_EDITION = 'July 2026';

/** [common name, scientific name, status, names it was first listed under] */
export const FFG_THREATENED: [string, string, string, string[]?][] = [
  // Birds
  ['Alaskan Bar-tailed Godwit', 'Limosa lapponica baueri', 'Endangered', ['Limosa lapponica']],
  ['Apostlebird', 'Struthidea cinerea', 'Vulnerable'],
  ['Australasian Bittern', 'Botaurus poiciloptilus', 'Critically Endangered'],
  ['Australasian Shoveler', 'Spatula rhynchotis', 'Vulnerable'],
  ['Australian Bustard', 'Ardeotis australis', 'Critically Endangered'],
  ['Australian Little Bittern', 'Ixobrychus dubius', 'Endangered', ['Ixobrychus minutus']],
  ['Australian Painted-snipe', 'Rostratula australis', 'Critically Endangered'],
  ['Barking Owl', 'Ninox connivens', 'Critically Endangered'],
  ['Black Bittern', 'Dupetor flavicollis', 'Endangered', ['Ixobrychus flavicollis australis']],
  ['Black Falcon', 'Falco subniger', 'Critically Endangered'],
  ['Black-eared Miner', 'Manorina melanotis', 'Critically Endangered'],
  ['Black-tailed Godwit', 'Limosa limosa', 'Endangered'],
  ['Blue-billed Duck', 'Oxyura australis', 'Vulnerable'],
  ['Blue-winged Parrot', 'Neophema chrysostoma', 'Vulnerable'],
  ['Brolga', 'Antigone rubicunda', 'Endangered', ['Grus rubicundus']],
  ['Brown Treecreeper (southeastern)', 'Climacteris picumnus victoriae', 'Vulnerable'],
  ["Buller's Albatross", 'Thalassarche bulleri', 'Endangered'],
  ['Bush Stone-curlew', 'Burhinus grallarius', 'Critically Endangered', ['Burhinus magnirostris']],
  ['Caspian Tern', 'Hydroprogne caspia', 'Vulnerable', ['Sterna caspia']],
  ['Chestnut-rumped Heathwren', 'Calamanthus pyrrhopygius', 'Vulnerable', ['Calamanthus pyrrhopygius pyrrhopygius']],
  ['Chirruping Wedgebill', 'Psophodes cristatus', 'Extinct'],
  ['Common Greenshank', 'Tringa nebularia', 'Endangered'],
  ['Common Sandpiper', 'Actitis hypoleucos', 'Vulnerable'],
  ['Crested Bellbird', 'Oreoica gutturalis', 'Endangered'],
  ['Curlew Sandpiper', 'Calidris ferruginea', 'Critically Endangered'],
  ['Diamond Dove', 'Geopelia cuneata', 'Vulnerable'],
  ['Diamond Firetail', 'Stagonopleura guttata', 'Vulnerable'],
  ['Eastern Bristlebird', 'Dasyornis brachypterus', 'Critically Endangered'],
  ['Eastern Curlew', 'Numenius madagascariensis', 'Critically Endangered'],
  ['Eastern Great Egret', 'Ardea alba modesta', 'Vulnerable', ['Ardea alba']],
  ['Elegant Parrot', 'Neophema elegans', 'Vulnerable'],
  ['Fairy Tern', 'Sternula nereis', 'Critically Endangered'],
  ['Freckled Duck', 'Stictonetta naevosa', 'Endangered'],
  ['Gang-gang Cockatoo', 'Callocephalon fimbriatum', 'Endangered'],
  ['Glossy Black-Cockatoo', 'Calyptorhynchus lathami', 'Vulnerable', ['Calyptorhynchus lathami lathami']],
  ['Great Knot', 'Calidris tenuirostris', 'Vulnerable'],
  ['Greater Sand Plover', 'Charadrius leschenaultii', 'Vulnerable'],
  ['Grey Falcon', 'Falco hypoleucos', 'Vulnerable'],
  ['Grey Goshawk', 'Accipiter novaehollandiae', 'Endangered'],
  ['Grey Plover', 'Pluvialis squatarola', 'Vulnerable'],
  ['Grey-crowned Babbler', 'Pomatostomus temporalis', 'Vulnerable'],
  ['Grey-fronted Honeyeater', 'Ptilotula plumula', 'Endangered'],
  ['Grey-headed Albatross', 'Thalassarche chrysostoma', 'Endangered'],
  ['Grey-tailed Tattler', 'Tringa brevipes', 'Critically Endangered', ['Heteroscelus brevipes']],
  ['Ground Cuckoo-shrike', 'Coracina maxima', 'Endangered'],
  ['Ground Parrot', 'Pezoporus wallicus', 'Endangered'],
  ['Gull-billed Tern', 'Gelochelidon nilotica macrotarsa', 'Endangered', ['Sterna nilotica']],
  ['Helmeted Honeyeater', 'Lichenostomus melanops cassidix', 'Critically Endangered'],
  ['Hooded Plover', 'Thinornis cucullatus', 'Vulnerable'],
  ['Hooded Robin (south-eastern)', 'Melanodryas cucullata cucullata', 'Endangered', ['Melanodryas cucullata']],
  ['Indian Yellow-nosed Albatross', 'Thalassarche carteri', 'Endangered'],
  ['Inland Dotterel', 'Peltohyas australis', 'Vulnerable'],
  ['King Quail', 'Synoicus chinensis', 'Endangered', ['Coturnix chinensis']],
  ["Latham's Snipe", 'Gallinago hardwickii', 'Vulnerable'],
  ['Lesser Sand Plover', 'Charadrius mongolus', 'Endangered'],
  ["Lewin's Rail", 'Lewinia pectoralis', 'Vulnerable', ['Dryolimnas pectoralis']],
  ['Light-mantled Sooty Albatross', 'Phoebetria palpebrata', 'Critically Endangered'],
  ['Little Eagle', 'Hieraaetus morphnoides', 'Vulnerable'],
  ['Little Egret', 'Egretta garzetta nigripes', 'Endangered'],
  ['Little Tern', 'Sternula albifrons', 'Critically Endangered', ['Sterna albifrons']],
  ['Magpie Goose', 'Anseranas semipalmata', 'Vulnerable'],
  ['Mallee Emu-wren', 'Stipiturus mallee', 'Endangered'],
  ['Malleefowl', 'Leipoa ocellata', 'Vulnerable'],
  ['Mallee Whipbird', 'Psophodes leucogaster leucogaster', 'Endangered', ['Psophodes nigrogularis leucogaster']],
  ['Marsh Sandpiper', 'Tringa stagnatilis', 'Endangered'],
  ['Masked Owl', 'Tyto novaehollandiae', 'Critically Endangered'],
  ['Murray Mallee Striated Grasswren', 'Amytornis striatus howei', 'Endangered'],
  ['Musk Duck', 'Biziura lobata', 'Vulnerable'],
  ['Northern Giant-Petrel', 'Macronectes halli', 'Endangered'],
  ['Orange-bellied Parrot', 'Neophema chrysogaster', 'Critically Endangered'],
  ['Pacific Golden Plover', 'Pluvialis fulva', 'Vulnerable'],
  ['Painted Honeyeater', 'Grantiella picta', 'Vulnerable'],
  ['Pilotbird', 'Pycnoptilus floccosus', 'Vulnerable'],
  ['Pink Cockatoo (eastern)', 'Lophochroa leadbeateri leadbeateri', 'Endangered', ['Lophocroa leadbeateri', 'Cacatua leadbeateri']],
  ['Plains-wanderer', 'Pedionomus torquatus', 'Critically Endangered'],
  ['Plumed Egret', 'Ardea intermedia plumifera', 'Critically Endangered', ['Ardea intermedia']],
  ['Powerful Owl', 'Ninox strenua', 'Vulnerable'],
  ['Purple-gaped Honeyeater', 'Lichenostomus cratitius', 'Vulnerable'],
  ['Red Knot', 'Calidris canutus', 'Vulnerable'],
  ['Red-chested Button-quail', 'Turnix pyrrhothorax', 'Endangered'],
  ['Red-lored Whistler', 'Pachycephala rufogularis', 'Vulnerable'],
  ['Red-tailed Black-Cockatoo (south-eastern)', 'Calyptorhynchus banksii graptogyne', 'Endangered'],
  ['Redthroat', 'Pyrrholaemus brunneus', 'Endangered'],
  ['Regent Honeyeater', 'Anthochaera phrygia', 'Critically Endangered'],
  ['Regent Parrot', 'Polytelis anthopeplus monarchoides', 'Vulnerable'],
  ['Ruddy Turnstone', 'Arenaria interpres', 'Vulnerable'],
  ['Rufous Bristlebird (Coorong)', 'Dasyornis broadbenti broadbenti', 'Endangered', ['Dasyornis broadbenti']],
  ['Rufous Bristlebird (Otway)', 'Dasyornis broadbenti caryochrous', 'Vulnerable', ['Dasyornis broadbenti']],
  ['Scarlet-chested Parrot', 'Neophema splendida', 'Endangered'],
  ['Sharp-tailed Sandpiper', 'Calidris acuminata', 'Vulnerable'],
  ['Shy Albatross', 'Thalassarche cauta', 'Endangered'],
  ['Slender-billed Thornbill (Lowan Mallee)', 'Acanthiza iredalei hedleyi', 'Endangered'],
  ['Sooty Albatross', 'Phoebetria fusca', 'Critically Endangered'],
  ['Sooty Owl', 'Tyto tenebricosa', 'Endangered'],
  ['Sooty Shearwater', 'Ardenna grisea', 'Vulnerable'],
  ['Southern Giant-Petrel', 'Macronectes giganteus', 'Endangered'],
  ['Southern Royal Albatross', 'Diomedea epomophora', 'Critically Endangered'],
  ['Southern Whiteface', 'Aphelocephala leucopsis', 'Vulnerable'],
  ['Speckled Warbler', 'Pyrrholaemus sagittatus', 'Endangered', ['Chthonicola sagittata']],
  ['Spotted Bowerbird', 'Chlamydera maculata', 'Extinct'],
  ['Square-tailed Kite', 'Lophoictinia isura', 'Vulnerable'],
  ['Superb Parrot', 'Polytelis swainsonii', 'Endangered'],
  ['Swift Parrot', 'Lathamus discolor', 'Critically Endangered'],
  ['Terek Sandpiper', 'Xenus cinereus', 'Vulnerable'],
  ['Turquoise Parrot', 'Neophema pulchella', 'Vulnerable'],
  ['Wandering Albatross', 'Diomedea exulans', 'Critically Endangered'],
  ['Whimbrel', 'Numenius phaeopus', 'Endangered'],
  ['White-bellied Sea-Eagle', 'Haliaeetus leucogaster', 'Endangered'],
  ['White-browed Treecreeper', 'Climacteris affinis', 'Endangered'],
  ['White-faced Storm-Petrel', 'Pelagodroma marina', 'Endangered'],
  ['White-throated Needletail', 'Hirundapus caudacutus', 'Vulnerable'],
  ['Wood Sandpiper', 'Tringa glareola', 'Endangered'],
  // Mammals
  ['Australian Sea-lion', 'Neophoca cinerea', 'Endangered'],
  ['Blue Whale', 'Balaenoptera musculus', 'Endangered'],
  ["Bolam's Mouse", 'Pseudomys bolami', 'Extinct'],
  ['Bridled Nailtail Wallaby', 'Onychogalea fraenata', 'Extinct'],
  ['Broad-toothed Rat', 'Mastacomys fuscus mordicus', 'Endangered'],
  ['Brush-tailed Bettong (eastern subspecies)', 'Bettongia penicillata penicillata', 'Extinct'],
  ['Brush-tailed Phascogale', 'Phascogale tapoatafa', 'Vulnerable'],
  ['Brush-tailed Rock-wallaby', 'Petrogale penicillata', 'Critically Endangered'],
  ['Burrunan Dolphin', 'Tursiops australis', 'Critically Endangered'],
  ['Common Bent-wing Bat (eastern subspecies)', 'Miniopterus orianae oceanensis', 'Critically Endangered', ['Miniopterus schreibersii']],
  ['Common Dunnart', 'Sminthopsis murina murina', 'Vulnerable'],
  ['Desert Mouse', 'Pseudomys desertor', 'Extinct'],
  ['Dingo', 'Canis lupus dingo', 'Vulnerable'],
  ['Eastern Barred Bandicoot', 'Perameles gunnii', 'Endangered'],
  ['Eastern Bettong', 'Bettongia gaimardi gaimardi', 'Extinct'],
  ['Eastern Hare-wallaby', 'Lagorchestes leporides', 'Extinct'],
  ['Eastern Horseshoe Bat', 'Rhinolophus megaphyllus megaphyllus', 'Endangered', ['Rhinolophus megaphyllus']],
  ['Eastern Quoll', 'Dasyurus viverrinus', 'Endangered'],
  ['Eastern Wallaroo', 'Osphranter robustus robustus', 'Endangered', ['Macropus robustus robustus']],
  ['Fat-tailed Dunnart', 'Sminthopsis crassicaudata', 'Vulnerable'],
  ["Gile's Planigale", 'Planigale gilesi', 'Vulnerable'],
  ['Golden Bandicoot (mainland)', 'Isoodon auratus auratus', 'Extinct'],
  ['Grey-headed Flying-fox', 'Pteropus poliocephalus', 'Vulnerable'],
  ['Heath Mouse', 'Pseudomys shortridgei', 'Endangered'],
  ["Leadbeater's Possum", 'Gymnobelideus leadbeateri', 'Critically Endangered'],
  ['Lesser Stick-nest Rat', 'Leporillus apicalis', 'Extinct'],
  ['Long-eared Mouse', 'Pseudomys auritus', 'Extinct'],
  ['Long-footed Potoroo', 'Potorous longipes', 'Endangered'],
  ['Long-nosed Fur Seal', 'Arctophoca australis forsteri', 'Vulnerable'],
  ['Long-nosed Potoroo', 'Potorous tridactylus trisulcatus', 'Vulnerable'],
  ['Mountain Pygmy-possum', 'Burramys parvus', 'Endangered'],
  ['New Holland Mouse', 'Pseudomys novaehollandiae', 'Vulnerable'],
  ['Pig-footed Bandicoot', 'Chaeropus ecaudatus', 'Extinct'],
  ['Platypus', 'Ornithorhynchus anatinus', 'Vulnerable'],
  ['Red-tailed Phascogale', 'Phascogale calura', 'Vulnerable'],
  ['Rufous Bettong', 'Aepyprymnus rufescens', 'Extinct'],
  ['Rufous-bellied Pademelon', 'Thylogale billardierii', 'Threatened'],
  ['Smoky Mouse', 'Pseudomys fumeus', 'Endangered'],
  ['South-eastern Long-eared Bat', 'Nyctophilus corbeni', 'Endangered'],
  ['South-eastern Striped Bandicoot', 'Perameles notina', 'Extinct', ['Perameles bougainville']],
  ['Southern Bent-wing Bat', 'Miniopterus orianae bassanii', 'Critically Endangered'],
  ['Southern Brown Bandicoot', 'Isoodon obesulus obesulus', 'Endangered'],
  ['Southern Greater Glider', 'Petauroides volans', 'Endangered'],
  ['Southern Right Whale', 'Eubalaena australis', 'Endangered'],
  ['Spot-tailed Quoll', 'Dasyurus maculatus maculatus', 'Endangered'],
  ['Squirrel Glider', 'Petaurus norfolcensis', 'Vulnerable'],
  ['Subantarctic Fur-seal', 'Arctocephalus tropicalis', 'Endangered'],
  ['Swamp Antechinus', 'Antechinus minimus maritimus', 'Vulnerable'],
  ['White-footed Dunnart', 'Sminthopsis leucopus', 'Vulnerable'],
  ['White-footed Rabbit-rat', 'Conilurus albipes', 'Extinct'],
  ['Yellow-bellied Glider', 'Petaurus australis australis', 'Vulnerable'],
  ['Yellow-bellied Sheathtail Bat', 'Saccolaimus flaviventris', 'Vulnerable'],
  // Reptiles
  ['Alpine Bog Skink', 'Pseudemoia cryodroma', 'Endangered'],
  ['Alpine She-oak Skink', 'Cyclodomorphus praealtus', 'Critically Endangered'],
  ['Alpine Water Skink', 'Eulamprus kosciuskoi', 'Vulnerable', ['Sphenomorphus kosciuskoi']],
  ['Bandy Bandy', 'Vermicella annulata', 'Endangered'],
  ['Bardick', 'Echiopsis curta', 'Endangered'],
  ['Beaked Gecko', 'Rhynchoedura ornata', 'Endangered'],
  ['Bearded Dragon', 'Pogona barbata', 'Vulnerable'],
  ['Broad-shelled Turtle', 'Chelodina expansa', 'Endangered'],
  ['Carpet Python', 'Morelia spilota metcalfei', 'Endangered', ['Morelia spilota']],
  ['Common Death Adder', 'Acanthophis antarcticus', 'Critically Endangered'],
  ['Corangamite Water Skink', 'Eulamprus tympanum marnieae', 'Endangered'],
  ["De Vis' Banded Snake", 'Denisonia devisi', 'Critically Endangered'],
  ['Diamond Python', 'Morelia spilota spilota', 'Critically Endangered', ['Morelia spilota']],
  ['Dwarf Burrowing Skink', 'Lerista timida', 'Endangered', ['Lerista muelleri']],
  ['Eastern She-oak Skink', 'Cyclodomorphus michaeli', 'Critically Endangered'],
  ['Glossy Grass Skink', 'Pseudemoia rawlinsoni', 'Endangered'],
  ['Guthega Skink', 'Liopholis guthega', 'Critically Endangered'],
  ['Heath Skink', 'Liopholis multiscutata', 'Critically Endangered', ['Egernia multiscutata']],
  ['Hooded Scaly-foot', 'Pygopus schraderi', 'Critically Endangered', ['Pygopus nigriceps']],
  ['Lace Monitor', 'Varanus varius', 'Endangered'],
  ['Leathery Turtle', 'Dermochelys coriacea', 'Critically Endangered'],
  ['Lined Earless Dragon', 'Tympanocryptis petersi', 'Endangered', ['Tympanocryptis lineata lineata']],
  ['Mallee Worm-Lizard', 'Aprasia aurita', 'Endangered'],
  ["Masters' Snake", 'Drysdalia mastersii', 'Critically Endangered'],
  ['Millewa Skink', 'Hemiergis millewae', 'Endangered'],
  ['Mountain Dragon Grampians form', 'Rankinia diemensis (Grampians)', 'Critically Endangered'],
  ['Mountain Skink', 'Liopholis montana', 'Endangered'],
  ['Murray River Turtle', 'Emydura macquarii', 'Critically Endangered'],
  ['Pink-tailed Worm-Lizard', 'Aprasia parapulchella', 'Endangered'],
  ['Port Lincoln Snake', 'Parasuta spectabilis', 'Endangered', ['Suta spectabilis']],
  ['Red-naped Snake', 'Furina diadema', 'Endangered'],
  ["Rosenberg's Goanna", 'Varanus rosenbergi', 'Critically Endangered'],
  ['Saltbush Striped Skink', 'Ctenotus olympicus', 'Critically Endangered'],
  ['Samphire Skink', 'Morethia adelaidensis', 'Endangered'],
  ['Small-scaled Snake', 'Oxyuranus microlepidotus', 'Extinct'],
  ['Striped Legless Lizard', 'Delma impar', 'Endangered'],
  ['Striped Worm-Lizard', 'Aprasia striolata', 'Endangered'],
  ['Swamp Skink', 'Lissolepis coventryi', 'Endangered', ['Egernia coventryi']],
  ['Tussock Skink (High Country)', 'Pseudemoia pagenstecheri', 'Endangered'],
  ['Tussock Skink (Volcanic Plains)', 'Pseudemoia pagenstecheri', 'Endangered'],
  ['Victorian Grassland Earless Dragon', 'Tympanocryptis pinguicolla', 'Critically Endangered'],
  // Amphibians
  ['Alpine Tree Frog', 'Litoria verreauxii alpina', 'Critically Endangered'],
  ['Baw Baw Frog', 'Philoria frosti', 'Critically Endangered'],
  ['Booroolong Tree Frog', 'Litoria booroolongensis', 'Endangered'],
  ['Brown Toadlet', 'Pseudophryne bibronii', 'Endangered'],
  ['Giant Bullfrog', 'Limnodynastes interioris', 'Endangered'],
  ['Giant Burrowing Frog', 'Heleioporus australiacus', 'Critically Endangered'],
  ['Growling Grass Frog', 'Litoria raniformis', 'Vulnerable'],
  ["Keferstein's Tree Frog", 'Litoria dentata', 'Critically Endangered'],
  ["Martin's Toadlet", 'Uperoleia martini', 'Endangered'],
  ['Rugose Toadlet', 'Uperoleia rugosa', 'Endangered'],
  ["Sloane's Froglet", 'Crinia sloanei', 'Endangered'],
  ['Southern Barred Frog', 'Mixophyes balbus', 'Critically Endangered'],
  ['Southern Toadlet', 'Pseudophryne semimarmorata', 'Endangered'],
  ['Spotted Tree Frog', 'Litoria spenceri', 'Critically Endangered'],
  ["Watson's Tree Frog", 'Litoria watsoni', 'Endangered'],
];

export interface ThreatenedMatch {
  /** Listed outright, or only some forms of the species are. */
  certain: boolean;
  taxa: { name: string; status: string }[];
}

const letters = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z]/g, '');
const words = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, '').split(/\s+/).filter(Boolean);
const species = (s: string) => words(s).slice(0, 2).join(' ');

/**
 * App names that the general matching below would get wrong, each reviewed by
 * hand. null means not listed.
 */
const REVIEWED: Record<string, { certain: boolean; taxa: string[] } | null> = {
  // DEECA's record sheet uses older bat names than its threatened list.
  'common bent-wing bat': {
    certain: true,
    taxa: ['Common Bent-wing Bat (eastern subspecies)', 'Southern Bent-wing Bat'],
  },
  'common bent-wing bat (eastern ssp.)': {
    certain: true,
    taxa: ['Common Bent-wing Bat (eastern subspecies)'],
  },
  'common bent-wing bat (southern ssp.)': { certain: true, taxa: ['Southern Bent-wing Bat'] },
  'greater long-eared bat': { certain: true, taxa: ['South-eastern Long-eared Bat'] },
  // The form found in Victoria is the listed one.
  'hooded robin': { certain: true, taxa: ['Hooded Robin (south-eastern)'] },
  'intermediate egret': { certain: true, taxa: ['Plumed Egret'] },
  "major mitchell's cockatoo": { certain: true, taxa: ['Pink Cockatoo (eastern)'] },
  // Same species under another common name. Some screens only pass the common
  // name, so these cannot rely on the scientific one.
  'southern bell frog': { certain: true, taxa: ['Growling Grass Frog'] },
  'eastern ground parrot': { certain: true, taxa: ['Ground Parrot'] },
  'south-eastern glossy black-cockatoo': { certain: true, taxa: ['Glossy Black-Cockatoo'] },
  'tasmanian pademelon': { certain: true, taxa: ['Rufous-bellied Pademelon'] },
  'adelaide snake-eye': { certain: true, taxa: ['Samphire Skink'] },
  'broadshelled tortoise': { certain: true, taxa: ['Broad-shelled Turtle'] },
  'bull skink': { certain: true, taxa: ['Heath Skink'] },
  'carpet python': { certain: true, taxa: ['Carpet Python', 'Diamond Python'] },
  'eastern bearded dragon': { certain: true, taxa: ['Bearded Dragon'] },
  'eastern hooded scaly-foot': { certain: true, taxa: ['Hooded Scaly-foot'] },
  'western hooded scaly-foot': { certain: true, taxa: ['Hooded Scaly-foot'] },
  "krefft's river turtle": { certain: true, taxa: ['Murray River Turtle'] },
  'macquarie river turtle': { certain: true, taxa: ['Murray River Turtle'] },
  'macquarie turtle': { certain: true, taxa: ['Murray River Turtle'] },
  'mainland she-oak skink': { certain: true, taxa: ['Eastern She-oak Skink'] },
  'pink-tailed legless lizard': { certain: true, taxa: ['Pink-tailed Worm-Lizard'] },
  "rosenberg's monitor": { certain: true, taxa: ["Rosenberg's Goanna"] },
  // Only one form is listed.
  'yellow-tufted honeyeater': { certain: false, taxa: ['Helmeted Honeyeater'] },
  'common wallaroo': { certain: false, taxa: ['Eastern Wallaroo'] },
  'mountain dragon': { certain: false, taxa: ['Mountain Dragon Grampians form'] },
  'southern water skink': { certain: false, taxa: ['Corangamite Water Skink'] },
  // Covers species that are not listed.
  'bearded dragon': { certain: false, taxa: ['Bearded Dragon'] },
  // Other forms of a listed species.
  'regent parrot (wa subspecies)': null,
  'brush-tailed bettong (woylie)': null,
  dog: null,
};

const pick = (names: string[]) =>
  names.map((n) => {
    const row = FFG_THREATENED.find(([common]) => common === n)!;
    return { name: row[0], status: row[2] };
  });

/**
 * Whether a species is on the threatened list. Matches either name, so it also
 * covers species typed in by hand or added to the list later.
 */
export function threatenedInVictoria(
  name: string | null | undefined,
  scientificName?: string | null
): ThreatenedMatch | null {
  const common = name?.trim();
  if (!common) return null;
  const reviewed = REVIEWED[common.toLowerCase()];
  if (reviewed === null) return null;
  if (reviewed) return { certain: reviewed.certain, taxa: pick(reviewed.taxa) };

  const sci = words(scientificName ?? '');
  const hits = FFG_THREATENED.filter(
    ([listed, listedSci, , old = []]) =>
      letters(listed) === letters(common) ||
      (sci.length >= 2 && [listedSci, ...old].some((s) => species(s) === sci.slice(0, 2).join(' ')))
  );
  if (hits.length === 0) return null;
  const certain = hits.some(
    ([listed, listedSci]) =>
      letters(listed) === letters(common) ||
      words(listedSci).length === 2 ||
      (sci.length > 2 && words(listedSci)[2] === sci[2])
  );
  return { certain, taxa: hits.map(([n, , status]) => ({ name: n, status })) };
}
