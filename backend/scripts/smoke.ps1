# scripts/smoke.ps1 ??? smoke test seluruh endpoint (Phase 7)
$ErrorActionPreference = 'Stop'
$B = 'http://localhost:3000/api/v1'

function Post($path, $body, $token) {
  $h = @{ 'Content-Type' = 'application/json' }
  if ($token) { $h['Authorization'] = "Bearer $token" }
  try { Invoke-RestMethod -Method Post -Uri "$B$path" -Headers $h -Body ($body | ConvertTo-Json) }
  catch { $_.ErrorDetails.Message | ConvertFrom-Json }
}
function Get_($path, $token) {
  $h = @{}
  if ($token) { $h['Authorization'] = "Bearer $token" }
  try { Invoke-RestMethod -Method Get -Uri "$B$path" -Headers $h }
  catch { $_.ErrorDetails.Message | ConvertFrom-Json }
}
function Put($path, $body, $token) {
  $h = @{ 'Content-Type' = 'application/json'; 'Authorization' = "Bearer $token" }
  try { Invoke-RestMethod -Method Put -Uri "$B$path" -Headers $h -Body ($body | ConvertTo-Json) }
  catch { $_.ErrorDetails.Message | ConvertFrom-Json }
}

Write-Host '== 1. health =='
Get_ '/health' | ConvertTo-Json -Depth 5 -Compress

Write-Host '== 2. login admin =='
$admin = Post '/auth/login' @{ email = 'raka@dapurpejabat.id'; password = 'password123' }
$T = $admin.data.token
"role: $($admin.data.user.role)"

Write-Host '== 3. login kasir =='
$kasir = Post '/auth/login' @{ email = 'mira@dapurpejabat.id'; password = 'password123' }
$K = $kasir.data.token

Write-Host '== 4. login staf =='
$staf = Post '/auth/login' @{ email = 'dimas@dapurpejabat.id'; password = 'password123' }
$S = $staf.data.token

Write-Host '== 5. login salah password (401) =='
$bad = Post '/auth/login' @{ email = 'raka@dapurpejabat.id'; password = 'salah' }
"success=$($bad.success) msg=$($bad.message)"

Write-Host '== 6. login akun nonaktif (403) =='
$inactive = Post '/auth/login' @{ email = 'salsa@dapurpejabat.id'; password = 'password123' }
"success=$($inactive.success) msg=$($inactive.message)"

Write-Host '== 7. auth/me =='
$me = Get_ '/auth/me' $T
"$($me.data.fullName) / $($me.data.role) / $($me.data.accountStatus)"

Write-Host '== 8. GET /users TANPA token (401) =='
$noTok = Get_ '/users'
"success=$($noTok.success) msg=$($noTok.message)"

Write-Host '== 9. GET /users dengan token KASIR (403) =='
$kasirUsers = Get_ '/users' $K
"success=$($kasirUsers.success) msg=$($kasirUsers.message)"

Write-Host '== 10. GET /users admin =='
$users = Get_ '/users' $T
"jumlah: $($users.data.Count) ??? roles: $(($users.data | ForEach-Object role) -join ', ')"
$hasHash = ($users.data | ConvertTo-Json -Depth 3) -match 'password_hash'
"password_hash bocor: $hasHash"

Write-Host '== 11. public/settings (tanpa token) =='
$pub = Get_ '/public/settings'
"$($pub.data.businessName) / $($pub.data.adminWhatsapp)"

Write-Host '== 12. POST /public/orders (form pelanggan) =='
$order = Post '/public/orders' @{
  customerName = 'Budi Santoso'; customerPhone = '0812-9999-8888'
  requestDetail = 'Nasi kotak 40 porsi untuk acara arisan'; portions = 40
  scheduledDate = '2026-12-20'; scheduledTime = '12:00'
}
$orderId = $order.data.orderId
"orderId: $orderId ??? status: $($order.data.status) ??? waLink ada: $([bool]$order.data.waLink)"

Write-Host '== 13. validasi portions=0 (422) =='
$inv = Post '/public/orders' @{ customerName = 'X'; customerPhone = '0812'; requestDetail = 'Y'; portions = 0; scheduledDate = '2026-12-20'; scheduledTime = '12:00' }
"success=$($inv.success) msg=$($inv.message)"

Write-Host '== 14. GET /orders (admin) ??? pesanan baru muncul =='
$orders = Get_ "/orders?page=1&limit=10" $T
"total: $($orders.meta.total) ??? termasuk ${orderId}: $([bool]($orders.data | Where-Object orderId -eq $orderId))"

Write-Host '== 15. GET /orders (kasir boleh) =='
$ok1 = Get_ '/orders?page=1&limit=5' $K
"success=$($ok1.success) total=$($ok1.meta.total)"

