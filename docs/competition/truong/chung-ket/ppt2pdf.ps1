param([string]$In, [string]$Out)
$had = @(Get-Process POWERPNT -ErrorAction SilentlyContinue).Count
$a = New-Object -ComObject PowerPoint.Application
try { $p = $a.Presentations.Open($In, -1, 0, 0); $p.SaveAs($Out, 32); "PDF: $($p.Slides.Count) slide"; $p.Close() } finally { if ($had -eq 0) { $a.Quit() } }
