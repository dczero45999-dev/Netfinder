package com.netfinder.app.data

import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import kotlinx.coroutines.tasks.await
import kotlin.math.roundToInt

data class AreaSummaryModel(
    val areaKey: String = "",
    val locationName: String = "",
    val totalReportCount: Int = 0,
    val rankedOperators: List<OperatorAreaModel> = emptyList()
)

class FirestoreRepository(
    private val firestore: FirebaseFirestore = FirebaseFirestore.getInstance()
) {

    suspend fun saveAutoScanBatchAndUpdateAreaSummary(
        areaKey: String,
        locationName: String,
        lat: Double,
        lon: Double,
        deviceModel: String,
        detectedCells: List<DetectedCell>
    ): Result<Unit> = runCatching {
        if (areaKey.isBlank()) throw IllegalArgumentException("Area key is empty")

        val signalReportsCol = firestore.collection("signal_reports")
        val summaryDocRef = firestore.collection("area_summaries").document(areaKey)

        // 1. Write each detected cell to "signal_reports" via batch
        val batch = firestore.batch()
        for (cell in detectedCells) {
            val docRef = signalReportsCol.document()
            val reportData = hashMapOf(
                "areaKey" to areaKey,
                "operator" to cell.operator,
                "networkType" to cell.networkType,
                "signalDbm" to cell.dbm,
                "speedMbps" to cell.downloadMbps,
                "uploadMbps" to cell.uploadMbps,
                "pingMs" to cell.pingMs,
                "latitude" to lat,
                "longitude" to lon,
                "deviceModel" to deviceModel,
                "band" to cell.band,
                "timestamp" to FieldValue.serverTimestamp()
            )
            batch.set(docRef, reportData)
        }
        batch.commit().await()

        // 2. Transaction to update area_summaries/{areaKey}
        firestore.runTransaction { transaction ->
            val snapshot = transaction.get(summaryDocRef)
            @Suppress("UNCHECKED_CAST")
            val existingOperators = snapshot.get("operators") as? Map<String, Any> ?: emptyMap()
            val mutableOps = existingOperators.toMutableMap()

            var totalReportCount = snapshot.getLong("totalReportCount")?.toInt() ?: 0
            var areaHas5G = snapshot.getBoolean("has5G") ?: false
            var areaHas4G = snapshot.getBoolean("has4G") ?: false
            var areaHas2G = snapshot.getBoolean("has2G") ?: false

            for (cell in detectedCells) {
                totalReportCount += 1
                if (cell.networkType == "5G") areaHas5G = true
                if (cell.networkType == "4G") areaHas4G = true
                if (cell.networkType == "2G") areaHas2G = true

                @Suppress("UNCHECKED_CAST")
                val opRaw = mutableOps[cell.operator] as? Map<String, Any> ?: emptyMap()
                val oldOpCount = (opRaw["reportCount"] as? Number)?.toInt() ?: 0
                val oldOpDbm = (opRaw["overallAvgDbm"] as? Number)?.toInt() ?: cell.dbm
                val oldOpSpeed = (opRaw["overallAvgSpeedMbps"] as? Number)?.toDouble() ?: cell.downloadMbps

                val newOpCount = oldOpCount + 1
                val newOpDbm = (((oldOpDbm * oldOpCount) + cell.dbm).toDouble() / newOpCount).roundToInt()
                val newOpSpeed = Math.round((((oldOpSpeed * oldOpCount) + cell.downloadMbps) / newOpCount) * 10.0) / 10.0

                @Suppress("UNCHECKED_CAST")
                val existingNetworkTypes = (opRaw["networkTypes"] as? Map<String, Any>)?.toMutableMap() ?: mutableMapOf()
                @Suppress("UNCHECKED_CAST")
                val existingTypeData = existingNetworkTypes[cell.networkType] as? Map<String, Any> ?: emptyMap()
                val oldTypeCount = (existingTypeData["reportCount"] as? Number)?.toInt() ?: 0
                val oldTypeDbm = (existingTypeData["avgDbm"] as? Number)?.toInt() ?: cell.dbm
                val oldTypeSpeed = (existingTypeData["avgSpeedMbps"] as? Number)?.toDouble() ?: cell.downloadMbps

                val newTypeCount = oldTypeCount + 1
                val newTypeDbm = (((oldTypeDbm * oldTypeCount) + cell.dbm).toDouble() / newTypeCount).roundToInt()
                val newTypeSpeed = Math.round((((oldTypeSpeed * oldTypeCount) + cell.downloadMbps) / newTypeCount) * 10.0) / 10.0

                existingNetworkTypes[cell.networkType] = hashMapOf(
                    "avgDbm" to newTypeDbm,
                    "avgSpeedMbps" to newTypeSpeed,
                    "reportCount" to newTypeCount
                )

                val opHas5G = (existingNetworkTypes["5G"] != null) || (cell.networkType == "5G")
                val opHas4G = (existingNetworkTypes["4G"] != null) || (cell.networkType == "4G")
                val opHas2G = (existingNetworkTypes["2G"] != null) || (cell.networkType == "2G")

                mutableOps[cell.operator] = hashMapOf(
                    "operator" to cell.operator,
                    "overallAvgDbm" to newOpDbm,
                    "overallAvgSpeedMbps" to newOpSpeed,
                    "reportCount" to newOpCount,
                    "has5G" to opHas5G,
                    "has4G" to opHas4G,
                    "has2G" to opHas2G,
                    "networkTypes" to existingNetworkTypes
                )
            }

            val summaryDoc = hashMapOf(
                "areaKey" to areaKey,
                "cityName" to locationName,
                "totalReportCount" to totalReportCount,
                "has5G" to areaHas5G,
                "has4G" to areaHas4G,
                "has2G" to areaHas2G,
                "operators" to mutableOps,
                "updatedAt" to FieldValue.serverTimestamp()
            )

            transaction.set(summaryDocRef, summaryDoc, SetOptions.merge())
        }.await()
    }

    suspend fun getAreaSummary(areaKey: String): AreaSummaryModel? {
        if (areaKey.isBlank()) return null
        return try {
            val snapshot = firestore.collection("area_summaries").document(areaKey).get().await()
            if (!snapshot.exists()) return null

            val locationName = snapshot.getString("cityName") ?: "Current Area"
            val totalReportCount = snapshot.getLong("totalReportCount")?.toInt() ?: 0
            @Suppress("UNCHECKED_CAST")
            val opsMap = snapshot.get("operators") as? Map<String, Any> ?: emptyMap()

            val rankedList = opsMap.values.mapNotNull { raw ->
                @Suppress("UNCHECKED_CAST")
                val opData = raw as? Map<String, Any> ?: return@mapNotNull null
                val name = opData["operator"] as? String ?: return@mapNotNull null
                val dbm = (opData["overallAvgDbm"] as? Number)?.toInt() ?: -90
                val speed = (opData["overallAvgSpeedMbps"] as? Number)?.toDouble() ?: 0.0
                val count = (opData["reportCount"] as? Number)?.toInt() ?: 0
                val has5G = opData["has5G"] as? Boolean ?: false
                val has4G = opData["has4G"] as? Boolean ?: false
                val has2G = opData["has2G"] as? Boolean ?: false

                val quality = when {
                    speed >= 100 -> "Excellent"
                    speed >= 25 -> "Good"
                    else -> "Poor"
                }
                val score = ((speed / 3.0) + (dbm + 120)).toInt().coerceIn(0, 100)

                OperatorAreaModel(
                    operator = name,
                    rank = 0,
                    avgDbm = dbm,
                    avgDownloadMbps = speed,
                    avgUploadMbps = Math.round(speed * 0.25 * 10.0) / 10.0,
                    avgPingMs = if (has5G) 20L else 35L,
                    reportCount = count,
                    quality = quality,
                    has5G = has5G,
                    has4G = has4G,
                    has2G = has2G,
                    netScore = score
                )
            }.sortedByDescending { it.netScore }
                .mapIndexed { index, model -> model.copy(rank = index + 1) }

            AreaSummaryModel(
                areaKey = areaKey,
                locationName = locationName,
                totalReportCount = totalReportCount,
                rankedOperators = rankedList
            )
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }
}