Write-Host '== 16. approve tanpa estimasi (422) =='
$noEst = Post "/orders/$orderId/approve" @{} $T
"success=$($noEst.success) msg=$($noEst.message)"

Write-Host '== 17. approve dengan estimasi =='
$approved = Post "/orders/$orderId/approve" @{ estimateAmount = 1400000 } $T
"status: $($approved.data.order.orderStatus) / bayar: $($approved.data.order.paymentStatus) / est: $($approved.data.order.estimateAmount)"

Write-Host '== 18. approve ulang (409) =='
$again = Post "/orders/$orderId/approve" @{ estimateAmount = 100 } $T
"success=$($again.success) msg=$($again.message)"

Write-Host '== 19. PUT evaluasi (staf ops) =='
$eval = Put "/orders/$orderId" @{ kitchenEvaluation = 'Tim dapur siap; bahan aman.' } $S
"success=$($eval.success) eval: $($eval.data.kitchenEvaluation)"

Write-Host '== 20. wa-link orderApproved =='
$wa = Get_ "/orders/$orderId/wa-link?template=orderApproved" $T
$wa.data.waLink.Substring(0, 80)

Write-Host '== 21. wa-link template tak dikenal (404) =='
$waBad = Get_ "/orders/$orderId/wa-link?template=nope" $T
"success=$($waBad.success) msg=$($waBad.message)"

Write-Host '== 22. verify-payment (order -> Lunas + Diproses dapur) =='
$ver = Post "/orders/$orderId/verify-payment" @{ methodName = 'Transfer bank'; transactionNote = 'Bukti via WA' } $T
"orderStatus: $($ver.data.order.orderStatus) / payment: $($ver.data.order.paymentStatus)"

Write-Host '== 23. verify-payment ulang (409) =='
$verAgain = Post "/orders/$orderId/verify-payment" @{} $T
"success=$($verAgain.success) msg=$($verAgain.message)"

Write-Host '== 24. transaksi terkait muncul di detail =='
$detail = Get_ "/orders/$orderId" $T
"trx count: $($detail.data.transactions.Count) ??? status: $($detail.data.transactions[0].paymentStatus)"

Write-Host '== 25. POST /transactions penjualan langsung =='
$trx = Post '/transactions' @{ customerName = 'Pelanggan Umum'; amount = 250000; methodId = 'PM-002'; categoryId = 'CAT-002'; paymentStatus = 'Lunas'; note = 'Smoke walk-in' } $T
"trxId: $($trx.data.transactionId) ??? method: $($trx.data.methodName)"

Write-Host '== 26. POST /transactions amount negatif (422) =='
$trxBad = Post '/transactions' @{ customerName = 'X'; amount = -100; methodId = 'PM-001'; categoryId = 'CAT-002' } $T
"success=$($trxBad.success) msg=$($trxBad.message)"

Write-Host '== 27. GET /transactions (kasir) =='
$trxList = Get_ '/transactions?page=1&limit=5' $K
"total: $($trxList.meta.total)"

Write-Host '== 28. complete order =='
$done = Post "/orders/$orderId/complete" @{} $T
"status akhir: $($done.data.orderStatus)"

Write-Host '== 29. master data =='
$pm = Get_ '/payment-methods' $T
"payment-methods: $(($pm.data | ForEach-Object methodName) -join ', ')"
$cats = Get_ '/transaction-categories' $T
"categories: $(($cats.data | ForEach-Object categoryName) -join ', ')"

Write-Host '== 30. update wa-template + reset =='
$upd = Put '/wa-templates/orderReady' @{ messageBody = 'Halo {nama}! Pesanan {id_pesanan} siap. ????'; isActive = $true } $T
"update sukses: $($upd.success)"
$reset = Post '/wa-templates/orderReady/reset' @{} $T
"reset sukses: $($reset.success)"

Write-Host '== 31. dashboard stats =='
$stats = Get_ '/dashboard/stats' $T
"$($stats.data | ConvertTo-Json -Compress)"

Write-Host '== 32. reports summary =='
$rep = Get_ '/reports/summary?period=bulanan' $T
"trx: $($rep.data.countTransactions) ??? lunas: $($rep.data.countLunas) ??? totalLunas: $($rep.data.totalLunas)"

Write-Host '== 33. CSV export =='
$csv = Invoke-WebRequest -UseBasicParsing -Uri "$B/reports/export?format=csv&period=bulanan" -Headers @{ Authorization = "Bearer $T" }
"content-type: $($csv.Headers['Content-Type']) ??? baris: $(($csv.Content -split "`n").Count)"

Write-Host '== 34. endpoint tidak ada (404) =='
$nf = Get_ '/tidakada' $T
"success=$($nf.success) msg=$($nf.message)"

Write-Host '== SMOKE SELESAI =='
