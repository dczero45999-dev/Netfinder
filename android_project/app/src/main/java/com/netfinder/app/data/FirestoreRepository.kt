package com.netfinder.app.data

import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import kotlinx.coroutines.tasks.await
import kotlin.math.roundToInt

class FirestoreRepository(
    private val firestore: FirebaseFirestore = FirebaseFirestore.getInstance()
) {

    /**
     * Requirement 2:
     * Saves one batch of detected cells to "signal_reports" tagged with areaKey, timestamp,
     * operator, networkType (5G/4G/2G), and dbm.
     * Atomically aggregates stats in "area_summaries" (keyed by areaKey) with nested maps
     * per operator and per networkType, plus top-level has5G, has4G, has2G flags.
     */
    suspend fun saveAutoScanBatchAndUpdateAreaSummary(
        areaKey: String,
        detectedCells: List<DetectedCell>,
        latitude: Double,
        longitude: Double,
        cityName: String = "Current Area"
    ): Result<Unit> = runCatching {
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
                "signalDbm" to cell.signalDbm,
                "speedMbps" to cell.speedMbps,
                "latitude" to latitude,
                "longitude" to longitude,
                "band" to cell.band,
                "timestamp" to FieldValue.serverTimestamp()
            )
            batch.set(docRef, reportData)
        }
        batch.commit().await()

        // 2. Transaction to update area_summaries/{areaKey}
        firestore.runTransaction { transaction ->
            val snapshot = transaction.get(summaryDocRef)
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

                val opRaw = mutableOps[cell.operator] as? Map<String, Any> ?: emptyMap()
                val oldOpCount = (opRaw["reportCount"] as? Number)?.toInt() ?: 0
                val oldOpDbm = (opRaw["overallAvgDbm"] as? Number)?.toInt() ?: cell.signalDbm
                val oldOpSpeed = (opRaw["overallAvgSpeedMbps"] as? Number)?.toDouble() ?: cell.speedMbps

                val newOpCount = oldOpCount + 1
                val newOpDbm = (((oldOpDbm * oldOpCount) + cell.signalDbm).toDouble() / newOpCount).roundToInt()
                val newOpSpeed = Math.round((((oldOpSpeed * oldOpCount) + cell.speedMbps) / newOpCount) * 10.0) / 10.0

                val existingNetworkTypes = (opRaw["networkTypes"] as? Map<String, Any>)?.toMutableMap() ?: mutableMapOf()
                val existingTypeData = existingNetworkTypes[cell.networkType] as? Map<String, Any> ?: emptyMap()
                val oldTypeCount = (existingTypeData["reportCount"] as? Number)?.toInt() ?: 0
                val oldTypeDbm = (existingTypeData["avgDbm"] as? Number)?.toInt() ?: cell.signalDbm
                val oldTypeSpeed = (existingTypeData["avgSpeedMbps"] as? Number)?.toDouble() ?: cell.speedMbps

                val newTypeCount = oldTypeCount + 1
                val newTypeDbm = (((oldTypeDbm * oldTypeCount) + cell.signalDbm).toDouble() / newTypeCount).roundToInt()
                val newTypeSpeed = Math.round((((oldTypeSpeed * oldTypeCount) + cell.speedMbps) / newTypeCount) * 10.0) / 10.0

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
                "cityName" to cityName,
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
}
