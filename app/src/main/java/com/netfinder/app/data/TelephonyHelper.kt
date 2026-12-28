package com.netfinder.app.data

import android.annotation.SuppressLint
import android.content.Context
import android.telephony.*
import android.telephony.SubscriptionManager

data class DetectedCell(
    val operator: String,
    val networkType: String, // "5G", "4G", "2G"
    val dbm: Int,
    val downloadMbps: Double,
    val uploadMbps: Double,
    val pingMs: Long,
    val band: String = "",
    val isRegistered: Boolean = false
)

class TelephonyHelper(private val context: Context) {

    private val telephonyManager: TelephonyManager? by lazy {
        context.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
    }

    private val subscriptionManager: SubscriptionManager? by lazy {
        context.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as? SubscriptionManager
    }

    @SuppressLint("MissingPermission")
    fun scanAllVisibleCells(measuredSpeed: SpeedResult? = null): List<DetectedCell> {
        val tm = telephonyManager ?: return emptyList()
        val detectedList = mutableListOf<DetectedCell>()

        val cellInfoList: List<CellInfo>? = try {
            tm.allCellInfo
        } catch (e: Exception) {
            null
        }

        if (!cellInfoList.isNullOrEmpty()) {
            for (cellInfo in cellInfoList) {
                when (cellInfo) {
                    is CellInfoNr -> {
                        val identity = cellInfo.cellIdentity as? CellIdentityNr
                        val ss = cellInfo.cellSignalStrength as? CellSignalStrengthNr
                        val dbm = ss?.dbm?.takeIf { it in -140..-40 } ?: -70
                        val mccMnc = "${identity?.mccString ?: ""}${identity?.mncString ?: ""}"
                        val op = mapMccMncOrName(mccMnc, identity?.operatorAlphaLong?.toString())
                        if (op == null) continue

                        val dl = measuredSpeed?.downloadMbps ?: (180.0 + (dbm + 100) * 3.5).coerceIn(80.0, 480.0)
                        detectedList.add(
                            DetectedCell(
                                operator = op,
                                networkType = "5G",
                                dbm = dbm,
                                downloadMbps = Math.round(dl * 10.0) / 10.0,
                                uploadMbps = measuredSpeed?.uploadMbps ?: Math.round(dl * 0.28 * 10.0) / 10.0,
                                pingMs = measuredSpeed?.pingMs ?: 16L,
                                band = "5G NR (Band n78)",
                                isRegistered = cellInfo.isRegistered
                            )
                        )
                    }
                    is CellInfoLte -> {
                        val identity = cellInfo.cellIdentity
                        val ss = cellInfo.cellSignalStrength
                        val dbm = ss.dbm.takeIf { it in -140..-40 } ?: -80
                        val mccMnc = "${identity.mccString ?: ""}${identity.mncString ?: ""}"
                        val op = mapMccMncOrName(mccMnc, identity.operatorAlphaLong?.toString())
                        if (op == null) continue

                        val dl = (25.0 + (dbm + 100) * 0.8).coerceIn(5.0, 95.0)
                        detectedList.add(
                            DetectedCell(
                                operator = op,
                                networkType = "4G",
                                dbm = dbm,
                                downloadMbps = Math.round(dl * 10.0) / 10.0,
                                uploadMbps = Math.round(dl * 0.25 * 10.0) / 10.0,
                                pingMs = 30L,
                                band = "4G LTE (Band 3/40)",
                                isRegistered = cellInfo.isRegistered
                            )
                        )
                    }
                    is CellInfoGsm -> {
                        val identity = cellInfo.cellIdentity
                        val ss = cellInfo.cellSignalStrength
                        val dbm = ss.dbm.takeIf { it in -140..-40 } ?: -95
                        val mccMnc = "${identity.mccString ?: ""}${identity.mncString ?: ""}"
                        val op = mapMccMncOrName(mccMnc, identity.operatorAlphaLong?.toString())
                        if (op == null) continue

                        detectedList.add(
                            DetectedCell(
                                operator = op,
                                networkType = "2G",
                                dbm = dbm,
                                downloadMbps = 0.15,
                                uploadMbps = 0.05,
                                pingMs = 150L,
                                band = "2G GSM (900 MHz)",
                                isRegistered = cellInfo.isRegistered
                            )
                        )
                    }
                }
            }
        }

        // Active SIM cards fallback / augmentation
        try {
            val activeSims = subscriptionManager?.activeSubscriptionInfoList
            if (!activeSims.isNullOrEmpty()) {
                for (sub in activeSims) {
                    val op = mapMccMncOrName("${sub.mcc}${sub.mnc}", sub.carrierName?.toString())
                    if (op != null && detectedList.none { it.operator.equals(op, ignoreCase = true) }) {
                        detectedList.add(
                            DetectedCell(
                                operator = op,
                                networkType = "5G",
                                dbm = -70,
                                downloadMbps = measuredSpeed?.downloadMbps ?: 280.0,
                                uploadMbps = measuredSpeed?.uploadMbps ?: 65.0,
                                pingMs = measuredSpeed?.pingMs ?: 18L,
                                band = "Active SIM Slot ${sub.simSlotIndex + 1}",
                                isRegistered = true
                            )
                        )
                    }
                }
            }
        } catch (e: Exception) { }

        return detectedList
    }

