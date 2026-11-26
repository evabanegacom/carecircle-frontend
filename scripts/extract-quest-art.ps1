Add-Type -AssemblyName System.Drawing

$assetDir = Join-Path $PSScriptRoot '..\public\game-assets'
$sourcePath = Join-Path $assetDir 'Clean Hands Challenge in PeerCare Health Quest.png'
$source = [System.Drawing.Bitmap]::new($sourcePath)

function Export-Cutout([string]$name, [int]$left, [int]$top, [int]$width, [int]$height, [object[]]$polygons) {
  $rect = [System.Drawing.Rectangle]::new($left, $top, $width, $height)
  $crop = $source.Clone($rect, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $mask = [System.Drawing.Bitmap]::new($width, $height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($mask)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.Clear([System.Drawing.Color]::Transparent)
  foreach ($polygon in $polygons) {
    $points = [System.Drawing.Point[]]@($polygon | ForEach-Object { [System.Drawing.Point]::new([int]$_[0], [int]$_[1]) })
    $graphics.FillClosedCurve([System.Drawing.Brushes]::White, $points, [System.Drawing.Drawing2D.FillMode]::Winding, 0.35)
  }
  $output = [System.Drawing.Bitmap]::new($width, $height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  for ($y = 0; $y -lt $height; $y++) {
    for ($x = 0; $x -lt $width; $x++) {
      $alpha = $mask.GetPixel($x, $y).A
      if ($alpha -gt 0) {
        $pixel = $crop.GetPixel($x, $y)
        $output.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($alpha, $pixel.R, $pixel.G, $pixel.B))
      }
    }
  }
  $output.Save((Join-Path $assetDir $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose(); $crop.Dispose(); $mask.Dispose(); $output.Dispose()
}

# These masks are traced around the separate illustrated objects in the supplied
# reference. The screenshot remains only an art source; the game renders and
# moves these individual transparent assets independently.
Export-Cutout 'girl-run.png' 575 320 170 280 @(
  @(@(28,45),@(25,29),@(37,13),@(55,8),@(72,12),@(91,25),@(95,43),@(82,62),@(58,68),@(38,62)),
  @(@(59,48),@(88,45),@(119,53),@(142,71),@(147,95),@(134,119),@(117,134),@(87,137),@(66,119),@(57,92)),
  @(@(74,126),@(108,125),@(132,141),@(139,167),@(124,192),@(96,198),@(70,184),@(60,158)),
  @(@(66,140),@(45,146),@(28,165),@(26,182),@(39,190),@(55,180),@(75,160)),
  @(@(122,140),@(143,133),@(159,142),@(166,157),@(161,172),@(148,174),@(133,160)),
  @(@(78,181),@(102,185),@(112,204),@(97,226),@(78,247),@(60,250),@(47,237),@(57,214)),
  @(@(99,187),@(120,186),@(137,201),@(144,224),@(155,239),@(160,254),@(148,266),@(132,265),@(117,250),@(105,229),@(94,213)),
  @(@(47,232),@(63,235),@(62,248),@(53,259),@(36,259),@(17,251),@(17,241),@(28,233)),
  @(@(136,248),@(154,250),@(162,264),@(157,273),@(142,275),@(126,267),@(122,258))
)

Export-Cutout 'soap-bar.png' 455 650 117 96 @(
  @(@(24,25),@(60,5),@(104,22),@(112,45),@(104,65),@(65,88),@(22,71),@(9,53)),
  @(@(24,25),@(60,5),@(104,22),@(112,45),@(104,65),@(65,88),@(22,71),@(9,53))
)
Export-Cutout 'soap-bar-pink.png' 1004 337 112 101 @(
  @(@(27,32),@(66,7),@(104,28),@(104,57),@(69,81),@(26,65),@(13,47)),
  @(@(27,32),@(66,7),@(104,28),@(104,57),@(69,81),@(26,65),@(13,47))
)
Export-Cutout 'handwash-bottle.png' 964 474 105 117 @(
  @(@(36,10),@(55,6),@(65,23),@(78,24),@(81,35),@(91,40),@(91,95),@(82,108),@(24,109),@(11,96),@(12,44),@(23,36),@(25,23)),
  @(@(36,10),@(55,6),@(65,23),@(78,24),@(81,35),@(91,40),@(91,95),@(82,108),@(24,109),@(11,96),@(12,44),@(23,36),@(25,23))
)
Export-Cutout 'folded-towel.png' 827 635 126 105 @(
  @(@(29,35),@(65,4),@(112,26),@(116,62),@(89,93),@(37,88),@(7,58)),
  @(@(29,35),@(65,4),@(112,26),@(116,62),@(89,93),@(37,88),@(7,58))
)
Export-Cutout 'hygiene-bottle.png' 69 447 54 79 @(
  @(@(14,21),@(31,15),@(41,25),@(42,61),@(35,71),@(12,70),(7,60),(9,31)),
  @(@(14,21),@(31,15),@(41,25),@(42,61),@(35,71),(12,70),(7,60),(9,31))
)

$floorTile = $source.Clone([System.Drawing.Rectangle]::new(1120, 650, 120, 92), [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$floorTile.Save((Join-Path $assetDir 'floor-tile.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$floorTile.Dispose()
$source.Dispose()
& (Join-Path $PSScriptRoot 'clean-quest-cutouts.ps1')
