# Lecteur de permis et de pieces d'identite, sur le PC de l'agence (voir LISEZMOI.md).
# Le bouton de admin.html envoie les photos ici ; une session Claude Code, connectee avec
# l'abonnement du gerant, les lit. Aucune photo n'est ecrite sur le disque par ce script.
# Une fois ce PC relie au site, il va aussi chercher les photos envoyees depuis un telephone.
# Fichier volontairement sans accents : Windows PowerShell 5.1 lirait mal l'UTF-8 sans BOM.
param([int]$Port = 47821, [string]$Claude = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Web.Extensions

$utf8 = New-Object System.Text.UTF8Encoding $false
# Sans cela, Windows peut ajouter un BOM au debut de l'entree de Claude, qui refuserait alors le message.
try { [Console]::InputEncoding = $utf8 } catch { }
$consigne = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'consigne.txt'), $utf8)
$sites = @(Get-Content (Join-Path $PSScriptRoot 'sites.txt') | ForEach-Object { $_.Trim().TrimEnd('/') } | Where-Object { $_ -and -not $_.StartsWith('#') })
$json = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$json.MaxJsonLength = [int]::MaxValue
$TAILLE_MAX = 9MB
$DELAI = 120000
$PAUSE = 6   # secondes entre deux passages sur le site
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

# Acces au site, chiffre par Windows pour cet utilisateur.
$fichierAcces = Join-Path $PSScriptRoot 'acces.dat'
$acces = $null
function Save-Acces($site, $jeton) {
  $secret = ConvertTo-SecureString "$site|$jeton" -AsPlainText -Force
  [IO.File]::WriteAllText($fichierAcces, (ConvertFrom-SecureString $secret))
  $script:acces = @{ site = $site; jeton = $jeton }
}
if (Test-Path $fichierAcces) {
  try {
    $secret = ConvertTo-SecureString ([IO.File]::ReadAllText($fichierAcces))
    $site, $jeton = (New-Object Net.NetworkCredential '', $secret).Password -split '\|', 2
    if ($sites -contains $site) { $acces = @{ site = $site; jeton = $jeton } }
  } catch { }
}

function Test-Photos($photos) {
  $bonnes = @($photos | Where-Object { $_ -is [string] -and $_ -cmatch '\A/9j/[A-Za-z0-9+/]+={0,2}\z' })
  return ($bonnes.Count -ge 1 -and $bonnes.Count -le 4 -and $bonnes.Count -eq @($photos).Count)
}

# Prend une demande sur le site, la fait lire et depose la reponse. Renvoie la pause a respecter.
function Invoke-Travail {
  $api = "$($acces.site)/api/dossiers?action="
  $entete = @{ 'X-Lecteur' = $acces.jeton }
  try {
    $r = Invoke-WebRequest "$($api)travail" -Headers $entete -UseBasicParsing -TimeoutSec 20 -MaximumRedirection 0
    if ($r.StatusCode -ne 200) { return $PAUSE }
    $t = $json.DeserializeObject($utf8.GetString($r.RawContentStream.ToArray()))
  } catch {
    # Acces refuse (mot de passe change) : inutile d'insister. Sinon, coupure reseau.
    if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -in 401, 403) { return 300 }
    return 30
  }
  $o = @{ erreur = 'echec' }
  try { if (Test-Photos $t['photos']) { $o = Read-Photos @($t['photos']) } } catch { }
  $o.id = $t['id']
  $corps = $utf8.GetBytes($json.Serialize($o))
  foreach ($essai in 1..3) {
    try { Invoke-WebRequest "$($api)resultat" -Method Post -Headers $entete -ContentType 'application/json' -Body $corps -UseBasicParsing -TimeoutSec 20 | Out-Null; break }
    catch { Start-Sleep 2 }
  }
  return 1
}

function Find-Claude {
  if ($Claude) { return $Claude }
  $natif = Join-Path $env:USERPROFILE '.local\bin\claude.exe'
  if (Test-Path $natif) { return $natif }
  $c = Get-Command claude -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($c) { return $c.Source }
  return $null
}

