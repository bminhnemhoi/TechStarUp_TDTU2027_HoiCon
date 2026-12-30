# Mo HTML bang Word, nhung anh, danh so trang, luu DOCX va xuat PDF de kiem. Goi tu build.py.
param([string]$Html, [string]$Docx, [string]$Pdf)
$w = New-Object -ComObject Word.Application
$w.Visible = $false; $w.DisplayAlerts = 0
try {
  $d = $w.Documents.Open($Html, $false, $true)
  foreach ($s in @($d.InlineShapes)) { if ($s.LinkFormat) { $s.LinkFormat.SavePictureWithDocument = $true; $s.LinkFormat.BreakLink() } }
  $d.ActiveWindow.View.Type = 3
  # Word coi bang nhap tu HTML la khong deu, nen thu tung bang; bang co o gop doc (BMC) thi bo qua.
  foreach ($t in @($d.Tables)) { if ($t.Rows.Count -ge 3) { try { $r = $t.Rows.Item(1); $r.Range.ParagraphFormat.KeepWithNext = -1; $r.HeadingFormat = -1 } catch {} } }
  for ($i = 1; $i -le $d.Sections.Count; $i++) {
    $f = $d.Sections.Item($i).Footers.Item(1)
    if ($i -gt 1) { $f.LinkToPrevious = $false }
    if ($i -eq 2) { $f.PageNumbers.RestartNumberingAtSection = $true; $f.PageNumbers.StartingNumber = 1 }
    if ($i -ge 2) { [void]$f.PageNumbers.Add(1); $f.Range.Font.Name = 'Times New Roman'; $f.Range.Font.Size = 12 }
  }
  $d.SaveAs2([ref]$Docx, [ref]16)
  $d.ExportAsFixedFormat($Pdf, 17)
  "Word: $($d.ComputeStatistics(2)) trang, $($d.Sections.Count) section, $($d.InlineShapes.Count) anh"
  $d.Close([ref]0)
} finally { $w.Quit([ref]0) }
