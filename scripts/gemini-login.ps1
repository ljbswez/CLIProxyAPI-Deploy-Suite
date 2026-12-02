param(
    [string]$CredentialsPath = ""
)

$ErrorActionPreference = 'Stop'

if (-not $CredentialsPath) {
    $root = Split-Path -Parent $PSScriptRoot
    $candidates = @(
        (Join-Path $root 'data/access-credentials.json'),
        (Join-Path $root '.deployment/access-credentials.json')
    )
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate) {
            $CredentialsPath = $candidate
            break
        }
    }
}

if (-not $CredentialsPath -or -not (Test-Path -LiteralPath $CredentialsPath)) {
    throw "Credentials file not found. Pass -CredentialsPath or run ./scripts/init.sh first."
}

$credentials = Get-Content -LiteralPath $CredentialsPath -Raw | ConvertFrom-Json
$apiBase = ([string]$credentials.base_url).TrimEnd('/')
$managementBase = ([uri]$apiBase).GetLeftPart([System.UriPartial]::Authority) + '/v8/management'
$managementHeaders = @{ Authorization = "Bearer $($credentials.management_key)" }
$apiHeaders = @{ Authorization = "Bearer $($credentials.api_key)" }

$login = Invoke-RestMethod "$managementBase/oauth/auth-url?provider=gemini-cli" -Headers $managementHeaders
if ($login.status -ne 'ok' -or !$login.url -or !$login.state) {
    throw 'The server did not start a Gemini CLI OAuth session.'
}

Start-Process $login.url
Write-Host 'Sign in with Google and approve access. If the browser cannot reach localhost, keep that tab open.'
Write-Host 'Paste the complete callback address here, or press Enter if the browser already submitted it.'
$redirect = Read-Host 'Callback address'
if ($redirect) {
    Add-Type -AssemblyName System.Web
    $callback = [uri]$redirect
    $expected = [uri][System.Web.HttpUtility]::ParseQueryString(([uri]$login.url).Query)['redirect_uri']
    $query = [System.Web.HttpUtility]::ParseQueryString($callback.Query)
    if ($callback.GetLeftPart([System.UriPartial]::Path) -ne $expected.GetLeftPart([System.UriPartial]::Path) -or
        $query['state'] -cne $login.state) {
        throw 'The callback address does not match this login session.'
    }
    if ($query['error']) {
        throw 'Google declined or canceled the authorization.'
    }
    $current = Invoke-RestMethod "$managementBase/oauth/status?state=$($login.state)" -Headers $managementHeaders
    if ($current.status -eq 'wait') {
        $body = @{ provider = 'gemini-cli'; redirect_url = $redirect } | ConvertTo-Json -Compress
        Invoke-RestMethod "$managementBase/oauth/callback" -Method Post -Headers $managementHeaders -ContentType 'application/json' -Body $body | Out-Null
    }
}

for ($attempt = 0; $attempt -lt 60; $attempt++) {
    $result = Invoke-RestMethod "$managementBase/oauth/status?state=$($login.state)" -Headers $managementHeaders
    if ($result.status -eq 'ok') {
        $models = Invoke-RestMethod "$apiBase/models" -Headers $apiHeaders
        Write-Host 'Gemini CLI authorization completed. Models reported by the API:'
        $models.data | Select-Object -ExpandProperty id
        return
    }
    if ($result.status -ne 'wait') {
        throw "Gemini CLI authorization failed: $($result.error)"
    }
    Start-Sleep -Seconds 2
}
throw 'OAuth is still pending. Complete the browser callback and try again if the session expires.'
