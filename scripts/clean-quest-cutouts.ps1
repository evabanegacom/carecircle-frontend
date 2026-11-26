Add-Type -AssemblyName System.Drawing
$assetDir = Join-Path $PSScriptRoot '..\public\game-assets'
foreach ($name in @('girl-run.png','soap-bar.png','soap-bar-pink.png','handwash-bottle.png','folded-towel.png','hygiene-bottle.png')) {
  $path = Join-Path $assetDir $name
  if (-not (Test-Path -LiteralPath $path)) { continue }
  $bitmap = [System.Drawing.Bitmap]::new($path)
  for ($y = 0; $y -lt $bitmap.Height; $y++) {
    for ($x = 0; $x -lt $bitmap.Width; $x++) {
      $pixel = $bitmap.GetPixel($x, $y)
      # Remove the warm floor and golden glow around the traced silhouette while
      # preserving the character's deeper skin tones and the bright soap artwork.
      if ($pixel.A -gt 0 -and $pixel.R -gt 170 -and $pixel.G -gt 125 -and $pixel.R -gt ($pixel.G + 12) -and $pixel.G -gt ($pixel.B + 12)) {
        $bitmap.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, $pixel.R, $pixel.G, $pixel.B))
      }
    }
  }
  $tempPath = "$path.clean.png"
  $bitmap.Save($tempPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bitmap.Dispose()
  Move-Item -LiteralPath $tempPath -Destination $path -Force
}
