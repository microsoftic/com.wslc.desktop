# Security policy

WSL Desktop installers are published in this repository's [Releases](../../releases) with `SHA256SUMS.txt` and an Authenticode signature (publisher **Microsoftic**).

## Reporting a vulnerability
Use [private vulnerability reporting](../../security/advisories/new). Please do not open public issues for security problems. We aim to acknowledge reports within 3 business days.

## Scope
This repository holds the website, documentation and release binaries. Application source code is maintained privately. Report issues in the app here as well.

## Verifying a download
```powershell
Get-FileHash .\installer.exe -Algorithm SHA256   # compare with SHA256SUMS.txt
Get-AuthenticodeSignature .\installer.exe        # Status must be Valid
```
