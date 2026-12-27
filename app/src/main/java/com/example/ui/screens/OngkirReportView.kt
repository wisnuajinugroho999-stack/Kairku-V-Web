package com.example.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.local.KasirDatabase
import com.example.ui.components.EconomicEmptyRow
import com.example.ui.components.EconomicHeaderCell
import com.example.ui.components.EconomicNumericCell
import com.example.ui.components.EconomicTableCard
import com.example.ui.components.EconomicTableDataRow
import com.example.ui.components.EconomicTableFooterRow
import com.example.ui.components.EconomicTableHeaderRow
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.PrimaryBlueContainer
import com.example.ui.theme.PureWhite
import com.example.ui.theme.SlateBackground
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateTextMuted
import com.example.ui.theme.SlateTextPrimary
import com.example.ui.theme.SlateTextSecondary
import com.example.ui.theme.SuccessGreen
import com.example.ui.theme.WarningAmber
import com.example.ui.viewmodel.KasirViewModel
import com.example.util.EkonomProReport
import com.example.util.Formatters
import com.example.util.PdfExporter
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private data class OngkirReportRow(
    val key: String,
    val refCode: String,
    val sourceLabel: String,
    val date: String,
    val customerLabel: String,
    val courierName: String,
    val shippingFee: Long,
    val orderTotal: Long
)

