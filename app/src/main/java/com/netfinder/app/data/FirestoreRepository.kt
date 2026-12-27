package com.netfinder.app.data

import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import kotlinx.coroutines.tasks.await
import kotlin.math.roundToInt

data class OperatorAreaModel(
    val operator: String,
    val rank: Int = 1,
    val avgDbm: Int,
    val avgDownloadMbps: Double,
    val avgUploadMbps: Double,
    val avgPingMs: Long,
    val reportCount: Int,
    val qualityBadge: String, // "Excellent", "Good", "Fair", "Poor"
    val has5G: Boolean,
    val has4G: Boolean,
    val has2G: Boolean,
    val netScore: Int = 85
)

data class AreaSummaryModel(
    val areaKey: String,
    val locationName: String,
    val totalReportCount: Int,
    val has5G: Boolean,
    val has4G: Boolean,
    val has2G: Boolean,
    val rankedOperators: List<OperatorAreaModel>
)

class FirestoreRepository(
    private val firestore: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    /**
     * Requirement: Firestore Schema Update
     * - signal_reports: { areaKey, locationName, lat, lon, deviceModel, operator, networkType, dbm, downloadMbps, uploadMbps, pingMs, timestamp }
     * - area_summaries (keyed by areaKey): Aggregate avgDbm, avgDownloadMbps, avgUploadMbps, avgPingMs, and reportCount per operator and networkType, plus locationName and has5G/has4G/has2G flags.
     */
    suspend fun saveAutoScanBatchAndUpdateAreaSummary(
        areaKey: String,
        locationName: String,
        lat: Double,
        lon: Double,
        deviceModel: String,
        detectedCells: List<DetectedCell>
    ): Result<Unit> = runCatching {
        val signalReportsCol = firestore.collection("signal_reports")
        val summaryDocRef = firestore.collection("area_summaries").document(areaKey)

        // 1. Batch write to signal_reports
        val batch = firestore.batch()
        for (cell in detectedCells) {
            val docRef = signalReportsCol.document()
            batch.set(docRef, hashMapOf(
                "areaKey" to areaKey,
                "locationName" to locationName,
                "lat" to lat,
                "lon" to lon,
                "latitude" to lat,
                "longitude" to lon,
                "deviceModel" to deviceModel,
                "operator" to cell.operator,
                "networkType" to cell.networkType,
                "dbm" to cell.dbm,
                "signalDbm" to cell.dbm,
                "downloadMbps" to cell.downloadMbps,
                "uploadMbps" to cell.uploadMbps,
                "pingMs" to cell.pingMs,
                "speedMbps" to cell.downloadMbps,
                "timestamp" to FieldValue.serverTimestamp()
            ))
        }
        batch.commit().await()

        // 2. Transaction to aggregate area_summaries/{areaKey}
        firestore.runTransaction { tx ->
            val snap = tx.get(summaryDocRef)
            val ops = (snap.get("operators") as? Map<String, Any>)?.toMutableMap() ?: mutableMapOf()
            var totalCount = snap.getLong("totalReportCount")?.toInt() ?: 0
            var has5G = snap.getBoolean("has5G") ?: false
            var has4G = snap.getBoolean("has4G") ?: false
            var has2G = snap.getBoolean("has2G") ?: false

            for (cell in detectedCells) {
                totalCount += 1
                if (cell.networkType == "5G") has5G = true
                if (cell.networkType == "4G") has4G = true
                if (cell.networkType == "2G") has2G = true

                val opRaw = (ops[cell.operator] as? Map<String, Any>)?.toMutableMap() ?: mutableMapOf()
                val count = (opRaw["reportCount"] as? Number)?.toInt() ?: 0
                val newCount = count + 1

                val oldDbm = (opRaw["overallAvgDbm"] as? Number)?.toInt() ?: cell.dbm
                val oldDownload = (opRaw["avgDownloadMbps"] as? Number)?.toDouble() ?: cell.downloadMbps
                val oldUpload = (opRaw["avgUploadMbps"] as? Number)?.toDouble() ?: cell.uploadMbps
                val oldPing = (opRaw["avgPingMs"] as? Number)?.toLong() ?: cell.pingMs

                val newDbm = (((oldDbm * count) + cell.dbm).toDouble() / newCount).roundToInt()
                val newDownload = Math.round((((oldDownload * count) + cell.downloadMbps) / newCount) * 10.0) / 10.0
                val newUpload = Math.round((((oldUpload * count) + cell.uploadMbps) / newCount) * 10.0) / 10.0
                val newPing = (((oldPing * count) + cell.pingMs).toDouble() / newCount).roundToInt().toLong()

                val netTypes = (opRaw["networkTypes"] as? Map<String, Any>)?.toMutableMap() ?: mutableMapOf()
                netTypes[cell.networkType] = hashMapOf(
                    "avgDbm" to cell.dbm,
                    "avgDownloadMbps" to cell.downloadMbps,
                    "avgUploadMbps" to cell.uploadMbps,
                    "avgPingMs" to cell.pingMs,
                    "reportCount" to 1
                )

                opRaw["operator"] = cell.operator
                opRaw["overallAvgDbm"] = newDbm
                opRaw["overallAvgSpeedMbps"] = newDownload
                opRaw["avgDownloadMbps"] = newDownload
                opRaw["avgUploadMbps"] = newUpload
                opRaw["avgPingMs"] = newPing
                opRaw["reportCount"] = newCount
                opRaw["has5G"] = (cell.networkType == "5G") || (opRaw["has5G"] == true)
                opRaw["has4G"] = (cell.networkType == "4G") || (opRaw["has4G"] == true)
                opRaw["has2G"] = (cell.networkType == "2G") || (opRaw["has2G"] == true)
                opRaw["networkTypes"] = netTypes
                ops[cell.operator] = opRaw
            }

            tx.set(summaryDocRef, hashMapOf(
                "areaKey" to areaKey,
                "locationName" to locationName,
                "totalReportCount" to totalCount,
                "has5G" to has5G,
                "has4G" to has4G,
                "has2G" to has2G,
                "operators" to ops,
                "lastUpdated" to FieldValue.serverTimestamp()
            ), SetOptions.merge())
        }.await()
    }

    /**
     * Queries area_summaries document and parses ranked operators
     */
    suspend fun getAreaSummary(areaKey: String): AreaSummaryModel? {
        return try {
            val doc = firestore.collection("area_summaries").document(areaKey).get().await()
            if (!doc.exists()) return null

            val locationName = doc.getString("locationName") ?: "Area ($areaKey)"
            val totalCount = doc.getLong("totalReportCount")?.toInt() ?: 0
            val has5G = doc.getBoolean("has5G") ?: false
            val has4G = doc.getBoolean("has4G") ?: false
            val has2G = doc.getBoolean("has2G") ?: false

            val opsMap = (doc.get("operators") as? Map<String, Any>) ?: emptyMap()
            val list = mutableListOf<OperatorAreaModel>()

            for ((opName, dataRaw) in opsMap) {
                val data = dataRaw as? Map<String, Any> ?: continue
                val dbm = (data["overallAvgDbm"] as? Number)?.toInt() ?: -85
                val download = (data["avgDownloadMbps"] as? Number)?.toDouble() ?: 50.0
                val upload = (data["avgUploadMbps"] as? Number)?.toDouble() ?: 14.0
                val ping = (data["avgPingMs"] as? Number)?.toLong() ?: 24L
                val count = (data["reportCount"] as? Number)?.toInt() ?: 1
                val op5G = data["has5G"] as? Boolean ?: false
                val op4G = data["has4G"] as? Boolean ?: true
                val op2G = data["has2G"] as? Boolean ?: false

                val badge = when {
                    dbm >= -75 -> "Excellent"
                    dbm >= -88 -> "Good"
                    dbm >= -98 -> "Fair"
                    else -> "Poor"
                }

                val score = ((dbm + 115).coerceIn(0, 60) * 0.5 + (download / 300.0) * 30.0 + (if (op5G) 30 else 0) + (if (op4G) 7 else 0)).roundToInt()

                list.add(
                    OperatorAreaModel(
                        operator = opName,
                        avgDbm = dbm,
                        avgDownloadMbps = download,
                        avgUploadMbps = upload,
                        avgPingMs = ping,
                        reportCount = count,
                        qualityBadge = badge,
                        has5G = op5G,
                        has4G = op4G,
                        has2G = op2G,
                        netScore = score.coerceIn(10, 99)
                    )
                )
            }

            // Sort descending by score
            list.sortByDescending { it.netScore }
            val ranked = list.mapIndexed { index, op -> op.copy(rank = index + 1) }

            AreaSummaryModel(
                areaKey = areaKey,
                locationName = locationName,
                totalReportCount = totalCount,
                has5G = has5G,
                has4G = has4G,
                has2G = has2G,
                rankedOperators = ranked
            )
        } catch (e: Exception) {
            null
        }
    }
}
