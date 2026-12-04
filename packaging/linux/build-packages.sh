#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-2.0.0-alpha.1}"
PUBLISH_DIR="${2:-publish/linux-x64}"
OUT_DIR="${3:-publish/linux-packages}"

if [[ ! -f "${PUBLISH_DIR}/nulvix-cli" ]]; then
  echo "Error: ${PUBLISH_DIR}/nulvix-cli not found." >&2
  exit 1
fi

CLEAN_VER="${VERSION#v}"
# RPM Version field cannot contain '-'
RPM_VER="${CLEAN_VER%%-*}"
RPM_REL="1"
if [[ "${CLEAN_VER}" == *-* ]]; then
  PRERELEASE="${CLEAN_VER#*-}"
  PRERELEASE_SAFE="${PRERELEASE//-/.}"
  RPM_REL="0.1.${PRERELEASE_SAFE}"
fi

ABS_OUT_DIR="$(mkdir -p "${OUT_DIR}" && cd "${OUT_DIR}" && pwd)"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "${WORK_DIR}"' EXIT

echo "=== Building Linux packages for version ${CLEAN_VER} (RPM: ${RPM_VER}-${RPM_REL}) ==="

# 1. Build Debian (.deb) package for Ubuntu, Debian, Linux Mint
DEB_STAGE="${WORK_DIR}/deb-stage"
mkdir -p "${DEB_STAGE}/DEBIAN" "${DEB_STAGE}/usr/bin"
install -m 0755 "${PUBLISH_DIR}/nulvix-cli" "${DEB_STAGE}/usr/bin/nulvix-cli"

cat > "${DEB_STAGE}/DEBIAN/control" <<EOF
Package: nulvix-cli
Version: ${CLEAN_VER}
Section: utils
Priority: optional
Architecture: amd64
Maintainer: Mir Resanul Karim <https://github.com/resanul/Nulvix>
Homepage: https://nulvix.vercel.app
Description: Nulvix Uninstaller CLI for Debian, Ubuntu, Mint, Rocky and RHEL
 Clean Linux package uninstaller, XDG residual scanner, reversible
 quarantine store, startup/systemd inspector, and browser extension manager.
EOF

DEB_FILE="${ABS_OUT_DIR}/Nulvix-cli-${CLEAN_VER}-amd64.deb"
dpkg-deb --build --root-owner-group "${DEB_STAGE}" "${DEB_FILE}"
echo "Built DEB: ${DEB_FILE}"

# 2. Build RPM (.rpm) package for Rocky Linux, RHEL, AlmaLinux, Fedora
RPM_TOP="${WORK_DIR}/rpmbuild"
mkdir -p "${RPM_TOP}"/{BUILD,RPMS,SOURCES,SPECS,SRPMS}

cat > "${RPM_TOP}/SPECS/nulvix-cli.spec" <<EOF
%global debug_package %{nil}
%define _build_id_links none

Name:           nulvix-cli
Version:        ${RPM_VER}
Release:        ${RPM_REL}
Summary:        Nulvix Uninstaller CLI for Linux
License:        MIT
URL:            https://nulvix.vercel.app
BuildArch:      x86_64

%description
Clean Linux uninstaller CLI supporting RPM/DNF/Flatpak/Snap/AppImage discovery,
safe XDG residual scanning, reversible quarantine undo, systemd/autostart audit,
and /proc open-file unlocker.

%install
mkdir -p %{buildroot}/usr/bin
install -m 0755 "$(cd "${PUBLISH_DIR}" && pwd)/nulvix-cli" %{buildroot}/usr/bin/nulvix-cli

%files
/usr/bin/nulvix-cli
EOF

rpmbuild -bb --define "_topdir ${RPM_TOP}" --target x86_64 "${RPM_TOP}/SPECS/nulvix-cli.spec"
BUILT_RPM="$(find "${RPM_TOP}/RPMS" -name '*.rpm' | head -n 1)"
RPM_FILE="${ABS_OUT_DIR}/Nulvix-cli-${CLEAN_VER}-1.x86_64.rpm"
cp -f "${BUILT_RPM}" "${RPM_FILE}"
echo "Built RPM: ${RPM_FILE}"

# 3. Build portable tar.gz tarball
TAR_STAGE="${WORK_DIR}/tar-stage/Nulvix-cli-${CLEAN_VER}-linux-x64"
mkdir -p "${TAR_STAGE}"
install -m 0755 "${PUBLISH_DIR}/nulvix-cli" "${TAR_STAGE}/nulvix-cli"
if [[ -f "LICENSE" ]]; then
  cp "LICENSE" "${TAR_STAGE}/LICENSE"
fi

TAR_FILE="${ABS_OUT_DIR}/Nulvix-linux-x64.tar.gz"
tar -C "${WORK_DIR}/tar-stage" -czf "${TAR_FILE}" "Nulvix-cli-${CLEAN_VER}-linux-x64"
echo "Built TAR.GZ: ${TAR_FILE}"

# 4. Generate SHA256SUMS-linux.txt
(
  cd "${ABS_OUT_DIR}"
  sha256sum "$(basename "${DEB_FILE}")" "$(basename "${RPM_FILE}")" "$(basename "${TAR_FILE}")" > SHA256SUMS-linux.txt
  cat SHA256SUMS-linux.txt
)
