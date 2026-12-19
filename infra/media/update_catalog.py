#!/usr/bin/env python3
"""Build a bounded Radarr list from IMDb ratings and dated release metadata."""
import csv
import datetime as dt
import gzip
import json
import os
import pathlib
import shutil
import time
import urllib.parse
import urllib.request
from media_control import control_lock, write_json, available

ROOT = pathlib.Path('/Volume1/media-stack')
CACHE = ROOT / 'catalog-cache'
PUBLIC = ROOT / 'catalog'
SETTINGS = ROOT / 'catalog-settings.json'
DEFAULTS = {
    'rating_above': 5.5,
    'minimum_votes': 100,
    'fresh_days': 90,
    'maximum_movies': 25,
    'lookups_per_run': 120,
    'minimum_free_gib': 100,
    'ratings_cache_hours': 24,
    'titles_cache_hours': 168,
    'search_missing': True,
}


def download(name, ttl_hours):
    path = CACHE / name
    if path.exists() and time.time() - path.stat().st_mtime < ttl_hours * 3600:
        return path
    temp = path.with_suffix(path.suffix + '.partial')
    request = urllib.request.Request('https://datasets.imdbws.com/' + name,
                                     headers={'User-Agent': 'Personal-NAS-Media/1.0'})
    with urllib.request.urlopen(request, timeout=120) as response, temp.open('wb') as out:
        shutil.copyfileobj(response, out, length=1024 * 1024)
    with gzip.open(temp, 'rt', encoding='utf-8') as data:
        if not data.readline().startswith('tconst\t'):
            raise RuntimeError('Unexpected IMDb dataset header')
    os.replace(temp, path)
    return path


def rows(path):
    with gzip.open(path, 'rt', encoding='utf-8', newline='') as data:
        yield from csv.DictReader(data, delimiter='\t', quoting=csv.QUOTE_NONE)


def past_release(movie, today):
    dates = []
    # Prefer home releases; fall back to theatrical dates only if neither exists.
    values = [movie.get('digitalRelease'), movie.get('physicalRelease')]
    if not any(values):
        values = [movie.get('inCinemas')]
    for value in values:
        if value:
            try:
                day = dt.date.fromisoformat(value[:10])
                if day <= today:
                    dates.append(day)
            except ValueError:
                pass
    return max(dates) if dates else None


def search_missing(selected, credentials):
    """Retry missing selected movies after the user connects an indexer."""
    base = 'http://192.168.1.111:7878/api/v3/'
    headers = {'X-Api-Key': credentials['radarr']['api_key'], 'Content-Type': 'application/json'}

    def request(path, data=None):
        req = urllib.request.Request(base + path, headers=headers,
            data=json.dumps(data).encode() if data is not None else None)
        with urllib.request.urlopen(req, timeout=30) as response:
            return json.load(response)

    if not any(i.get('enableAutomaticSearch') for i in request('indexer')):
        print('MISSING_SEARCH_WAITING_FOR_INDEXER')
        return
    queued = {i.get('movieId') for i in request('queue?pageSize=1000').get('records', [])}
    wanted = {m['id'] for m in selected}
    missing = [m['id'] for m in request('movie') if m.get('tmdbId') in wanted and
               m.get('monitored') and not m.get('hasFile') and m['id'] not in queued]
    if missing:
        request('command', {'name': 'MoviesSearch', 'movieIds': missing})
    print('MISSING_SEARCH_QUEUED', len(missing))


