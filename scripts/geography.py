"""Prepares the geographic data that goes inside the app: outlines of the countries and a list of cities.

Usage: python scripts/geography.py FOLDER

FOLDER keeps the original files (about 210 MB). Those that are missing are downloaded. The results are
written in `src/geo`. It only needs Python, without other packages.

Sources: Natural Earth (public domain) and GeoNames (CC BY 4.0, credited in the settings of the app).
"""

import collections
import io
import json
import pathlib
import sys
import unicodedata
import urllib.request
import zipfile

GEONAMES = 'https://download.geonames.org/export/dump/'
SOURCES = {
    'units.geojson': 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/'
                     'ne_50m_admin_0_map_units.geojson',
    'ci.txt': GEONAMES + 'countryInfo.txt',
    'admin1.txt': GEONAMES + 'admin1CodesASCII.txt',
    'c15.zip': GEONAMES + 'cities15000.zip',
    'alt.zip': GEONAMES + 'alternateNamesV2.zip',
}
OUTPUT = pathlib.Path(__file__).parent.parent / 'src' / 'geo'

# Countries that no longer exist, and islands without population nor outline.
LEFT_OUT = {'AN', 'CS', 'BV', 'UM'}

# Neighbourhoods, and towns that are historical, abandoned or destroyed.
NOT_CITIES = {'PPLX', 'PPLH', 'PPLQ', 'PPLW'}

Position = list[float]
Polygon = list[list[Position]]


def download(folder: pathlib.Path) -> None:
    """Downloads the original files that are not in the folder yet."""
    folder.mkdir(parents=True, exist_ok=True)
    for name, url in SOURCES.items():
        if not (folder / name).exists():
            print('Downloading', url)
            urllib.request.urlretrieve(url, folder / name)


def read_countries(folder: pathlib.Path) -> dict[str, list[str]]:
    """Returns the fields of each country of GeoNames by its code of two letters."""
    lines = (folder / 'ci.txt').read_text(encoding='utf8').splitlines()
    rows = [line.split('\t') for line in lines if line and not line.startswith('#')]
    return {row[0]: row for row in rows if row[0] not in LEFT_OUT}


def round_polygon(polygon: Polygon) -> Polygon:
    """Keeps two decimals, about 1 km, and removes the points that become repeated."""
    rings = []
    for ring in polygon:
        points: list[Position] = []
        for lng, lat in ring:
            point = [round(lng, 2), round(lat, 2)]
            if not points or points[-1] != point:
                points.append(point)
        # A ring needs three different points, and the first one again.
        if len(points) >= 4:
            rings.append(points)
    return rings


