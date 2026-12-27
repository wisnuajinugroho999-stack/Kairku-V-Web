package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.local.LocalPosExtrasStore
import com.example.data.remote.BlockedWhatsAppEntry
import com.example.ui.theme.DangerRed
import com.example.ui.theme.DangerRedContainer
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.PureWhite
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateTextMuted
import com.example.ui.theme.SlateTextPrimary
import com.example.ui.theme.SlateTextSecondary
import com.example.ui.theme.SuccessGreen
import com.example.ui.theme.WarningAmber

@Composable
fun BlockedWhatsAppDialog(
    blockedEntries: List<BlockedWhatsAppEntry>,
    initialPhone: String = "",
    initialName: String = "",
    isSyncing: Boolean = false,
    syncMessage: String? = null,
    isSyncedWithHosting: Boolean = false,
    onRefresh: () -> Unit,
    onBlockNumber: (phone: String, name: String, reason: String) -> Unit,
    onUnblockNumber: (phoneNormalized: String) -> Unit,
    onDismiss: () -> Unit
) {
    var phoneInput by remember(initialPhone) { mutableStateOf(initialPhone) }
    var nameInput by remember(initialName) { mutableStateOf(initialName) }
    var reasonInput by remember { mutableStateOf("") }
    var localError by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        icon = {
            Icon(
                imageVector = Icons.Default.Block,
                contentDescription = null,
                tint = DangerRed
            )
        },
        title = {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "Blokir WA Pelanggan",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.weight(1f)
                )
                IconButton(
                    onClick = onRefresh,
                    enabled = !isSyncing,
                    modifier = Modifier.testTag("blocked_wa_refresh_btn")
                ) {
                    Icon(
                        imageVector = Icons.Default.Refresh,
                        contentDescription = "Sinkronkan Daftar Blokir",
                        tint = PrimaryBlue
                    )
                }
            }
        },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    color = if (isSyncedWithHosting) {
                        SuccessGreen.copy(alpha = 0.1f)
                    } else {
                        WarningAmber.copy(alpha = 0.12f)
                    },
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = if (isSyncedWithHosting) Icons.Default.CloudDone else Icons.Default.CloudOff,
                            contentDescription = null,
                            tint = if (isSyncedWithHosting) SuccessGreen else WarningAmber,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = syncMessage ?: if (isSyncedWithHosting) {
                                "Tersinkron ke hosting. Nomor diblokir ditolak memesan online."
                            } else {
                                "Mode cache lokal. Akan disinkronkan saat terhubung ke hosting."
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = SlateTextSecondary
                        )
                    }
                }

                OutlinedTextField(
                    value = phoneInput,
                    onValueChange = {
                        phoneInput = it.filter { ch -> ch.isDigit() || ch == '+' }.take(18)
                        localError = null
                    },
                    label = { Text("No. WhatsApp *") },
                    placeholder = { Text("0812xxxx atau 62812xxxx") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("blocked_wa_phone_input")
                )
                OutlinedTextField(
                    value = nameInput,
                    onValueChange = { nameInput = it.take(100) },
                    label = { Text("Nama Pelanggan (opsional)") },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("blocked_wa_name_input")
                )
                OutlinedTextField(
                    value = reasonInput,
                    onValueChange = { reasonInput = it.take(200) },
                    label = { Text("Alasan Blokir (opsional)") },
                    placeholder = { Text("Misal: order fiktif / spam") },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("blocked_wa_reason_input")
                )
                if (!localError.isNullOrBlank()) {
                    Text(
                        text = localError.orEmpty(),
                        style = MaterialTheme.typography.bodySmall,
                        color = DangerRed
                    )
                }
                Button(
                    onClick = {
                        val norm = LocalPosExtrasStore.normalizePhone628(phoneInput)
                        if (norm.length < 10) {
                            localError = "Masukkan nomor WhatsApp yang valid (minimal 10 digit)."
                            return@Button
                        }
                        onBlockNumber(norm, nameInput.trim(), reasonInput.trim())
                        phoneInput = ""
                        nameInput = ""
                        reasonInput = ""
                        localError = null
                    },
                    enabled = !isSyncing,
                    colors = ButtonDefaults.buttonColors(containerColor = DangerRed),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp)
                        .testTag("blocked_wa_submit_btn")
                ) {
                    Icon(Icons.Default.Block, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Blokir Nomor WA", fontWeight = FontWeight.Bold)
                }

                HorizontalDivider(color = SlateBorder)

                Text(
                    text = "Daftar Nomor Diblokir (${blockedEntries.size})",
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold,
                    color = SlateTextPrimary
                )

                if (blockedEntries.isEmpty()) {
                    Text(
                        text = "Belum ada nomor WhatsApp yang diblokir.",
                        style = MaterialTheme.typography.bodySmall,
                        color = SlateTextMuted,
                        modifier = Modifier.padding(vertical = 6.dp)
                    )
                } else {
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 210.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(blockedEntries, key = { it.phoneNormalized }) { entry ->
                            Surface(
                                color = PureWhite,
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.dp, SlateBorder),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 10.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = entry.customerName.ifBlank { "Tanpa Nama" },
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = FontWeight.Bold,
                                            color = SlateTextPrimary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            text = entry.phoneNormalized,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = DangerRed
                                        )
                                        if (entry.reason.isNotBlank()) {
                                            Text(
                                                text = entry.reason,
                                                style = MaterialTheme.typography.labelSmall,
                                                color = SlateTextMuted,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }
                                    OutlinedButton(
                                        onClick = { onUnblockNumber(entry.phoneNormalized) },
                                        enabled = !isSyncing,
                                        shape = RoundedCornerShape(8.dp),
                                        border = BorderStroke(1.dp, SuccessGreen.copy(alpha = 0.6f)),
                                        colors = ButtonDefaults.outlinedButtonColors(contentColor = SuccessGreen),
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 0.dp),
                                        modifier = Modifier
                                            .heightIn(min = 48.dp)
                                            .testTag("blocked_wa_unblock_${entry.phoneNormalized}")
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.CheckCircle,
                                            contentDescription = null,
                                            modifier = Modifier.size(14.dp)
                                        )
                                        Spacer(Modifier.width(4.dp))
                                        Text("Buka", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                onClick = onDismiss,
                modifier = Modifier
                    .heightIn(min = 48.dp)
                    .testTag("blocked_wa_close_btn")
            ) {
                Text("Tutup", fontWeight = FontWeight.SemiBold, color = PrimaryBlue)
            }
        }
    )
}
