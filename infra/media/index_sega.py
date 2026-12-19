#!/usr/bin/env python3
"""Index the existing SegaHub game folders for the NAS RetroArch installation."""
import hashlib
import json
import pathlib
import re
import shutil

CONFIG = pathlib.Path('/Volume1/media-stack/config/sega')
ROMS = pathlib.Path('/Volume1/public/Sega')


def clean_title(name):
    # Preserve the title-cleaning convention used by the user's SegaHub add-on.
    stem = pathlib.Path(name).stem
    translated = bool(re.search(r'T[+\s\-]?Rus|\[T-Rus|T\+Rus', stem, re.I))
    title = re.sub(r'^\s*\d+\s*-\s*', '', stem)
    title = re.split(r'\s[\(\[]', title)[0].strip() or stem
    return title + (' (рус.)' if translated else '')


def main():
    manifest = json.loads((CONFIG / 'rom-manifest.json').read_text())
    for relative, expected in manifest.items():
        path = (ROMS / relative).resolve()
        assert path.is_relative_to(ROMS.resolve())
        assert hashlib.sha256(path.read_bytes()).hexdigest() == expected, relative
    playlists = CONFIG / 'playlists'
    playlists.mkdir(exist_ok=True)
    total = 0
    for folder in sorted((ROMS / 'games').iterdir()):
        if not folder.is_dir():
            continue
        name = 'Sega - ' + folder.name
        artwork = CONFIG / 'thumbnails' / name / 'Named_Boxarts'
        artwork.mkdir(parents=True, exist_ok=True)
        items = []
        for rom in sorted(folder.glob('*.gen')):
            number = rom.name.split(' - ', 1)[0]
            label = number + ' - ' + clean_title(rom.name)
            items.append({'path': '/roms/' + rom.relative_to(ROMS).as_posix(),
                'label': label,
                'core_path': '/usr/lib/x86_64-linux-gnu/libretro/genesis_plus_gx_libretro.so',
                'core_name': 'Sega - MS/GG/MD/CD (Genesis Plus GX)',
                'crc32': '00000000|crc', 'db_name': name + '.lpl'})
            cover = rom.with_suffix('.png')
            if cover.exists():
                shutil.copyfile(cover, artwork / (label + '.png'))
        playlist = {'version': '1.5', 'default_core_path': '/usr/lib/x86_64-linux-gnu/libretro/genesis_plus_gx_libretro.so',
                    'default_core_name': 'Genesis Plus GX', 'label_display_mode': 0,
                    'right_thumbnail_mode': 1, 'left_thumbnail_mode': 0,
                    'sort_mode': 1, 'items': items}
        (playlists / (name + '.lpl')).write_text(json.dumps(playlist, ensure_ascii=False, indent=2))
        total += len(items)
    print('SEGA_VERIFIED files=%d games=%d' % (len(manifest), total))


if __name__ == '__main__':
    main()
