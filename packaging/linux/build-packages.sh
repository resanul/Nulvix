#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-2.0.0-alpha.1}"
CLI_PUBLISH_DIR="${2:-publish/linux-cli-x64}"
GUI_PUBLISH_DIR="${3:-publish/linux-gui-x64}"
UI_DIST_DIR="${4:-src/Nulvix.UI/dist}"
OUT_DIR="${5:-publish/linux-packages}"

if [[ ! -f "${CLI_PUBLISH_DIR}/nulvix-cli" ]]; then
  echo "Error: ${CLI_PUBLISH_DIR}/nulvix-cli not found." >&2
  exit 1
fi
if [[ ! -f "${GUI_PUBLISH_DIR}/nulvix" ]]; then
  echo "Error: ${GUI_PUBLISH_DIR}/nulvix not found." >&2
  exit 1
fi
if [[ ! -f "${UI_DIST_DIR}/index.html" ]]; then
  echo "Error: ${UI_DIST_DIR}/index.html not found." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

CLEAN_VER="${VERSION#v}"
RPM_VER="${CLEAN_VER%%-*}"
RPM_REL="1"
if [[ "${CLEAN_VER}" == *-* ]]; then
  PRERELEASE="${CLEAN_VER#*-}"
  PRERELEASE_SAFE="${PRERELEASE//-/.}"
  RPM_REL="0.1.${PRERELEASE_SAFE}"
fi

ABS_OUT_DIR="$(mkdir -p "${OUT_DIR}" && cd "${OUT_DIR}" && pwd)"
ABS_CLI_DIR="$(cd "${CLI_PUBLISH_DIR}" && pwd)"
ABS_GUI_DIR="$(cd "${GUI_PUBLISH_DIR}" && pwd)"
ABS_UI_DIR="$(cd "${UI_DIST_DIR}" && pwd)"

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "${WORK_DIR}"' EXIT

populate_tree() {
  local root="$1"
  mkdir -p \
    "${root}/usr/bin" \
    "${root}/opt/nulvix/wwwroot" \
    "${root}/usr/share/applications" \
    "${root}/usr/share/polkit-1/actions" \
    "${root}/usr/share/icons/hicolor/256x256/apps"

  # CLI single-file binary
  install -m 0755 "${ABS_CLI_DIR}/nulvix-cli" "${root}/usr/bin/nulvix-cli"

  # Photino.NET GUI app + native libraries + React wwwroot bundle
  cp -a "${ABS_GUI_DIR}/." "${root}/opt/nulvix/"
  chmod 0755 "${root}/opt/nulvix/nulvix"
  cp -a "${ABS_UI_DIR}/." "${root}/opt/nulvix/wwwroot/"

  # Launcher wrapper at /usr/bin/nulvix
  cat > "${root}/usr/bin/nulvix" <<'WRAPPER'
#!/usr/bin/env bash
exec /opt/nulvix/nulvix "$@"
WRAPPER
  chmod 0755 "${root}/usr/bin/nulvix"

  # Desktop shortcut, Polkit policy, and app icon
  install -m 0644 "${SCRIPT_DIR}/nulvix.desktop" "${root}/usr/share/applications/nulvix.desktop"
  install -m 0644 "${SCRIPT_DIR}/com.nulvix.uninstaller.policy" "${root}/usr/share/polkit-1/actions/com.nulvix.uninstaller.policy"
  if [[ -f "${REPO_ROOT}/docs/images/logo.png" ]]; then
    install -m 0644 "${REPO_ROOT}/docs/images/logo.png" "${root}/usr/share/icons/hicolor/256x256/apps/nulvix.png"
  fi
}

echo "=== Building unified Linux GUI + CLI packages for ${CLEAN_VER} ==="

# 1. Debian (.deb) package (Ubuntu, Linux Mint, Debian)
DEB_STAGE="${WORK_DIR}/deb-stage"
mkdir -p "${DEB_STAGE}/DEBIAN"
populate_tree "${DEB_STAGE}"

