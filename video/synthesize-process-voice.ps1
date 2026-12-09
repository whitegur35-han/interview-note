param([Parameter(Mandatory=$true)][string]$CuePath)
$ErrorActionPreference='Stop'
$destination=Split-Path -LiteralPath $CuePath
$voice=New-Object -ComObject SAPI.SpVoice
$token=New-Object -ComObject SAPI.SpObjectToken
$token.SetId('HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech_OneCore\Voices\Tokens\MSTTS_V110_koKR_HeamiM')
$voice.Voice=$token
$voice.Rate=2
$cues=Get-Content -LiteralPath $CuePath -Raw -Encoding UTF8 | ConvertFrom-Json
for($i=0;$i -lt $cues.Count;$i++){
  $stream=New-Object -ComObject SAPI.SpFileStream
  $stream.Open((Join-Path $destination "local-voice-$i.wav"),3)
  try {
    $voice.AudioOutputStream=$stream
    $voice.Speak($cues[$i].text) | Out-Null
  } finally {
    $stream.Close()
  }
}