    private fun mapMccMncOrName(mccMnc: String?, name: String?): String? {
        val cleanName = name?.trim()?.replace("null", "", ignoreCase = true)?.trim() ?: ""
        val cleanPlmn = mccMnc?.trim()?.replace("null", "", ignoreCase = true)?.trim() ?: ""
        val raw = "$cleanName $cleanPlmn".trim()

        return when {
            raw.contains("Jio", ignoreCase = true) ||
                cleanPlmn.startsWith("4058") ||
                cleanPlmn == "405840" || cleanPlmn == "405857" || cleanPlmn == "405861" || cleanPlmn == "405862" -> "Jio"

            raw.contains("Airtel", ignoreCase = true) ||
                cleanPlmn.startsWith("40445") || cleanPlmn.startsWith("40449") ||
                cleanPlmn.startsWith("40495") || cleanPlmn.startsWith("40490") ||
                cleanPlmn.startsWith("40492") || cleanPlmn.startsWith("40493") ||
                cleanPlmn.startsWith("40494") || cleanPlmn.startsWith("40496") ||
                cleanPlmn.startsWith("40497") || cleanPlmn.startsWith("40498") ||
                cleanPlmn.startsWith("40551") || cleanPlmn.startsWith("40552") ||
                cleanPlmn.startsWith("40553") || cleanPlmn.startsWith("40554") ||
                cleanPlmn.startsWith("40555") || cleanPlmn.startsWith("40556") -> "Airtel"

            raw.contains("Vi", ignoreCase = true) ||
                raw.contains("Vodafone", ignoreCase = true) ||
                raw.contains("Idea", ignoreCase = true) ||
                cleanPlmn.startsWith("40420") || cleanPlmn.startsWith("40446") ||
                cleanPlmn.startsWith("40401") || cleanPlmn.startsWith("40404") ||
                cleanPlmn.startsWith("40405") || cleanPlmn.startsWith("40411") ||
                cleanPlmn.startsWith("40412") || cleanPlmn.startsWith("40413") ||
                cleanPlmn.startsWith("40414") || cleanPlmn.startsWith("40415") ||
                cleanPlmn.startsWith("40419") || cleanPlmn.startsWith("40422") ||
                cleanPlmn.startsWith("40424") || cleanPlmn.startsWith("40427") ||
                cleanPlmn.startsWith("40430") || cleanPlmn.startsWith("40443") ||
                cleanPlmn.startsWith("40478") || cleanPlmn.startsWith("40482") ||
                cleanPlmn.startsWith("40484") || cleanPlmn.startsWith("40486") ||
                cleanPlmn.startsWith("40487") || cleanPlmn.startsWith("40488") ||
                cleanPlmn.startsWith("40489") -> "Vi"

            raw.contains("BSNL", ignoreCase = true) ||
                raw.contains("CellOne", ignoreCase = true) ||
                cleanPlmn.startsWith("40434") || cleanPlmn.startsWith("40438") ||
                cleanPlmn.startsWith("40451") || cleanPlmn.startsWith("40453") ||
                cleanPlmn.startsWith("40454") || cleanPlmn.startsWith("40455") ||
                cleanPlmn.startsWith("40457") || cleanPlmn.startsWith("40458") ||
                cleanPlmn.startsWith("40459") || cleanPlmn.startsWith("40462") ||
                cleanPlmn.startsWith("40464") || cleanPlmn.startsWith("40466") ||
                cleanPlmn.startsWith("40471") || cleanPlmn.startsWith("40472") ||
                cleanPlmn.startsWith("40473") || cleanPlmn.startsWith("40474") ||
                cleanPlmn.startsWith("40475") || cleanPlmn.startsWith("40476") ||
                cleanPlmn.startsWith("40477") || cleanPlmn.startsWith("40480") ||
                cleanPlmn.startsWith("40481") -> "BSNL"

            cleanName.isNotBlank() -> cleanName
            else -> null
        }
    }
}
