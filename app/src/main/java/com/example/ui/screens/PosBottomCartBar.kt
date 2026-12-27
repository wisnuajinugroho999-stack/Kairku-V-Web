package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.ui.theme.PrimaryBlue
import com.example.ui.theme.PrimaryBlueContainer
import com.example.ui.theme.PureWhite
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateTextSecondary
import com.example.ui.theme.SuccessGreen
import com.example.util.Formatters

@Composable
internal fun PosBottomCartBar(
    totalItems: Int,
    totalPrice: Long,
    totalDiscountSaved: Long,
    shippingCourierName: String = "",
    shippingFee: Long = 0L,
    linkedOrderLabel: String = "",
    onOngkirClick: () -> Unit = {},
    onSplitPayClick: () -> Unit,
    onCheckoutClick: () -> Unit
) {
    Surface(
        color = PureWhite,
        shadowElevation = 10.dp,
        border = BorderStroke(1.dp, SlateBorder),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp)
                .navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            if (linkedOrderLabel.isNotBlank() || shippingFee > 0L || totalItems > 0) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (linkedOrderLabel.isNotBlank()) {
                        Surface(
                            color = PrimaryBlueContainer,
                            shape = RoundedCornerShape(8.dp)
                        ) {
                            Text(
                                text = "Pesanan Online #$linkedOrderLabel",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = PrimaryBlue,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                            )
                        }
                    } else {
                        Spacer(Modifier.width(1.dp))
                    }
                    OutlinedButton(
                        onClick = onOngkirClick,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, if (shippingFee > 0L) PrimaryBlue else SlateBorder),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                        modifier = Modifier
                            .height(48.dp)
                            .testTag("pos_ongkir_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.LocalShipping,
                            contentDescription = "Tambah Ongkir",
                            tint = PrimaryBlue,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(Modifier.width(4.dp))
                        Text(
                            text = if (shippingFee > 0L) {
                                "${shippingCourierName.ifBlank { "Kurir" }} • ${Formatters.rupiah(shippingFee)}"
                            } else {
                                "+ Ongkir"
                            },
                            color = PrimaryBlue,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    Surface(
                        color = PrimaryBlueContainer,
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.size(42.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(Icons.Default.ShoppingCart, contentDescription = null, tint = PrimaryBlue)
                        }
                    }
                    Spacer(Modifier.width(10.dp))
                    Column {
                        Text(
                            text = when {
                                shippingFee > 0L && totalDiscountSaved > 0L ->
                                    "${Formatters.number(totalItems)} Item • +Ongkir • Hemat ${Formatters.rupiah(totalDiscountSaved)}"
                                shippingFee > 0L ->
                                    "${Formatters.number(totalItems)} Item • Termasuk ongkir"
                                totalDiscountSaved > 0L ->
                                    "${Formatters.number(totalItems)} Item • Hemat ${Formatters.rupiah(totalDiscountSaved)}"
                                else ->
                                    "${Formatters.number(totalItems)} Item dipilih"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = if (totalDiscountSaved > 0L) SuccessGreen else SlateTextSecondary,
                            fontWeight = if (totalDiscountSaved > 0L) FontWeight.SemiBold else FontWeight.Normal,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = Formatters.rupiah(totalPrice + shippingFee),
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = PrimaryBlue,
                            modifier = Modifier.testTag("pos_total_price")
                        )
                    }
                }

                Row(
                    modifier = Modifier.weight(1.15f),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedButton(
                        onClick = onSplitPayClick,
                        modifier = Modifier
                            .weight(0.85f)
                            .height(48.dp)
                            .testTag("pos_split_pay_button"),
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.2.dp, PrimaryBlue),
                        contentPadding = PaddingValues(horizontal = 8.dp)
                    ) {
                        Icon(
                            Icons.Default.Group,
                            contentDescription = "Bayar Terpisah",
                            tint = PrimaryBlue,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(Modifier.width(4.dp))
                        Text(
                            "Terpisah",
                            color = PrimaryBlue,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    Button(
                        onClick = onCheckoutClick,
                        enabled = totalItems > 0,
                        modifier = Modifier
                            .weight(1.45f)
                            .height(54.dp)
                            .testTag("pos_beli_button"),
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                        contentPadding = PaddingValues(horizontal = 14.dp)
                    ) {
                        Text(
                            text = "Beli",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.ExtraBold,
                            maxLines = 1
                        )
                    }
                }
            }
        }
    }
}