cat > "${DEB_STAGE}/DEBIAN/control" <<EOF
Package: nulvix
Version: ${CLEAN_VER}
Section: utils
Priority: optional
Architecture: amd64
Recommends: libwebkit2gtk-4.1-0 | libwebkit2gtk-4.0-37, pkexec | policykit-1
Replaces: nulvix-cli
Conflicts: nulvix-cli
Maintainer: Mir Resanul Karim <https://github.com/resanul/Nulvix>
Homepage: https://nulvix.vercel.app
Description: Nulvix Uninstaller (GUI + CLI) for Debian, Ubuntu, Mint, Rocky and RHEL
 Clean Linux package uninstaller with native desktop GUI (Photino/WebKitGTK),
 nulvix-cli automation, XDG residual scanner, reversible quarantine store,
 startup/systemd inspector, and browser extension manager.
EOF

DEB_FILE="${ABS_OUT_DIR}/Nulvix-${CLEAN_VER}-amd64.deb"
dpkg-deb --build --root-owner-group "${DEB_STAGE}" "${DEB_FILE}"
echo "Built DEB: ${DEB_FILE}"

# 2. RPM (.rpm) package (Rocky Linux, RHEL, AlmaLinux, Fedora)
RPM_TOP="${WORK_DIR}/rpmbuild"
RPM_PAY="${WORK_DIR}/rpm-payload"
mkdir -p "${RPM_TOP}"/{BUILD,RPMS,SOURCES,SPECS,SRPMS} "${RPM_PAY}"
populate_tree "${RPM_PAY}"

cat > "${RPM_TOP}/SPECS/nulvix.spec" <<EOF
%global debug_package %{nil}
%define _build_id_links none

Name:           nulvix
Version:        ${RPM_VER}
Release:        ${RPM_REL}
Summary:        Nulvix Uninstaller (GUI + CLI) for Linux
License:        MIT
URL:            https://nulvix.vercel.app
BuildArch:      x86_64
Recommends:     webkit2gtk4.1, polkit

%description
Clean Linux uninstaller (GUI + CLI) supporting RPM/DNF/Flatpak/Snap/AppImage
discovery, safe XDG residual scanning, reversible quarantine undo,
systemd/autostart audit, and /proc open-file unlocker.

%install
cp -a "${RPM_PAY}/." %{buildroot}/

%files
/usr/bin/nulvix
/usr/bin/nulvix-cli
/opt/nulvix
/usr/share/applications/nulvix.desktop
/usr/share/polkit-1/actions/com.nulvix.uninstaller.policy
/usr/share/icons/hicolor/256x256/apps/nulvix.png
EOF

rpmbuild -bb --define "_topdir ${RPM_TOP}" --target x86_64 "${RPM_TOP}/SPECS/nulvix.spec"
BUILT_RPM="$(find "${RPM_TOP}/RPMS" -name '*.rpm' | head -n 1)"
RPM_FILE="${ABS_OUT_DIR}/Nulvix-${CLEAN_VER}-1.x86_64.rpm"
cp -f "${BUILT_RPM}" "${RPM_FILE}"
echo "Built RPM: ${RPM_FILE}"

# 3. Portable tar.gz archive (GUI + CLI)
TAR_STAGE="${WORK_DIR}/tar-stage/Nulvix-${CLEAN_VER}-linux-x64"
mkdir -p "${TAR_STAGE}/wwwroot"
install -m 0755 "${ABS_CLI_DIR}/nulvix-cli" "${TAR_STAGE}/nulvix-cli"
cp -a "${ABS_GUI_DIR}/." "${TAR_STAGE}/"
chmod 0755 "${TAR_STAGE}/nulvix"
cp -a "${ABS_UI_DIR}/." "${TAR_STAGE}/wwwroot/"
if [[ -f "${REPO_ROOT}/LICENSE" ]]; then
  cp "${REPO_ROOT}/LICENSE" "${TAR_STAGE}/LICENSE"
fi

TAR_FILE="${ABS_OUT_DIR}/Nulvix-linux-x64.tar.gz"
tar -C "${WORK_DIR}/tar-stage" -czf "${TAR_FILE}" "Nulvix-${CLEAN_VER}-linux-x64"
echo "Built TAR.GZ: ${TAR_FILE}"

# 4. Checksums
(
  cd "${ABS_OUT_DIR}"
  sha256sum "$(basename "${DEB_FILE}")" "$(basename "${RPM_FILE}")" "$(basename "${TAR_FILE}")" > SHA256SUMS-linux.txt
  cat SHA256SUMS-linux.txt
)
