# Crea la chiave nuova dell'app sul PC (Windows PowerShell) nella cartella "Chiave Digital Gate" dell'utente.
# Si incolla in PowerShell così com'è. La chiave non passa da nessun sito: si copia a mano nei segreti di GitHub.
& {
  $d = Join-Path $env:USERPROFILE 'Chiave Digital Gate'
  if (Test-Path $d) { Write-Host "La cartella esiste gia', non cambio niente: $d"; explorer.exe $d; return }
  $ErrorActionPreference = 'Stop'
  $b = New-Object byte[] 24
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  $p = -join ($b | ForEach-Object { $_.ToString('x2') })
  $c = New-SelfSignedCertificate -Type Custom -Subject 'CN=Digital Gate' -KeyAlgorithm RSA -KeyLength 4096 -HashAlgorithm SHA256 -KeyUsage DigitalSignature -KeyExportPolicy Exportable -NotAfter (Get-Date).AddYears(40) -CertStoreLocation Cert:\CurrentUser\My
  New-Item -ItemType Directory $d | Out-Null
  $f = Join-Path $d 'digital-gate.pfx'
  Export-PfxCertificate -Cert $c -FilePath $f -Password (ConvertTo-SecureString $p -AsPlainText -Force) | Out-Null
  Remove-Item ('Cert:\CurrentUser\My\' + $c.Thumbprint) -DeleteKey
  [IO.File]::WriteAllText((Join-Path $d 'ANDROID_KEY.txt'), [Convert]::ToBase64String([IO.File]::ReadAllBytes($f)))
  [IO.File]::WriteAllText((Join-Path $d 'ANDROID_KEY_PASSWORD.txt'), $p)
  Write-Host "Fatto: $d"
  explorer.exe $d
}
