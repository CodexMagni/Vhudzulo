/** Real South African places and property features. Every database needs them, because a listing must have a suburb. */
import type { PrismaClient } from "../src/generated/prisma/client";

/** Province, then city, its other names, and its suburbs. */
const PLACES: Record<string, Record<string, [alt: string[], suburbs: string]>> = {
  Gauteng: {
    Johannesburg: [["Joburg", "Jozi"], "Rosebank, Melville, Greenside, Parkhurst, Parktown, Parkview, Houghton, Killarney, Saxonwold, Hyde Park, Craighall, Emmarentia, Linden, Northcliff, Auckland Park, Braamfontein, Maboneng, Newtown, Yeoville, Observatory (Johannesburg), Berea (Johannesburg), Hillbrow, Orange Grove, Kensington, Bezuidenhout Valley, Turffontein, Rosettenville, Mondeor, Glenvista, Winchester Hills, Ormonde, Lenasia, Ennerdale, Eldorado Park, Orange Farm, Johannesburg Central"],
    Soweto: [[], "Orlando East, Orlando West, Diepkloof, Pimville, Protea Glen, Meadowlands, Dobsonville, Jabavu, Naledi, Chiawelo, Dube, Zola"],
    Sandton: [[], "Sandown, Morningside, Rivonia, Bryanston, Sunninghill, Fourways, Lonehill, Douglasdale, Paulshof, Gallo Manor, Wendywood, Illovo, Parkmore, Alexandra"],
    Randburg: [[], "Ferndale, Bordeaux, Blairgowrie, Robindale, Northgate, North Riding, Cosmo City, Bromhof, Boskruin, Randpark Ridge"],
    Roodepoort: [[], "Florida, Weltevreden Park, Ruimsig, Constantia Kloof, Wilgeheuwel, Honeydew, Little Falls, Strubens Valley"],
    Midrand: [[], "Waterfall, Carlswald, Halfway House, Noordwyk, Vorna Valley, Kyalami, Blue Hills, Ebony Park, Country View"],
    Pretoria: [["Tshwane"], "Hatfield, Brooklyn, Menlyn, Arcadia, Sunnyside, Lynnwood, Waterkloof, Garsfontein, Faerie Glen, Moreleta Park, Silver Lakes, Equestria, Montana, Wonderboom, Pretoria North, Pretoria West, Akasia, Mamelodi, Atteridgeville, Soshanguve, Hammanskraal, Mabopane, Ga-Rankuwa, Queenswood, Pretoria Central"],
    Centurion: [[], "Irene, Eldoraigne, Wierda Park, Highveld, Rooihuiskraal, The Reeds, Olievenhoutbosch, Lyttelton, Midstream"],
    "Kempton Park": [[], "Tembisa, Birchleigh, Glen Marais, Bonaero Park, Norkem Park, Pomona, Edleen"],
    Germiston: [[], "Bedfordview, Primrose, Lambton, Katlehong, Thokoza, Elsburg, Wadeville"],
    Boksburg: [[], "Sunward Park, Parkrand, Beyers Park, Vosloorus, Bartlett, Atlasville"],
    Benoni: [[], "Northmead, Rynfield, Farrarmere, Daveyton, Crystal Park, Actonville"],
    Alberton: [[], "New Redruth, Meyersdal, Brackenhurst, Verwoerdpark, Randhart"],
    Krugersdorp: [["Mogale City"], "Noordheuwel, Kenmare, Monument, Rangeview, Kagiso"],
    Vereeniging: [["Vaal"], "Three Rivers, Arcon Park, Sharpeville, Risiville"],
    Vanderbijlpark: [["Vaal"], "Sebokeng, Evaton, Boipatong, Bophelong"],
  },
  Limpopo: {
    Polokwane: [["Pietersburg"], "Bendor, Fauna Park, Flora Park, Ster Park, Seshego, Nirvana, Ivy Park, Westenburg, Serala View, Mankweng, Polokwane Central"],
    Thohoyandou: [[], "Block F, Shayandima, Block G, Block J, Block P, Sibasa, Makwarela, Muledane, Maungani, Ngovhela, Tshilungoma, Thohoyandou Central"],
    Makhado: [["Louis Trichardt"], "Louis Trichardt Central, Tshikota, Dzanani, Vleyfontein, Waterval, Elim"],
    Tzaneen: [[], "Aqua Park, Flora Park Tzaneen, Arbor Park, Nkowankowa, Lenyenye, Haenertsburg"],
    Musina: [["Messina"], "Musina Central, Nancefield, Campbell"],
    Giyani: [[], "Giyani Section A, Giyani Section D, Giyani Section E, Kremetart"],
    Phalaborwa: [["Ba-Phalaborwa"], "Phalaborwa Central, Namakgale, Lulekani"],
    Mokopane: [["Potgietersrus"], "Mokopane Central, Mahwelereng"],
    "Bela-Bela": [["Warmbaths"], "Bela-Bela Central, Bela-Bela Township"],
    Lephalale: [["Ellisras"], "Onverwacht, Marapong, Lephalale Central"],
    Burgersfort: [[], "Burgersfort Central, Praktiseer, Steelpoort"],
  },
  "Western Cape": {
    "Cape Town": [["Kaapstad"], "Sea Point, Constantia, Observatory, Green Point, Gardens, Tamboerskloof, Vredehoek, Woodstock, Salt River, Camps Bay, Hout Bay, Claremont, Newlands, Rondebosch, Rosebank (Cape Town), Kenilworth, Wynberg, Plumstead, Bergvliet, Tokai, Muizenberg, Fish Hoek, Simon's Town, Noordhoek, Pinelands, Athlone, Mitchells Plain, Khayelitsha, Gugulethu, Langa, Nyanga, Philippi, Milnerton, Table View, Bloubergstrand, Parklands, Century City, Cape Town City Centre"],
    Bellville: [[], "Durbanville, Tyger Valley, Parow, Goodwood, Kuils River, Brackenfell, Kraaifontein, Delft, Bellville Central"],
    "Somerset West": [["Helderberg"], "Strand, Gordon's Bay, Heldervue, Somerset West Central"],
    Stellenbosch: [[], "Die Boord, Paradyskloof, Kayamandi, Stellenbosch Central, Franschhoek"],
    Paarl: [[], "Paarl Central, Paarl North, Mbekweni, Wellington"],
    George: [[], "Heather Park, Thembalethu, Pacaltsdorp, Wilderness, George Central"],
    Knysna: [[], "Knysna Central, Thesen Islands, Sedgefield, Plettenberg Bay"],
    "Mossel Bay": [["Mosselbaai"], "Hartenbos, Dana Bay, Mossel Bay Central"],
    Hermanus: [[], "Hermanus Central, Sandbaai, Onrus, Zwelihle"],
    Worcester: [[], "Worcester Central, Zwelethemba"],
  },
  "KwaZulu-Natal": {
    Durban: [["eThekwini"], "Umhlanga, Berea, Morningside (Durban), Musgrave, Glenwood, Durban North, Durban Central, La Lucia, Bluff, Chatsworth, Phoenix, Umlazi, KwaMashu, Inanda, Queensburgh, Westville, Pinetown, Kloof, Hillcrest, Verulam, Tongaat, Amanzimtoti"],
    Ballito: [["Dolphin Coast"], "Ballito Central, Salt Rock, Sheffield Beach, KwaDukuza"],
    Pietermaritzburg: [["Msunduzi"], "Scottsville, Hayfields, Chase Valley, Northdale, Imbali, Edendale, Hilton, Howick, Pietermaritzburg Central"],
    "Richards Bay": [["uMhlathuze"], "Meerensee, Arboretum, Birdswood, Empangeni, Esikhawini"],
    Newcastle: [[], "Newcastle Central, Madadeni, Osizweni, Amajuba Park"],
    "Port Shepstone": [["South Coast"], "Margate, Shelly Beach, Uvongo, Port Shepstone Central"],
    Ladysmith: [[], "Ladysmith Central, Ezakheni"],
  },
  "Eastern Cape": {
    Gqeberha: [["Port Elizabeth"], "Summerstrand, Walmer, Humewood, Newton Park, Lorraine, Mill Park, Sherwood, Bluewater Bay, New Brighton, Motherwell, Gqeberha Central"],
    Kariega: [["Uitenhage"], "Kariega Central, KwaNobuhle, Despatch"],
    "East London": [["Buffalo City"], "Beacon Bay, Nahoon, Vincent, Gonubie, Quigney, Mdantsane, East London Central"],
    Mthatha: [["Umtata"], "Ikwezi, Northcrest, Southernwood, Mthatha Central"],
    Makhanda: [["Grahamstown"], "Makhanda Central, Joza"],
    Qonce: [["King William's Town"], "Qonce Central, Bhisho, Zwelitsha"],
    Komani: [["Queenstown"], "Komani Central, Ezibeleni"],
    "Jeffreys Bay": [["Jeffreysbaai"], "Wavecrest, Aston Bay, Jeffreys Bay Central"],
  },
  "Free State": {
    Bloemfontein: [["Mangaung"], "Langenhoven Park, Universitas, Westdene, Willows, Fichardt Park, Pellissier, Woodland Hills, Heidedal, Batho, Rocklands, Botshabelo, Thaba Nchu, Bloemfontein Central"],
    Welkom: [["Matjhabeng"], "Dagbreek, Riebeeckstad, Thabong, Welkom Central"],
    Sasolburg: [[], "Vaalpark, Zamdela, Sasolburg Central"],
    Bethlehem: [[], "Bethlehem Central, Bohlokong, Clarens"],
    Kroonstad: [[], "Kroonstad Central, Maokeng"],
    Phuthaditjhaba: [["QwaQwa"], "Phuthaditjhaba Central, Harrismith"],
  },
  Mpumalanga: {
    Mbombela: [["Nelspruit"], "Riverside Park, West Acres, Sonheuwel, Steiltes, KaNyamazane, White River, Hazyview, KaBokweni, Mbombela Central"],
    eMalahleni: [["Witbank"], "Del Judor, Reyno Ridge, Klarinet, KwaGuqa, eMalahleni Central"],
    Middelburg: [["Steve Tshwete"], "Aerorand, Mhluzi, Middelburg Central"],
    Secunda: [["Govan Mbeki"], "Secunda Central, Evander, Embalenhle, Trichardt"],
    Ermelo: [["Msukaligwa"], "Ermelo Central, Wesselton"],
    Malalane: [["Malelane"], "Malalane Central, Komatipoort, Kamhlushwa"],
  },
  "North West": {
    Rustenburg: [[], "Cashan, Safari Gardens, Geelhoutpark, Waterfall East, Tlhabane, Phokeng, Boitekong, Rustenburg Central"],
    Potchefstroom: [["Tlokwe"], "Baillie Park, Dassierand, Grimbeek Park, Ikageng, Potchefstroom Central"],
    Klerksdorp: [["Matlosana"], "Flamwood, Wilkoppies, Jouberton, Orkney, Stilfontein, Klerksdorp Central"],
    Mahikeng: [["Mafikeng"], "Mmabatho, Riviera Park, Montshioa, Mahikeng Central"],
    Brits: [["Madibeng"], "Hartbeespoort, Letlhabile, Brits Central"],
  },
  "Northern Cape": {
    Kimberley: [["Sol Plaatje"], "Monument Heights, Hadison Park, Beaconsfield, Galeshewe, Rhodesdene, Royldene, Kimberley Central"],
    Upington: [["Dawid Kruiper"], "Paballelo, Keidebees, Upington Central"],
    Kuruman: [["Ga-Segonyana"], "Kuruman Central, Mothibistad, Kathu"],
    Springbok: [["Nama Khoi"], "Springbok Central, Port Nolloth"],
  },
};
const FEATURES: Record<string, string[]> = {
  Outside: ["Swimming pool", "Garden", "Balcony", "Braai area"],
  Security: ["Alarm", "Electric fence", "Access gate"],
  Utilities: ["Solar power", "Borehole", "Fibre internet", "Prepaid electricity"],
  Inside: ["Built-in cupboards", "Air conditioning", "Furnished"],
};
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Adds what is missing and changes nothing that is there, so it runs before every start. */
export async function addReferenceData(db: PrismaClient) {
  const skipDuplicates = true;
  await db.province.createMany({ data: Object.keys(PLACES).map((name) => ({ name, slug: slug(name) })), skipDuplicates });
  const provinces = new Map((await db.province.findMany()).map((p) => [p.name, p.id]));
  const cities = Object.entries(PLACES).flatMap(([province, list]) => Object.entries(list).map(([name, [altNames, suburbs]]) => ({ provinceId: provinces.get(province)!, name, altNames, suburbs: suburbs.split(", ") })));
  await db.city.createMany({ data: cities.map(({ provinceId, name, altNames }) => ({ provinceId, name, altNames, slug: slug(name) })), skipDuplicates });
  const cityIds = new Map((await db.city.findMany()).map((c) => [`${c.provinceId} ${c.name}`, c.id]));
  await db.suburb.createMany({ data: cities.flatMap((c) => c.suburbs.map((name) => ({ cityId: cityIds.get(`${c.provinceId} ${c.name}`)!, name, slug: slug(`${name}-${c.name}`) }))), skipDuplicates });
  await db.feature.createMany({ data: Object.entries(FEATURES).flatMap(([group, names]) => names.map((name) => ({ name, group }))), skipDuplicates });
}
