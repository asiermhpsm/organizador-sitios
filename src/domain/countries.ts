import { sortByName } from './place'

export type Continent = 'EU' | 'NA' | 'SA' | 'AS' | 'AF' | 'OC' | 'AN'

/** Names of the continents. Central America and the Caribbean belong to the north. */
export const CONTINENT_NAMES: Record<Continent, string> = {
  EU: 'Europa',
  NA: 'América del Norte',
  SA: 'América del Sur',
  AS: 'Asia',
  AF: 'África',
  OC: 'Oceanía',
  AN: 'Antártida',
}

/** The 193 members of the United Nations, the Vatican and Palestine, by continent as GeoNames divides them. */
const COUNTED: Record<Continent, string> = {
  EU: 'AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS'
    + ' RU SE SI SK SM UA VA',
  NA: 'AG BB BS BZ CA CR CU DM DO GD GT HN HT JM KN LC MX NI PA SV TT US VC',
  SA: 'AR BO BR CL CO EC GY PE PY SR UY VE',
  AS: 'AE AF AM AZ BD BH BN BT CN GE ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MV MY NP OM PH PK PS QA SA SG'
    + ' SY TH TJ TM TR UZ VN YE',
  AF: 'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RW'
    + ' SC SD SL SN SO SS ST SZ TD TG TN TZ UG ZA ZM ZW',
  OC: 'AU FJ FM KI MH NR NZ PG PW SB TL TO TV VU WS',
  AN: '',
}

/** Territories that can be marked, but are not among the countries of the world. */
const TERRITORIES: Record<Continent, string> = {
  EU: 'AX FO GG GI IM JE SJ XK',
  NA: 'AI AW BL BM BQ CW GL GP KY MF MQ MS PM PR SX TC VG VI',
  SA: 'FK GF',
  AS: 'CC HK IO MO TW',
  AF: 'EH RE SH YT',
  OC: 'AS CK CX GU MP NC NF NU PF PN TK WF',
  AN: 'AQ GS HM TF',
}

/** Names that change between browsers, or that the browser does not have in Spanish. */
const NAMES: Partial<Record<string, string>> = {
  CI: 'Costa de Marfil', FK: 'Islas Malvinas', HK: 'Hong Kong', MO: 'Macao', PS: 'Palestina',
}

export interface Country {
  /** Two letters of ISO 3166. It is saved in the phone. */
  code: string
  name: string
  continent: Continent
  /** Whether it is one of the countries of the world, and not a territory. */
  counts: boolean
}

const names = new Intl.DisplayNames('es', { type: 'region' })

const read = (codes: Record<Continent, string>, counts: boolean): Country[] =>
  Object.entries(codes).flatMap(([continent, list]) => list.split(' ').filter(Boolean).map((code) => (
    { code, name: NAMES[code] ?? String(names.of(code)), continent: continent as Continent, counts }
  )))

/** Every country and territory, by name. */
export const COUNTRIES: Country[] = sortByName([...read(COUNTED, true), ...read(TERRITORIES, false)])

/** Countries of the world: the total for the percentages. */
export const COUNTRY_COUNT = COUNTRIES.filter(({ counts }) => counts).length

const byCode = new Map(COUNTRIES.map((country) => [country.code, country]))

/** Returns a country or territory by its code of two letters. */
export function findCountry(code: string): Country | undefined {
  return byCode.get(code)
}

/** Returns the name of a country, or its code if it is not known. */
export function countryName(code: string): string {
  return findCountry(code)?.name ?? code
}

/** Returns the flag of a country, which is written with the two letters of its code turned into special ones. */
export function countryFlag(code: string): string {
  return code.replace(/./g, (letter) => String.fromCodePoint(0x1F1E6 + letter.charCodeAt(0) - 'A'.charCodeAt(0)))
}
