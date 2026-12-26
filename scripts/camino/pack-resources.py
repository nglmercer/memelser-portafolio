#!/usr/bin/env python3
"""Build one private resource archive from a locally built Horizon Web fs folder."""

import argparse
import io
from pathlib import Path
import tarfile


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("resources", type=Path, help="Horizon Web's web/dist/fs folder")
    parser.add_argument("output", type=Path, help="New .tar.gz file to open in Camino")
    args = parser.parse_args()

    archives = [args.resources / f"{name}.tar.gz" for name in ("boot", "worldgen", "biome-parameters")]
    for archive in archives:
        if not archive.is_file():
            parser.error(f"Missing {archive}. Run Horizon Web's build with your prepared resources first.")

    with args.output.open("xb") as output, tarfile.open(fileobj=output, mode="w:gz", compresslevel=4, format=tarfile.GNU_FORMAT) as packed:
        marker = tarfile.TarInfo("camino-horizon-resources-v1")
        packed.addfile(marker, io.BytesIO())
        for archive in archives:
            with tarfile.open(archive, mode="r|gz") as source:
                for member in source:
                    if member.isfile():
                        packed.addfile(member, source.extractfile(member))

    print(f"Open {args.output} in Camino del Año. Keep the archive on your device.")


if __name__ == "__main__":
    main()
