$ErrorActionPreference='Stop'
$root=$PSScriptRoot
$voice=New-Object -ComObject SAPI.SpVoice
$token=New-Object -ComObject SAPI.SpObjectToken
$token.SetId('HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech_OneCore\Voices\Tokens\MSTTS_V110_koKR_HeamiM')
$voice.Voice=$token
$voice.Rate=1
$lines=Get-Content (Join-Path $root 'narration.json') -Raw | ConvertFrom-Json
for($i=0;$i -lt $lines.Count;$i++){
  $stream=New-Object -ComObject SAPI.SpFileStream
  $stream.Open((Join-Path $root "assets/voice-$i.wav"),3)
  $voice.AudioOutputStream=$stream
  $voice.Speak($lines[$i].text) | Out-Null
  $stream.Close()
}
