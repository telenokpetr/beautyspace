"""Shared disk policy and process lock for catalog, guard and backup."""
from contextlib import contextmanager
import fcntl
import json
import os
import shutil
import tempfile


@contextmanager
def control_lock(root):
    with (root / 'media-control.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def write_json(path, value):
    fd, temporary = tempfile.mkstemp(dir=path.parent, prefix=path.name + '.')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
            json.dump(value, stream, ensure_ascii=False, indent=2)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def available(settings):
    return shutil.disk_usage('/Volume1/media-data').free >= float(settings['minimum_free_gib']) * 1024**3