# Renvoie @{texte=...} ou @{erreur='absent'|'connexion'|'limite'|'echec'}
function Read-Photos($photos) {
  $exe = Find-Claude
  if (-not $exe) { return @{ erreur = 'absent' } }
  $vide = Join-Path $env:TEMP 'autorepar-lecteur'
  New-Item -ItemType Directory -Force $vide | Out-Null

  $i = New-Object System.Diagnostics.ProcessStartInfo
  $i.FileName = $exe
  # --tools "" : les photos viennent de clients, la session ne peut donc rien faire d'autre que repondre.
  $i.Arguments = '-p --input-format stream-json --output-format stream-json --verbose --model sonnet --tools "" --disallowedTools "mcp__*" --strict-mcp-config --safe-mode --no-session-persistence'
  $i.WorkingDirectory = $vide
  $i.UseShellExecute = $false
  $i.CreateNoWindow = $true
  $i.RedirectStandardInput = $true
  $i.RedirectStandardOutput = $true
  $i.RedirectStandardError = $true
  $i.StandardOutputEncoding = $utf8
  $i.StandardErrorEncoding = $utf8
  # Toujours l'abonnement, jamais une cle facturee au token.
  foreach ($v in 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_PROFILE', 'ANTHROPIC_BASE_URL', 'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY') { $i.EnvironmentVariables.Remove($v) }

  $contenu = @($photos | ForEach-Object { '{"type":"image","source":{"type":"base64","media_type":"image/jpeg","data":"' + $_ + '"}}' })
  $contenu += '{"type":"text","text":' + $json.Serialize($consigne) + '}'
  $message = '{"type":"user","message":{"role":"user","content":[' + ($contenu -join ',') + ']},"parent_tool_use_id":null}' + "`n"

  $p = [System.Diagnostics.Process]::Start($i)
  try {
    $sortie = $p.StandardOutput.ReadToEndAsync()
    $err = $p.StandardError.ReadToEndAsync()
    try {
      $o = $utf8.GetBytes($message)
      $p.StandardInput.BaseStream.Write($o, 0, $o.Length)
      $p.StandardInput.BaseStream.Flush()
      $p.StandardInput.Close()
    } catch { }
    if (-not $p.WaitForExit($DELAI)) { $p.Kill(); return @{ erreur = 'echec' } }
    $fin = $sortie.Result -split "`n" | Where-Object { $_ -match '"type"\s*:\s*"result"' } | Select-Object -Last 1
    $r = $null
    if ($fin) { $r = $json.DeserializeObject($fin) }
    if ($r -and -not $r['is_error'] -and $r['subtype'] -eq 'success' -and $r['result']) { return @{ texte = [string]$r['result'] } }
    $detail = "$(if ($r) { $r['result'] } else { $sortie.Result }) $($err.Result)"
    if ($detail -match 'log ?in|logged|authenticat|expired') { return @{ erreur = 'connexion' } }
    if ($detail -match 'limit') { return @{ erreur = 'limite' } }
    return @{ erreur = 'echec' }
  } finally { $p.Dispose() }
}

function Send-Json($rep, $code, $objet) {
  $o = $utf8.GetBytes($json.Serialize($objet))
  $rep.StatusCode = $code
  $rep.ContentType = 'application/json; charset=utf-8'
  $rep.ContentLength64 = $o.Length
  $rep.OutputStream.Write($o, 0, $o.Length)
}

$serveur = New-Object System.Net.HttpListener
$serveur.Prefixes.Add("http://localhost:$Port/")   # joignable depuis ce PC seulement
$serveur.Start()
$attente = $serveur.GetContextAsync()
$suivant = Get-Date
while ($serveur.IsListening) {
  if (-not $attente.Wait(1000)) {
    if ($acces -and (Get-Date) -ge $suivant) { $suivant = (Get-Date).AddSeconds((Invoke-Travail | Select-Object -Last 1)) }
    continue
  }
  $c = $attente.Result
  $attente = $serveur.GetContextAsync()
  $req = $c.Request; $rep = $c.Response
  try {
    $rep.Headers.Add('Cache-Control', 'no-store')
    $rep.Headers.Add('Vary', 'Origin')
    $origine = $req.Headers['Origin']
    if (-not $origine -or $sites -notcontains $origine) { Send-Json $rep 403 @{ erreur = 'site' }; continue }
    $rep.Headers.Add('Access-Control-Allow-Origin', $origine)
    if ($req.HttpMethod -eq 'OPTIONS') {
      $rep.Headers.Add('Access-Control-Allow-Methods', 'POST')
      $rep.Headers.Add('Access-Control-Allow-Headers', 'Content-Type')
      $rep.Headers.Add('Access-Control-Allow-Private-Network', 'true')
      $rep.StatusCode = 204
      continue
    }
    if ($req.HttpMethod -ne 'POST' -or $req.Url.AbsolutePath -notin '/lire', '/associer' -or "$($req.ContentType)" -notlike 'application/json*') { Send-Json $rep 404 @{ erreur = 'demande' }; continue }
    if ($req.ContentLength64 -le 0 -or $req.ContentLength64 -gt $TAILLE_MAX) { Send-Json $rep 413 @{ erreur = 'taille' }; continue }
    $b = $null
    try { $b = $json.DeserializeObject((New-Object IO.StreamReader($req.InputStream, $utf8)).ReadToEnd()) } catch { }
    if ($req.Url.AbsolutePath -eq '/associer') {
      $j = if ($b) { $b['jeton'] }
      if ($j -isnot [string] -or $j -cnotmatch '\A[A-Za-z0-9_-]{43}\z') { Send-Json $rep 400 @{ erreur = 'jeton' }; continue }
      Save-Acces $origine $j
      $suivant = Get-Date
      Send-Json $rep 200 @{ ok = $true }
      continue
    }
    $photos = if ($b) { @($b['photos']) }
    if (-not (Test-Photos $photos)) { Send-Json $rep 400 @{ erreur = 'photos' }; continue }
    $r = Read-Photos @($photos)
    Send-Json $rep $(if ($r.erreur) { 502 } else { 200 }) $r
  } catch {
    try { Send-Json $rep 500 @{ erreur = 'echec' } } catch { }
  } finally { try { $rep.Close() } catch { } }
}
