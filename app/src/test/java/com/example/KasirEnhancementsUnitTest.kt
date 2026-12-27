package com.example

import android.app.Application
import com.example.data.local.LocalPosExtrasStore
import com.example.domain.model.CartItem
import com.example.domain.model.TransactionRecord
import com.example.sync.OrderNotificationHelper
import com.example.ui.components.formatProductFallbackLabel
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], application = Application::class)
class KasirEnhancementsUnitTest {

    @Test
    fun `formatProductFallbackLabel handles blank, short, and long names`() {
        assertEquals("Produk", formatProductFallbackLabel(""))
        assertEquals("Produk", formatProductFallbackLabel("   "))
        assertEquals("Kopi Hitam", formatProductFallbackLabel("Kopi Hitam"))
        assertEquals("Kopi Susu Aren", formatProductFallbackLabel("Kopi Susu Aren"))
        assertEquals(
            "Kopi Susu Gula A M",
            formatProductFallbackLabel("Kopi Susu Gula Aren Mantap")
        )
        assertEquals(
            "Es Teh Manis J S",
            formatProductFallbackLabel("  Es   Teh  Manis Jumbo Segar  ")
        )
    }

    @Test
    fun `order notification dedup key and actionable status guards`() {
        assertEquals(
            "ord-123|MENUNGGU_VALIDASI|1700000000000",
            OrderNotificationHelper.buildDedupKey("  ord-123 ", "menunggu_validasi", 1700000000000L)
        )
        assertEquals(
            "ord-1|UNKNOWN|0",
            OrderNotificationHelper.buildDedupKey("ord-1", "   ", -5L)
        )

        assertTrue(OrderNotificationHelper.isActionableOrderStatus("MENUNGGU_VALIDASI"))
        assertTrue(OrderNotificationHelper.isActionableOrderStatus("menunggu_upload_bukti"))
        assertTrue(OrderNotificationHelper.isActionableOrderStatus("MENUNGGU_VALIDASI_BAYAR"))
        assertTrue(OrderNotificationHelper.isActionableOrderStatus("DIPROSES"))
        assertTrue(OrderNotificationHelper.isActionableOrderStatus("SIAP_DIAMBIL"))

        assertFalse(OrderNotificationHelper.isActionableOrderStatus("SELESAI"))
        assertFalse(OrderNotificationHelper.isActionableOrderStatus("DIBATALKAN"))
        assertFalse(OrderNotificationHelper.isActionableOrderStatus("DITOLAK"))
        assertFalse(OrderNotificationHelper.isActionableOrderStatus(""))
    }

    @Test
    fun `normalizePhone628 normalizes Indonesian WhatsApp formats`() {
        assertEquals("", LocalPosExtrasStore.normalizePhone628(""))
        assertEquals("", LocalPosExtrasStore.normalizePhone628("   --- "))
        assertEquals("6281234567890", LocalPosExtrasStore.normalizePhone628("0812-3456-7890"))
        assertEquals("6281234567890", LocalPosExtrasStore.normalizePhone628("+62 812 3456 7890"))
        assertEquals("6281234567890", LocalPosExtrasStore.normalizePhone628("81234567890"))
        assertEquals("6281234567890", LocalPosExtrasStore.normalizePhone628("6281234567890"))
    }

    @Test
    fun `TransactionRecord encodes and parses shipping fields with legacy compatibility`() {
        val items = listOf(
            CartItem(
                productId = "p1",
                kodeBarcode = "899001",
                namaProduk = "Nasi Goreng Spesial",
                hargaJual = 25000L,
                qty = 2,
                satuan = "porsi"
            )
        )
        val encoded = TransactionRecord.encodeDetailJson(
            items = items,
            customerName = "Budi Santoso",
            customerPhone = "08123456789",
            courierName = "GoSend Instant",
            shippingFee = 15000L
        )
        val trx = TransactionRecord(
            idTransaksi = "TRX_001",
            tanggal = "2026-12-26",
            waktu = "10:15",
            kasir = "Kasir Uji",
            metodePesanan = "POS",
            metodeBayar = "Tunai",
            totalHarga = 65000L,
            bayar = 70000L,
            kembalian = 5000L,
            status = "Selesai",
            detailItemJson = encoded
        )
        assertEquals("GoSend Instant", trx.parseCourierName())
        assertEquals(15000L, trx.parseShippingFee())
        assertEquals("Budi Santoso", trx.parseCustomerName())
        assertEquals(1, trx.parseItems().size)

        // Legacy transaction JSON without shipping keys
        val legacyTrx = trx.copy(
            detailItemJson = """{"customer":"Siti","items":[{"productId":"p2","namaProduk":"Es Teh","hargaJual":5000,"qty":1}]}"""
        )
        assertEquals("", legacyTrx.parseCourierName())
        assertEquals(0L, legacyTrx.parseShippingFee())
        assertEquals("Siti", legacyTrx.parseCustomerName())
    }
}