private data class CourierSummaryRow(
    val courierName: String,
    val shipmentCount: Int,
    val totalFee: Long
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OngkirReportView(viewModel: KasirViewModel) {
    val context = LocalContext.current
    val transactions by viewModel.transactions.collectAsStateWithLifecycle()
    val queueDao = remember(context) { KasirDatabase.getInstance(context).queueV2Dao() }
    val queueOrders by queueDao.observeAllQueueOrders().collectAsStateWithLifecycle(initialValue = emptyList())

    // Default toggle filter: TERSEMBUNYI
    var showFilters by remember { mutableStateOf(false) }
    var dateMode by remember { mutableStateOf("Semua") } // Semua | Tanggal | Rentang
    var singleDate by remember { mutableStateOf(Formatters.todayDate()) }
    var startDate by remember { mutableStateOf(Formatters.todayDate()) }
    var endDate by remember { mutableStateOf(Formatters.todayDate()) }
    var datePickerTarget by remember { mutableStateOf<String?>(null) }
    var courierFilterText by remember { mutableStateOf("") }
    var selectedCourierChip by remember { mutableStateOf("Semua Kurir") }

    val allRows = remember(transactions, queueOrders) {
        val seenOnlineOrderIds = mutableSetOf<String>()
        val result = mutableListOf<OngkirReportRow>()

        transactions.forEach { trx ->
            val st = trx.status.trim().lowercase(Locale.ROOT)
            if (st == "digabung" || st == "dibatalkan" || st == "batal") return@forEach
            val fee = trx.parseShippingFee().coerceAtLeast(0L)
            val courier = trx.parseCourierName().trim()
            if (fee <= 0L && courier.isBlank()) return@forEach
            if (trx.idTransaksi.startsWith("ONL_")) {
                seenOnlineOrderIds.add(trx.idTransaksi.removePrefix("ONL_"))
            }
            result.add(
                OngkirReportRow(
                    key = "TRX_${trx.idTransaksi}",
                    refCode = "#${trx.idTransaksi.takeLast(8)}",
                    sourceLabel = if (trx.idTransaksi.startsWith("ONL_")) "Web Online" else "POS",
                    date = trx.tanggal,
                    customerLabel = trx.parseCustomerName().ifBlank { "Pelanggan Umum" },
                    courierName = courier.ifBlank { "Kurir" },
                    shippingFee = fee,
                    orderTotal = trx.totalHarga
                )
            )
        }

        queueOrders.forEach { order ->
            if (order.isDeleted) return@forEach
            val st = order.orderStatus.uppercase(Locale.ROOT)
            if (st == "DIBATALKAN" || st == "DITOLAK") return@forEach
            if (order.id in seenOnlineOrderIds) return@forEach
            val fee = order.shippingFee.coerceAtLeast(0L)
            val courier = order.courierName.trim()
            if (fee <= 0L && courier.isBlank()) return@forEach
            result.add(
                OngkirReportRow(
                    key = "Q_${order.id}",
                    refCode = "#${order.queueCode.ifBlank { order.id.takeLast(6) }}",
                    sourceLabel = "Pesanan Online",
                    date = order.queueDate,
                    customerLabel = "${order.customerIdentityLabel()} • ${order.tableIdentityLabel()}",
                    courierName = courier.ifBlank { "Kurir" },
                    shippingFee = fee,
                    orderTotal = order.grandTotal
                )
            )
        }

        result.sortedByDescending { "${it.date}|${it.key}" }
    }

    val courierOptions = remember(allRows) {
        listOf("Semua Kurir") + allRows.map { it.courierName }.distinct().sorted()
    }

    val filteredRows = remember(allRows, dateMode, singleDate, startDate, endDate, courierFilterText, selectedCourierChip) {
        val textQuery = courierFilterText.trim()
        val effectiveStart = minOf(startDate, endDate)
        val effectiveEnd = maxOf(startDate, endDate)
        allRows.filter { row ->
            val dateMatches = when (dateMode) {
                "Tanggal" -> row.date == singleDate
                "Rentang" -> row.date in effectiveStart..effectiveEnd
                else -> true
            }
            val chipMatches = selectedCourierChip == "Semua Kurir" ||
                row.courierName.equals(selectedCourierChip, ignoreCase = true)
            val textMatches = textQuery.isBlank() ||
                row.courierName.contains(textQuery, ignoreCase = true) ||
                row.customerLabel.contains(textQuery, ignoreCase = true) ||
                row.refCode.contains(textQuery, ignoreCase = true)
            dateMatches && chipMatches && textMatches
        }
    }

    val totalOngkir = remember(filteredRows) { filteredRows.sumOf { it.shippingFee } }
    val shipmentCount = filteredRows.size
    val activeCourierCount = remember(filteredRows) { filteredRows.map { it.courierName.lowercase(Locale.ROOT) }.distinct().size }
    val avgOngkir = if (shipmentCount > 0) totalOngkir / shipmentCount else 0L

    val courierSummaries = remember(filteredRows) {
        filteredRows.groupBy { it.courierName }
            .map { (courier, list) ->
                CourierSummaryRow(
                    courierName = courier,
                    shipmentCount = list.size,
                    totalFee = list.sumOf { it.shippingFee }
                )
            }
            .sortedByDescending { it.totalFee }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(SlateBackground),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Collapsible Filter Toggle (Default: TERSEMBUNYI)
        item {
            Card(
                shape = RoundedCornerShape(14.dp),
                colors = CardDefaults.cardColors(containerColor = PureWhite),
                border = BorderStroke(1.dp, SlateBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedButton(
                            onClick = { showFilters = !showFilters },
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, if (showFilters) PrimaryBlue else SlateBorder),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                                .testTag("ongkir_report_toggle_filter_btn")
                        ) {
                            Icon(
                                imageVector = Icons.Default.FilterList,
                                contentDescription = null,
                                tint = PrimaryBlue,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = if (showFilters) "Sembunyikan Filter" else "Filter Ongkir",
                                color = PrimaryBlue,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            Icon(
                                imageVector = if (showFilters) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                                contentDescription = null,
                                tint = PrimaryBlue
                            )
                        }
                        OutlinedButton(
                            onClick = {
                                val csvRows = buildList<List<String>> {
                                    add(listOf("LAPORAN KHUSUS ONGKIR KASIR KU"))
                                    add(listOf("Filter Tanggal", when (dateMode) {
                                        "Tanggal" -> singleDate
                                        "Rentang" -> "${minOf(startDate, endDate)} s/d ${maxOf(startDate, endDate)}"
                                        else -> "Semua Tanggal"
                                    }))
                                    add(listOf("Filter Kurir", if (selectedCourierChip != "Semua Kurir") selectedCourierChip else (courierFilterText.ifBlank { "Semua Kurir" })))
                                    add(listOf("Total Pengiriman", shipmentCount.toString(), "Total Ongkir", totalOngkir.toString()))
                                    add(emptyList())
                                    add(listOf("Kode", "Sumber", "Tanggal", "Pelanggan", "Kurir", "Total Order (Rp)", "Ongkir (Rp)"))
                                    filteredRows.forEach { row ->
                                        add(
                                            listOf(
                                                row.refCode,
                                                row.sourceLabel,
                                                row.date,
                                                row.customerLabel,
                                                row.courierName,
                                                row.orderTotal.toString(),
                                                row.shippingFee.toString()
                                            )
                                        )
                                    }
                                    add(listOf("TOTAL", "", "", "", "", "", totalOngkir.toString()))
                                }
                                val dir = File(context.cacheDir, "exports").apply { mkdirs() }
                                val outFile = File(dir, "Laporan_Ongkir_${System.currentTimeMillis()}.csv")
                                outFile.writeText(EkonomProReport.rowsToCsvString(csvRows), Charsets.UTF_8)
                                PdfExporter.shareOrOpenFile(
                                    context = context,
                                    file = outFile,
                                    mimeType = "text/csv",
                                    title = "Ekspor Laporan Ongkir (.csv)"
                                )
                            },
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, SuccessGreen.copy(alpha = 0.6f)),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                            modifier = Modifier
                                .heightIn(min = 48.dp)
                                .testTag("ongkir_report_export_csv_btn")
                        ) {
                            Icon(
                                imageVector = Icons.Default.Description,
                                contentDescription = "Ekspor CSV Laporan Ongkir",
                                tint = SuccessGreen,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = "CSV",
                                color = SuccessGreen,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1
                            )
                        }
                    }

                    AnimatedVisibility(visible = showFilters) {
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(
                                text = "Filter Tanggal",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = SlateTextSecondary
                            )
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                listOf("Semua", "Tanggal", "Rentang").forEach { mode ->
                                    FilterChip(
                                        selected = dateMode == mode,
                                        onClick = { dateMode = mode },
                                        label = { Text(mode) },
                                        colors = FilterChipDefaults.filterChipColors(
                                            selectedContainerColor = PrimaryBlueContainer,
                                            selectedLabelColor = PrimaryBlue
                                        ),
                                        modifier = Modifier
                                            .heightIn(min = 48.dp)
                                            .testTag("ongkir_report_date_mode_${mode.lowercase(Locale.ROOT)}")
                                    )
                                }
                            }
                            if (dateMode == "Tanggal") {
                                OutlinedButton(
                                    onClick = { datePickerTarget = "single" },
                                    shape = RoundedCornerShape(10.dp),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 48.dp)
                                        .testTag("ongkir_report_single_date_btn")
                                ) {
                                    Icon(Icons.Default.CalendarMonth, contentDescription = null, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(8.dp))
                                    Text("Tanggal: $singleDate")
                                }
                            } else if (dateMode == "Rentang") {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    OutlinedButton(
                                        onClick = { datePickerTarget = "start" },
                                        shape = RoundedCornerShape(10.dp),
                                        modifier = Modifier
                                            .weight(1f)
                                            .heightIn(min = 48.dp)
                                            .testTag("ongkir_report_start_date_btn")
                                    ) {
                                        Text("Dari: $startDate", maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    }
                                    OutlinedButton(
                                        onClick = { datePickerTarget = "end" },
                                        shape = RoundedCornerShape(10.dp),
                                        modifier = Modifier
                                            .weight(1f)
                                            .heightIn(min = 48.dp)
                                            .testTag("ongkir_report_end_date_btn")
                                    ) {
                                        Text("Sampai: $endDate", maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    }
                                }
                            }

                            Text(
                                text = "Filter Nama Kurir",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = SlateTextSecondary
                            )
                            OutlinedTextField(
                                value = courierFilterText,
                                onValueChange = { courierFilterText = it },
                                placeholder = { Text("Cari nama kurir, pelanggan, atau kode...") },
                                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("ongkir_report_courier_input")
                            )
                            if (courierOptions.size > 1) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .horizontalScroll(rememberScrollState()),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    courierOptions.forEach { courierOpt ->
                                        FilterChip(
                                            selected = selectedCourierChip == courierOpt,
                                            onClick = { selectedCourierChip = courierOpt },
                                            label = { Text(courierOpt, maxLines = 1) },
                                            colors = FilterChipDefaults.filterChipColors(
                                                selectedContainerColor = PrimaryBlueContainer,
                                                selectedLabelColor = PrimaryBlue
                                            ),
                                            modifier = Modifier.heightIn(min = 48.dp)
                                        )
                                    }
                                }
                            }
                            if (dateMode != "Semua" || selectedCourierChip != "Semua Kurir" || courierFilterText.isNotBlank()) {
                                TextButton(
                                    onClick = {
                                        dateMode = "Semua"
                                        selectedCourierChip = "Semua Kurir"
                                        courierFilterText = ""
                                    },
                                    modifier = Modifier
                                        .align(Alignment.End)
                                        .heightIn(min = 48.dp)
                                        .testTag("ongkir_report_reset_filter_btn")
                                ) {
                                    Text("Reset Filter", color = PrimaryBlue)
                                }
                            }
                        }
                    }
                }
            }
        }

        // KPI Summary Tiles
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OngkirKpiTile(
                        title = "Total Ongkir",
                        value = Formatters.rupiah(totalOngkir),
                        subtitle = "${Formatters.number(shipmentCount)} pengiriman",
                        accent = PrimaryBlue,
                        modifier = Modifier.weight(1f)
                    )
                    OngkirKpiTile(
                        title = "Rata-rata Ongkir",
                        value = Formatters.rupiah(avgOngkir),
                        subtitle = "Per transaksi kirim",
                        accent = SuccessGreen,
                        modifier = Modifier.weight(1f)
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OngkirKpiTile(
                        title = "Jumlah Pengiriman",
                        value = "${Formatters.number(shipmentCount)} Order",
                        subtitle = "POS & Web Online",
                        accent = SlateTextPrimary,
                        modifier = Modifier.weight(1f)
                    )
                    OngkirKpiTile(
                        title = "Kurir Aktif",
                        value = "${Formatters.number(activeCourierCount)} Kurir",
                        subtitle = courierSummaries.firstOrNull()?.courierName ?: "-",
                        accent = WarningAmber,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // Summary per Courier
        item {
            EconomicTableCard(
                title = "Rekap Ongkir per Kurir",
                subtitle = "Distribusi pengiriman & total ongkir (Rp)"
            ) {
                EconomicTableHeaderRow {
                    EconomicHeaderCell("Nama Kurir", Modifier.weight(0.48f))
                    EconomicHeaderCell("Kirim", Modifier.weight(0.18f), TextAlign.End)
                    EconomicHeaderCell("Total (Rp)", Modifier.weight(0.34f), TextAlign.End)
                }
                if (courierSummaries.isEmpty()) {
                    EconomicEmptyRow("Belum ada data ongkir sesuai filter.")
                } else {
                    courierSummaries.forEachIndexed { idx, row ->
                        EconomicTableDataRow(index = idx) {
                            Text(
                                text = row.courierName,
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.SemiBold,
                                color = SlateTextPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(0.48f)
                            )
                            EconomicNumericCell(Formatters.number(row.shipmentCount), Modifier.weight(0.18f))
                            EconomicNumericCell(
                                text = Formatters.number(row.totalFee),
                                color = PrimaryBlue,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.weight(0.34f)
                            )
                        }
                    }
                    EconomicTableFooterRow {
                        Text(
                            text = "TOTAL",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = PrimaryBlue,
                            modifier = Modifier.weight(0.48f)
                        )
                        EconomicNumericCell(Formatters.number(shipmentCount), Modifier.weight(0.18f), PrimaryBlue, FontWeight.Bold)
                        EconomicNumericCell(Formatters.number(totalOngkir), Modifier.weight(0.34f), PrimaryBlue, FontWeight.Bold)
                    }
                }
            }
        }

        // Detail Ongkir List
        item {
            EconomicTableCard(
                title = "Rincian Pengiriman & Ongkir (${Formatters.number(filteredRows.size)} Baris)",
                subtitle = "Data gabungan transaksi POS & pesanan web online",
                scrollableHorizontally = true,
                minScrollTableWidth = 600.dp
            ) {
                EconomicTableHeaderRow {
                    EconomicHeaderCell("Kode / Tanggal", Modifier.weight(0.24f))
                    EconomicHeaderCell("Pelanggan", Modifier.weight(0.28f))
                    EconomicHeaderCell("Kurir", Modifier.weight(0.18f))
                    EconomicHeaderCell("Total Order (Rp)", Modifier.weight(0.15f), TextAlign.End)
                    EconomicHeaderCell("Ongkir (Rp)", Modifier.weight(0.15f), TextAlign.End)
                }
                if (filteredRows.isEmpty()) {
                    EconomicEmptyRow("Belum ada transaksi dengan ongkir. Tambahkan via tombol '+ Ongkir' di keranjang.")
                } else {
                    filteredRows.forEachIndexed { idx, row ->
                        EconomicTableDataRow(index = idx) {
                            Column(modifier = Modifier.weight(0.24f)) {
                                Text(
                                    text = "${row.refCode} • ${row.sourceLabel}",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = SlateTextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = row.date,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = SlateTextMuted
                                )
                            }
                            Text(
                                text = row.customerLabel,
                                style = MaterialTheme.typography.bodySmall,
                                color = SlateTextPrimary,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(0.28f)
                            )
                            Text(
                                text = row.courierName,
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.SemiBold,
                                color = PrimaryBlue,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(0.18f)
                            )
                            EconomicNumericCell(Formatters.number(row.orderTotal), Modifier.weight(0.15f), SlateTextSecondary)
                            EconomicNumericCell(
                                text = Formatters.number(row.shippingFee),
                                color = SuccessGreen,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.weight(0.15f)
                            )
                        }
                    }
                    EconomicTableFooterRow {
                        Text(
                            text = "TOTAL ONGKIR",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = PrimaryBlue,
                            modifier = Modifier.weight(0.85f)
                        )
                        EconomicNumericCell(
                            text = Formatters.number(totalOngkir),
                            color = PrimaryBlue,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.weight(0.15f)
                        )
                    }
                }
            }
        }
    }

    if (datePickerTarget != null) {
        val state = rememberDatePickerState(initialSelectedDateMillis = System.currentTimeMillis())
        DatePickerDialog(
            onDismissRequest = { datePickerTarget = null },
            confirmButton = {
                TextButton(
                    onClick = {
                        state.selectedDateMillis?.let { millis ->
                            val iso = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(millis))
                            when (datePickerTarget) {
                                "single" -> singleDate = iso
                                "start" -> startDate = iso
                                "end" -> endDate = iso
                            }
                        }
                        datePickerTarget = null
                    },
                    modifier = Modifier.heightIn(min = 48.dp)
                ) { Text("Pilih") }
            },
            dismissButton = {
                TextButton(
                    onClick = { datePickerTarget = null },
                    modifier = Modifier.heightIn(min = 48.dp)
                ) { Text("Batal") }
            }
        ) { DatePicker(state = state) }
    }
}

@Composable
private fun OngkirKpiTile(
    title: String,
    value: String,
    subtitle: String,
    accent: androidx.compose.ui.graphics.Color,
    modifier: Modifier = Modifier
) {
    Surface(
        color = PureWhite,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, SlateBorder),
        modifier = modifier
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Icons.Default.LocalShipping,
                    contentDescription = null,
                    tint = accent,
                    modifier = Modifier.size(14.dp)
                )
                Spacer(Modifier.width(4.dp))
                Text(
                    text = title,
                    style = MaterialTheme.typography.labelSmall,
                    color = SlateTextSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Spacer(Modifier.height(4.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                color = accent,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.labelSmall,
                color = SlateTextMuted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
