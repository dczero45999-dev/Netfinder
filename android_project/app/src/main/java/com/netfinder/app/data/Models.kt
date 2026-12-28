package com.netfinder.app.data

import com.google.firebase.firestore.ServerTimestamp
import java.util.Date

/**
 * Raw crowdsourced signal report saved to Firestore collection "signal_reports"
 */
data class SignalReport(
    val id: String = "",
    val areaKey: String = "",
    val operator: String = "",
    val networkType: String = "", // "5G", "4G", "3G", "2G"
    val is5G: Boolean = false,
    val is2G: Boolean = false,
    val signalDbm: Int = -999,
    val speedMbps: Double = 0.0,
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val deviceModel: String = "",
    val userId: String = "",
    @ServerTimestamp
    val timestamp: Date? = null
)

/**
 * Aggregated statistics stored in Firestore collection "area_summaries"
 * Document ID format: "${areaKey}_${operator}"
 */
data class AreaSummary(
    val id: String = "",
    val areaKey: String = "",
    val operator: String = "",
    val avgDbm: Int = 0,
    val avgSpeedMbps: Double = 0.0,
    val reportCount: Int = 0,
    val fiveGReportCount: Int = 0,
    val twoGReportCount: Int = 0,
    val has5G: Boolean = false,
    val cityName: String = "",
    @ServerTimestamp
    val updatedAt: Date? = null
)

/**
 * Ranked operator for UI display on Home Screen
 */
data class OperatorRank(
    val rank: Int,
    val operator: String,
    val avgDbm: Int,
    val avgSpeedMbps: Double,
    val has5G: Boolean,
    val reportCount: Int,
    val score: Int
)

/**
 * Local device network state captured via TelephonyManager
 */
data class DeviceNetworkState(
    val operatorName: String = "Detecting...",
    val networkType: String = "LTE",
    val signalStrengthDbm: Int = -90,
    val is5GAvailable: Boolean = false,
    val is2G: Boolean = false,
    val estimatedSpeedMbps: Double = 45.0,
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val areaKey: String = ""
)
/**
 * Ranked operator model used by NetFinderViewModel & FirestoreRepository
 */
data class OperatorAreaModel(
    val operator: String,
    val rank: Int,
    val avgDbm: Int,
    val avgDownloadMbps: Double,
    val avgUploadMbps: Double,
    val avgPingMs: Long,
    val reportCount: Int,
    val quality: String,
    val has5G: Boolean = false,
    val has4G: Boolean = false,
    val has2G: Boolean = false,
    val netScore: Int = 0
)
