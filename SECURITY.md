# Security Policy

## Official Distribution Channels

Only download **Nulvix Uninstaller** from these official sources:

- **Microsoft Store:** https://apps.microsoft.com/detail/9N4D899Q816C *(Microsoft-signed MSIX)*
- **GitHub Releases:** https://github.com/resanul/Nulvix/releases/latest
- **Official Website:** https://nulvix.tech

Every official release publishes SHA-256 cryptographic checksums alongside direct **VirusTotal** links in both the release notes and on `https://nulvix.tech/#virustotal-verify`.

---

## Verifying Your Download (PowerShell)

Before running any downloaded installer or portable archive, verify its SHA-256 digest in Windows PowerShell:

```powershell
Get-FileHash .\Nulvix-Setup-v1.3.5.exe -Algorithm SHA256
```

Compare the output against the checksum table in [README.md](README.md) or paste the hash directly into [nulvix.tech/#virustotal-verify](https://nulvix.tech/#virustotal-verify). Inside the application, you can also open **Settings → Cryptographic Signature Fingerprint** to verify the live SHA-256 of the running `Nulvix.exe` binary.

---

## Reporting a Vulnerability

If you discover a security issue in any official Nulvix release or web property:

1. **Do NOT disclose the vulnerability in public GitHub Issues.**
2. Report privately via [GitHub Private Vulnerability Reporting](https://github.com/resanul/Nulvix/security/advisories/new) or contact the creator directly via [LinkedIn](https://www.linkedin.com/in/resanul/).
3. Include affected version (`Nulvix.exe`), reproduction steps, and potential impact so it can be reproduced and patched quickly.