def main():
    for directory in (CACHE, PUBLIC):
        directory.mkdir(parents=True, exist_ok=True)
    if not SETTINGS.exists():
        write_json(SETTINGS, DEFAULTS)
    settings = DEFAULTS | json.loads(SETTINGS.read_text())
    # Bound imported settings to keep an accidental typo from filling the NAS.
    limit = min(100, max(1, int(settings['maximum_movies'])))
    budget = min(500, max(1, int(settings['lookups_per_run'])))
    today = dt.date.today()
    cutoff = today - dt.timedelta(days=max(1, int(settings['fresh_days'])))
    free = shutil.disk_usage('/Volume1/media-data').free
    if free < float(settings['minimum_free_gib']) * 1024**3:
        write_json(PUBLIC / 'list.json', [])
        write_json(PUBLIC / 'status.json', {'state': 'paused_low_space', 'updated': dt.datetime.now(dt.timezone.utc).isoformat()})
        print('CATALOG_PAUSED_LOW_SPACE')
        return
    titles = download('title.basics.tsv.gz', float(settings['titles_cache_hours']))
    ratings = download('title.ratings.tsv.gz', float(settings['ratings_cache_hours']))
    recent = {}
    for row in rows(titles):
        year = row.get('startYear', '')
        if row.get('titleType') == 'movie' and row.get('isAdult') == '0' and year.isdigit() and int(year) >= cutoff.year:
            recent[row['tconst']] = {'title': row['primaryTitle'], 'year': int(year)}
    candidates = {}
    for row in rows(ratings):
        imdb = row['tconst']
        if imdb in recent and float(row['averageRating']) > float(settings['rating_above']) and int(row['numVotes']) >= int(settings['minimum_votes']):
            candidates[imdb] = recent[imdb] | {'rating': float(row['averageRating']), 'votes': int(row['numVotes'])}
    del recent
    metadata_file = CACHE / 'release-metadata.json'
    metadata = json.loads(metadata_file.read_text()) if metadata_file.exists() else {}
    credentials = json.loads((ROOT / 'secrets/credentials.json').read_text())
    pending = [imdb for imdb in candidates if time.time() - metadata.get(imdb, {}).get('checked', 0) > 7 * 86400]
    # New ids first, then oldest checks: refreshes cannot starve the backlog.
    pending.sort(key=lambda imdb: (imdb in metadata,
                                  metadata.get(imdb, {}).get('checked', 0), -int(imdb[2:])))
    failed = 0
    looked_up = 0
    for imdb in pending[:budget]:
        url = 'http://192.168.1.111:7878/api/v3/movie/lookup?term=' + urllib.parse.quote('imdb:' + imdb)
        request = urllib.request.Request(url, headers={'X-Api-Key': credentials['radarr']['api_key']})
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                movies = json.load(response)
            match = next((movie for movie in movies if movie.get('imdbId') == imdb), None)
            metadata[imdb] = {'checked': time.time(), 'movie': match}
            looked_up += 1
            failed = 0
        except Exception as error:
            failed += 1
            print('METADATA_LOOKUP_FAILED', type(error).__name__, flush=True)
            if failed >= 3:
                break
        if looked_up and looked_up % 10 == 0:
            write_json(metadata_file, metadata)
        time.sleep(0.25)
    write_json(metadata_file, metadata)
    eligible = []
    for imdb, candidate in candidates.items():
        movie = metadata.get(imdb, {}).get('movie')
        if movie and movie.get('tmdbId'):
            release = past_release(movie, today)
            if release and cutoff <= release <= today:
                eligible.append(candidate | {'imdbId': imdb, 'id': movie['tmdbId'], 'release': release.isoformat()})
    eligible.sort(key=lambda movie: (movie['release'], movie['rating'], movie['votes']), reverse=True)
    selected = eligible[:limit]
    with control_lock(ROOT):
        if not available(settings):
            write_json(PUBLIC / 'list.json', [])
            write_json(PUBLIC / 'status.json', {'state': 'paused_low_space'})
            return
        # Radarr's RadarrList parser consumes positive TMDb `id` values.
        write_json(PUBLIC / 'list.json', [{'id': movie['id']} for movie in selected])
        write_json(PUBLIC / 'movies.json', selected)
        write_json(PUBLIC / 'status.json', {
            'state': 'ready', 'updated': dt.datetime.now(dt.timezone.utc).isoformat(),
            'source': 'IMDb official non-commercial datasets',
            'candidates': len(candidates), 'looked_up_this_run': looked_up,
            'pending_metadata': max(0, len(pending) - looked_up),
            'eligible': len(eligible), 'selected': len(selected), 'settings': settings,
        })
        print('CATALOG_READY candidates=%d eligible=%d selected=%d lookups=%d' %
              (len(candidates), len(eligible), len(selected), looked_up))
        if settings.get('search_missing', True):
            search_missing(selected, credentials)



if __name__ == '__main__':
    main()