def write_outlines(folder: pathlib.Path, countries: dict[str, list[str]], capitals: dict[str, Position]) -> None:
    """Writes the outline of each country, or the position of its capital if it has none."""
    long_codes = {row[1]: code for code, row in countries.items()}
    polygons: dict[str, list[Polygon]] = collections.defaultdict(list)
    for feature in json.loads((folder / 'units.geojson').read_text(encoding='utf8'))['features']:
        fields = feature['properties']
        # Some territories only say which country they belong to.
        candidates = [fields.get('ISO_A2'), fields.get('ISO_A2_EH')]
        candidates += [long_codes.get(fields.get(name)) for name in ('SU_A3', 'GU_A3', 'ADM0_A3')]
        candidates += [fields.get('WB_A2')]
        code = next((candidate for candidate in candidates if candidate in countries), None)
        if code is None:
            print('Without a country:', fields['NAME'])
            continue
        geometry = feature['geometry']
        parts = [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']
        polygons[code] += [polygon for polygon in map(round_polygon, parts) if polygon]

    features = []
    for code in sorted(countries):
        if polygons[code]:
            geometry = {'type': 'MultiPolygon', 'coordinates': polygons[code]}
        else:
            print('Without an outline:', countries[code][4])
            geometry = {'type': 'Point', 'coordinates': capitals[code]}
        features.append({'type': 'Feature', 'properties': {'code': code}, 'geometry': geometry})
    content = json.dumps({'type': 'FeatureCollection', 'features': features}, separators=(',', ':'))
    (OUTPUT / 'outlines.json').write_text(content, encoding='utf8')


def read_names(folder: pathlib.Path, languages: dict[str, list[str]]) -> dict[str, dict[str, str]]:
    """Returns the best name of each city in each of its languages, without colloquial nor historical ones."""
    best: dict[tuple[str, str], tuple[tuple[bool, bool], str]] = {}
    with zipfile.ZipFile(folder / 'alt.zip') as archive, archive.open('alternateNamesV2.txt') as file:
        for line in io.TextIOWrapper(file, encoding='utf8'):
            _, city, language, name, preferred, short, colloquial, historical = line.rstrip('\n').split('\t')[:8]
            if language not in languages.get(city, []) or colloquial == '1' or historical == '1':
                continue
            score = (preferred == '1', short != '1')
            if (city, language) not in best or score > best[city, language][0]:
                best[city, language] = (score, name)
    names: dict[str, dict[str, str]] = collections.defaultdict(dict)
    for (city, language), (_, name) in best.items():
        names[city][language] = name
    return names


def to_key(name: str) -> str:
    """Leaves only what matters to search a name, as the app does."""
    letters = unicodedata.normalize('NFD', name.lower())
    return ''.join(letter for letter in letters if letter.isalnum())


def is_latin(name: str) -> bool:
    """Says whether a name is written with the letters of the keyboard of the user."""
    return all('LATIN' in unicodedata.name(letter, '') for letter in name if letter.isalpha())


def write_cities(folder: pathlib.Path, rows: list[list[str]], countries: dict[str, list[str]]) -> None:
    """Writes one city per line, from the most to the least populated.

    Columns: country, name, other names in the languages of the country joined with "|", latitude, longitude, province if it is in Spain,
    and region if there is another city with the same name in the country.
    """
    cities = [row for row in rows if row[8] in countries and row[7] not in NOT_CITIES]
    cities.sort(key=lambda row: (-int(row[14]), int(row[0])))
    # The main languages of each country: "it-IT,de-IT" are Italian and German.
    spoken = {code: [tag.split('-')[0] for tag in row[15].split(',')[:4]] for code, row in countries.items()}
    names = read_names(folder, {row[0]: ['es', *spoken[row[8]]] for row in cities})
    spanish = {city: found['es'] for city, found in names.items() if 'es' in found}
    regions = dict(line.split('\t')[:2] for line in (folder / 'admin1.txt').read_text(encoding='utf8').splitlines())
    name_of = {row[0]: spanish.get(row[0], row[1]) for row in cities}
    repeated = collections.Counter((name_of[row[0]], row[8]) for row in cities)

    lines = []
    for row in cities:
        name, code = name_of[row[0]], row[8]
        others: list[str] = []
        for other in [row[1], *(names.get(row[0], {}).get(language, '') for language in spoken[code])]:
            if is_latin(other) and to_key(other) not in map(to_key, ['', name, *others]):
                others.append(other)
        # The codes of ISO 3166-2, which only differ in Melilla.
        province = {'ME': 'ML'}.get(row[11], row[11]) if code == 'ES' else ''
        region = regions.get(f'{code}.{row[10]}', '') if repeated[name, code] > 1 else ''
        fields = [code, name, '|'.join(others), f'{float(row[4]):.2f}', f'{float(row[5]):.2f}', province, region]
        lines.append('\t'.join(fields).rstrip('\t'))
    (OUTPUT / 'cities.txt').write_text('\n'.join(lines), encoding='utf8', newline='\n')
    print(len(lines), 'cities,', len(spanish), 'with a Spanish name')


def main() -> None:
    """Downloads what is missing and writes both files."""
    folder = pathlib.Path(sys.argv[1])
    download(folder)
    countries = read_countries(folder)
    with zipfile.ZipFile(folder / 'c15.zip') as archive:
        rows = [line.split('\t') for line in archive.read('cities15000.txt').decode('utf8').splitlines()]
    capitals = {row[8]: [round(float(row[5]), 2), round(float(row[4]), 2)] for row in rows if row[7] == 'PPLC'}
    OUTPUT.mkdir(exist_ok=True)
    write_outlines(folder, countries, capitals)
    write_cities(folder, rows, countries)


if __name__ == '__main__':
    main()
