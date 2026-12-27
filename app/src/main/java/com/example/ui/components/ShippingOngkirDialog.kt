package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.ui.theme.DangerRed
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.PrimaryBlueContainer
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateTextSecondary
import com.example.util.Formatters

private val QUICK_COURIER_PRESETS = listOf(
    "Kurir Toko",
    "GoSend",
    "GrabExpress",
    "ShopeeXpress",
    "JNE",
    "J&T",
    "Maxim"
)

@Composable
fun ShippingOngkirDialog(
    initialCourierName: String,
    initialShippingFee: Long,
    onDismiss: () -> Unit,
    onSave: (courierName: String, fee: Long) -> Unit,
    onRemove: () -> Unit
) {
    var courierText by remember(initialCourierName) { mutableStateOf(initialCourierName) }
    var feeText by remember(initialShippingFee) {
        mutableStateOf(if (initialShippingFee > 0L) initialShippingFee.toString() else "")
    }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        icon = {
            Icon(
                imageVector = Icons.Default.LocalShipping,
                contentDescription = null,
                tint = PrimaryBlue
            )
        },
        title = {
            Text(
                text = "Tambah / Ubah Ongkir",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
        },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "Pilih kurir cepat atau ketik nama kurir manual:",
                    style = MaterialTheme.typography.labelSmall,
                    color = SlateTextSecondary
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    QUICK_COURIER_PRESETS.forEach { preset ->
                        FilterChip(
                            selected = courierText.equals(preset, ignoreCase = true),
                            onClick = { courierText = preset },
                            label = { Text(preset, maxLines = 1) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = PrimaryBlueContainer,
                                selectedLabelColor = PrimaryBlue
                            ),
                            modifier = Modifier.heightIn(min = 48.dp)
                        )
                    }
                }
                OutlinedTextField(
                    value = courierText,
                    onValueChange = {
                        courierText = it.take(80)
                        errorMsg = null
                    },
                    label = { Text("Nama Kurir") },
                    placeholder = { Text("Contoh: GoSend, Kurir Toko, JNE") },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("ongkir_courier_input")
                )
                OutlinedTextField(
                    value = feeText,
                    onValueChange = { raw ->
                        feeText = raw.filter { it.isDigit() }.take(10)
                        errorMsg = null
                    },
                    label = { Text("Nominal Ongkir") },
                    prefix = { Text("Rp ") },
                    placeholder = { Text("0") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("ongkir_fee_input")
                )
                val previewFee = feeText.toLongOrNull() ?: 0L
                if (previewFee > 0L) {
                    Text(
                        text = "Ongkir akan ditambahkan: ${Formatters.rupiah(previewFee)}",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = PrimaryBlue
                    )
                }
                if (!errorMsg.isNullOrBlank()) {
                    Text(
                        text = errorMsg.orEmpty(),
                        style = MaterialTheme.typography.bodySmall,
                        color = DangerRed
                    )
                }
                if (initialShippingFee > 0L || initialCourierName.isNotBlank()) {
                    OutlinedButton(
                        onClick = onRemove,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, DangerRed.copy(alpha = 0.6f)),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = DangerRed),
                        contentPadding = PaddingValues(horizontal = 12.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp)
                            .testTag("ongkir_remove_btn")
                    ) {
                        Icon(Icons.Default.DeleteOutline, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Hapus Ongkir")
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val fee = feeText.toLongOrNull() ?: 0L
                    val cleanCourier = courierText.trim()
                    if (fee <= 0L) {
                        errorMsg = "Nominal ongkir harus lebih dari Rp 0."
                        return@Button
                    }
                    if (cleanCourier.isBlank()) {
                        errorMsg = "Nama kurir wajib diisi."
                        return@Button
                    }
                    onSave(cleanCourier, fee)
                },
                shape = RoundedCornerShape(10.dp),
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                modifier = Modifier
                    .heightIn(min = 48.dp)
                    .testTag("ongkir_save_btn")
            ) {
                Text("Simpan Ongkir", fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(
                onClick = onDismiss,
                modifier = Modifier
                    .heightIn(min = 48.dp)
                    .testTag("ongkir_cancel_btn")
            ) {
                Text("Batal", color = SlateTextSecondary)
            }
        }
    )
}
