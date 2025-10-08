$ErrorActionPreference = 'Stop'

$base = 'http://localhost:3002'
$ticks = [DateTime]::UtcNow.Ticks
$email = "tester$ticks@example.com"
$pwd = 'Passw0rd!'

Write-Host "[1/6] Signup..."
$signupBody = @{ email=$email; password=$pwd; fullName='Test User'; phone='1234567890' } | ConvertTo-Json
$token = $null
try {
  $signup = Invoke-RestMethod -Uri "$base/api/auth/signup" -Method Post -Body $signupBody -ContentType 'application/json'
  $token = $signup.token
} catch {
  Write-Host "Signup failed: $($_.Exception.Message)"
}

if (-not $token) {
  Write-Host "[2/6] Signin..."
  $signinBody = @{ email=$email; password=$pwd } | ConvertTo-Json
  $signin = Invoke-RestMethod -Uri "$base/api/auth/signin" -Method Post -Body $signinBody -ContentType 'application/json'
  $token = $signin.token
}

if (-not $token) { throw 'No token received' }
Write-Host "Token acquired"
$headers = @{ Authorization = "Bearer $token" }

Write-Host "[3/6] Set job role..."
$prof = Invoke-RestMethod -Uri "$base/api/profiles/me" -Method Patch -Headers $headers -Body (@{ position_applied='software_developer' } | ConvertTo-Json) -ContentType 'application/json'
Write-Host ("Profile updated: " + ($prof | ConvertTo-Json -Compress))

Write-Host "[4/6] Fetch questions..."
$qs = Invoke-RestMethod -Uri "$base/api/questions?job_role=software_developer" -Headers $headers -Method Get
$qc = ($qs | Measure-Object | ForEach-Object Count)
Write-Host ("Questions count: $qc")
if ($qc -gt 0) { Write-Host ("First question: " + $qs[0].question_text) }

Write-Host "[5/6] Upload dummy video..."
$tmp = Join-Path $env:TEMP ("dummy_$ticks.webm")
[IO.File]::WriteAllBytes($tmp, (0..255))
# Use curl.exe to post multipart form
$uploadCmd = "curl.exe -s -H `"Authorization: Bearer $token`" -F `"video=@$tmp;type=video/webm`" `"$base/api/upload`""
Write-Host "Running: $uploadCmd"
$uploadOut = Invoke-Expression $uploadCmd
Write-Host "Upload response: $uploadOut"

Write-Host "[6/6] Done."
