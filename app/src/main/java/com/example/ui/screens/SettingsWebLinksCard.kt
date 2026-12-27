package com.example.ui.screens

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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.PrimaryBlueContainer
import com.example.ui.theme.PureWhite
import com.example.ui.theme.SlateBackground
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateTextPrimary
import com.example.ui.theme.SlateTextSecondary
import com.example.ui.theme.SuccessGreen
import kotlinx.coroutines.delay

private data class WebLinkEntry(
    val key: String,
    val title: String,
    val description: String,
    val url: String
)

/**
 * Kartu Informasi & Tautan Web pada Pengaturan Android agar pengguna
 * dapat langsung menyalin atau membuka tautan resmi Kasir KU tanpa mengetik ulang.
 */
@Composable
internal fun WebLinksSettingsCard(
    storeName: String,
    webAppUrl: String,
    menuWebUrl: String,
    privacyPolicyUrl: String,
    accountDeletionUrl: String,
    onOpenUrl: (String) -> Unit,
    onNotify: (String) -> Unit
) {
    val clipboard = LocalClipboardManager.current
    var copiedKey by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(copiedKey) {
        if (copiedKey != null) {
            delay(2000)
            copiedKey = null
        }
    }

    val entries = remember(webAppUrl, menuWebUrl, privacyPolicyUrl, accountDeletionUrl) {
        listOf(
            WebLinkEntry(
                key = "menu_web",
                title = "Menu Web & Self-Order Pelanggan",
                description = "Bagikan ke pelanggan via WhatsApp atau media sosial agar bisa memesan sendiri secara online.",
                url = menuWebUrl
            ),
            WebLinkEntry(
                key = "web_app",
                title = "Kasir KU Web (Dasbor Browser)",
                description = "Akses kasir, laporan, dan pengaturan toko dari laptop, PC, atau tablet melalui browser.",
                url = webAppUrl
            ),
            WebLinkEntry(
                key = "privacy_policy",
                title = "Kebijakan Privasi (Web)",
                description = "Informasi penggunaan data, keamanan server, izin perangkat, dan hak privasi pengguna.",
                url = privacyPolicyUrl
            ),
            WebLinkEntry(
                key = "account_deletion",
                title = "Halaman Penghapusan Akun (Web)",
                description = "Formulir resmi untuk mengajukan penghapusan akun dan data toko secara permanen.",
                url = accountDeletionUrl
            )
        )
    }

    val displayStore = storeName.ifBlank { "Kasir KU" }

    SettingsCard(
        title = "Informasi & Tautan Web",
        icon = Icons.Rounded.Public
    ) {
        Text(
            text = "Semua tautan di bawah terhubung langsung ke satu database server toko yang sama. Tekan Salin untuk menyalin tautan atau tekan Buka untuk langsung membukanya di browser.",
            style = MaterialTheme.typography.bodySmall,
            color = SlateTextSecondary
        )

        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            entries.forEach { entry ->
                val isCopied = copiedKey == entry.key
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = SlateBackground,
                    border = BorderStroke(1.dp, SlateBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = entry.title,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.SemiBold,
                                color = SlateTextPrimary
                            )
                            Text(
                                text = entry.description,
                                style = MaterialTheme.typography.bodySmall,
                                color = SlateTextSecondary
                            )
                        }

                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = PureWhite,
                            border = BorderStroke(1.dp, SlateBorder),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            SelectionContainer {
                                Text(
                                    text = entry.url,
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 12.sp,
                                    lineHeight = 16.sp,
                                    color = PrimaryBlue,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp)
                                )
                            }
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            OutlinedButton(
                                onClick = {
                                    clipboard.setText(AnnotatedString(entry.url))
                                    copiedKey = entry.key
                                    onNotify("Tautan ${entry.title} disalin.")
                                },
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(
                                    1.dp,
                                    if (isCopied) SuccessGreen else PrimaryBlue
                                ),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 48.dp)
                                    .testTag("copy_${entry.key}_button")
                            ) {
                                Icon(
                                    imageVector = if (isCopied) Icons.Rounded.Check else Icons.Rounded.ContentCopy,
                                    contentDescription = "Salin ${entry.title}",
                                    tint = if (isCopied) SuccessGreen else PrimaryBlue,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = if (isCopied) "Disalin" else "Salin",
                                    color = if (isCopied) SuccessGreen else PrimaryBlue,
                                    maxLines = 1
                                )
                            }

                            Button(
                                onClick = { onOpenUrl(entry.url) },
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = PrimaryBlueContainer,
                                    contentColor = PrimaryBlue
                                ),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 48.dp)
                                    .testTag("open_${entry.key}_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.OpenInNew,
                                    contentDescription = "Buka ${entry.title}",
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(Modifier.width(6.dp))
                                Text(text = "Buka", maxLines = 1)
                            }
                        }
                    }
                }
            }
        }

        val allCopied = copiedKey == "all"
        OutlinedButton(
            onClick = {
                val summary = buildString {
                    appendLine("Informasi & Tautan Resmi — $displayStore (Kasir KU)")
                    appendLine()
                    entries.forEach { entry ->
                        appendLine("${entry.title}:")
                        appendLine(entry.url)
                        appendLine()
                    }
                }.trim()
                clipboard.setText(AnnotatedString(summary))
                copiedKey = "all"
                onNotify("Semua informasi & tautan web disalin.")
            },
            shape = RoundedCornerShape(10.dp),
            border = BorderStroke(1.dp, if (allCopied) SuccessGreen else SlateBorder),
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 48.dp)
                .testTag("copy_all_web_links_button")
        ) {
            Icon(
                imageVector = if (allCopied) Icons.Rounded.Check else Icons.Rounded.ContentCopy,
                contentDescription = "Salin semua informasi dan tautan web",
                tint = if (allCopied) SuccessGreen else SlateTextPrimary,
                modifier = Modifier.size(18.dp)
            )
            Spacer(Modifier.width(8.dp))
            Text(
                text = if (allCopied) "Semua Tautan Disalin" else "Salin Semua Info & Tautan",
                color = if (allCopied) SuccessGreen else SlateTextPrimary,
                fontWeight = FontWeight.SemiBold
            )
        }
    }
}
