# Lecteur de permis et de pieces d'identite, sur le PC de l'agence (voir LISEZMOI.md).
# Le bouton de admin.html envoie les photos ici ; une session Claude Code, connectee avec
# l'abonnement du gerant, les lit. Rien n'est ecrit sur le disque par ce script.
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
while ($serveur.IsListening) {
  $c = $serveur.GetContext()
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
    if ($req.HttpMethod -ne 'POST' -or $req.Url.AbsolutePath -ne '/lire' -or "$($req.ContentType)" -notlike 'application/json*') { Send-Json $rep 404 @{ erreur = 'demande' }; continue }
    if ($req.ContentLength64 -le 0 -or $req.ContentLength64 -gt $TAILLE_MAX) { Send-Json $rep 413 @{ erreur = 'taille' }; continue }
    $photos = $null
    try { $photos = @($json.DeserializeObject((New-Object IO.StreamReader($req.InputStream, $utf8)).ReadToEnd())['photos']) } catch { }
    $bonnes = @($photos | Where-Object { $_ -is [string] -and $_ -cmatch '\A/9j/[A-Za-z0-9+/]+={0,2}\z' })
    if ($bonnes.Count -lt 1 -or $bonnes.Count -gt 4 -or $bonnes.Count -ne $photos.Count) { Send-Json $rep 400 @{ erreur = 'photos' }; continue }
    $r = Read-Photos $bonnes
    Send-Json $rep $(if ($r.erreur) { 502 } else { 200 }) $r
  } catch {
    try { Send-Json $rep 500 @{ erreur = 'echec' } } catch { }
  } finally { try { $rep.Close() } catch { } }
}
