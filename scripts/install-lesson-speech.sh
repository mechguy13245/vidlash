#!/usr/bin/env bash
set -euo pipefail

# Amazon Linux does not ship espeak-ng. Build a pinned upstream release without
# hardware audio or Sonic; the renderer only requests PCM WAV file output.
sudo dnf install -y gcc gcc-c++ make autoconf automake libtool pkgconf-pkg-config tar gzip fontconfig dejavu-sans-fonts
lesson_build_dir="$(mktemp -d)"
trap 'rm -rf "$lesson_build_dir"' EXIT
curl --fail --silent --show-error --location --proto '=https' --tlsv1.2 --max-time 180 --retry 3 \
  'https://codeload.github.com/espeak-ng/espeak-ng/tar.gz/refs/tags/1.52.0' \
  --output "$lesson_build_dir/espeak.tar.gz"
printf '%s  %s\n' 'bb4338102ff3b49a81423da8a1a158b420124b055b60fa76cfb4b18677130a23' "$lesson_build_dir/espeak.tar.gz" | sha256sum --check -
tar --extract --gzip --file "$lesson_build_dir/espeak.tar.gz" --directory "$lesson_build_dir" --no-same-owner
cd "$lesson_build_dir/espeak-ng-1.52.0"
./autogen.sh
./configure --prefix=/usr/local --without-pcaudiolib --without-sonic --disable-shared
make -j4
sudo make install
fc-cache -f
/usr/local/bin/espeak-ng --version
