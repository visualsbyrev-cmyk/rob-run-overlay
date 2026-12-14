# Rob Run Overlay: text reader for the item scanner.
# Uses the text recognition built into Windows (Windows.Media.Ocr). It only reads picture files the
# overlay saved in its own folder; it never looks at the game process or the game's files.
# Protocol: one request per line on stdin, the full path of a PNG. One JSON answer per line on stdout:
#   {"ok":true,"w":<px>,"h":<px>,"lines":[{"t":"text","x":0,"y":0,"w":0,"h":0}]}  or  {"ok":false,"error":"..."}
# The request "fg" answers {"fg":"<program name>"}: the name of the program whose window is in front (like
# Task Manager shows it), so hover scans only run while the game is the window in front. No process is opened.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
  $null = [Windows.Storage.FileAccessMode, Windows.Storage, ContentType = WindowsRuntime]
  $null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
  $null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics, ContentType = WindowsRuntime]
  $null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
  $null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
  $asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
  } | Select-Object -First 1
  function Wait-Op($op, [Type]$type) {
    $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
    $null = $t.Wait(8000)
    return $t.Result
  }
  # item names are English in every game language we match against, so prefer an English engine
  $engine = $null
  foreach ($tag in @('en-US', 'en-GB', 'en')) {
    try {
      $lang = New-Object Windows.Globalization.Language $tag
      if ([Windows.Media.Ocr.OcrEngine]::IsLanguageSupported($lang)) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang); if ($engine) { break } }
    } catch { }
  }
  if (-not $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
  if (-not $engine) { throw 'No Windows text recognition language is installed. Add English in Settings > Time & language > Language.' }
  Add-Type -Namespace RR -Name Fg -MemberDefinition @'
[DllImport("user32.dll")] public static extern System.IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr h, out uint pid);
'@
  [Console]::Out.WriteLine('{"ready":true,"lang":"' + $engine.RecognizerLanguage.LanguageTag + '"}')
} catch {
  [Console]::Out.WriteLine((@{ ready = $false; error = "$($_.Exception.Message)" } | ConvertTo-Json -Compress))
  exit 1
}

while ($true) {
  $req = [Console]::In.ReadLine()
  if ($null -eq $req) { break }
  $req = $req.Trim()
  if (-not $req) { continue }
  if ($req -eq 'quit') { break }
  if ($req -eq 'fg') {
    $name = ''
    try {
      $fpid = [uint32]0
      $null = [RR.Fg]::GetWindowThreadProcessId([RR.Fg]::GetForegroundWindow(), [ref]$fpid)
      if ($fpid) { $name = (Get-Process -Id $fpid -ErrorAction Stop).ProcessName }
    } catch { $name = '' }
    [Console]::Out.WriteLine((@{ fg = "$name" } | ConvertTo-Json -Compress))
    continue
  }
  try {
    $file = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($req)) ([Windows.Storage.StorageFile])
    $stream = Wait-Op ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
    try {
      $decoder = Wait-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
      $bmp = Wait-Op ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
      $res = Wait-Op ($engine.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
      $lines = New-Object System.Collections.Generic.List[object]
      foreach ($ln in $res.Lines) {
        $x1 = [double]::MaxValue; $y1 = [double]::MaxValue; $x2 = 0.0; $y2 = 0.0
        foreach ($w in $ln.Words) {
          $r = $w.BoundingRect
          if ($r.X -lt $x1) { $x1 = $r.X }; if ($r.Y -lt $y1) { $y1 = $r.Y }
          if ($r.X + $r.Width -gt $x2) { $x2 = $r.X + $r.Width }; if ($r.Y + $r.Height -gt $y2) { $y2 = $r.Y + $r.Height }
        }
        if ($x2 -le 0) { continue }
        $lines.Add([ordered]@{ t = $ln.Text; x = [int]$x1; y = [int]$y1; w = [int]($x2 - $x1); h = [int]($y2 - $y1) })
      }
      $out = [ordered]@{ ok = $true; w = $bmp.PixelWidth; h = $bmp.PixelHeight; lines = $lines.ToArray() }
      $bmp.Dispose()
    } finally { $stream.Dispose() }
    [Console]::Out.WriteLine(($out | ConvertTo-Json -Compress -Depth 4))
  } catch {
    [Console]::Out.WriteLine((@{ ok = $false; error = "$($_.Exception.Message)" } | ConvertTo-Json -Compress))
  }
}
