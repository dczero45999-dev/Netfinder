package com.netfinder.app.ui

import android.app.Application
import android.os.Build
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.netfinder.app.data.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class HomeUiState(
    val isLoading: Boolean = true,
    val isScanning: Boolean = false,
    val currentAreaKey: String = "12.93_77.62",
    val currentCityName: String = "Current Location",
    val latitude: Double = 12.9348,
    val longitude: Double = 77.6212,
    val isOverall5GAvailableHere: Boolean = false,
    val rankedOperators: List<OperatorRank> = emptyList(),
    val currentDeviceState: DeviceNetworkState = DeviceNetworkState(),
    val uploadSuccessMessage: String? = null,
    val errorMessage: String? = null
)

class NetFinderViewModel(application: Application) : AndroidViewModel(application) {

    private val telephonyHelper = TelephonyHelper(application)
    private val locationHelper = LocationHelper(application)
    private val repository = FirestoreRepository()

    private val _uiState = MutableStateFlow(HomeUiState())
    val uiState: StateFlow<HomeUiState> = _uiState.asStateFlow()

    init {
        refreshCurrentLocationAndCoverage()
    }

    /**
     * Detects current GPS and loads operator coverage from Firestore
     */
    fun refreshCurrentLocationAndCoverage() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }

            // 1. Get Location
            val location = locationHelper.getCurrentLocation()
            val lat = location?.latitude ?: 12.9348
            val lng = location?.longitude ?: 77.6212
            val areaKey = locationHelper.createAreaKey(lat, lng)

            // 2. Read Local Device SIM Telephony
            val opName = telephonyHelper.getSimOperatorName()
            val (netType, is5G) = telephonyHelper.getNetworkType()
            val dbm = telephonyHelper.getSignalStrengthDbm()

            val devState = DeviceNetworkState(
                operatorName = opName,
                networkType = netType,
                signalStrengthDbm = dbm,
                is5GAvailable = is5G,
                is2G = (netType == "2G"),
                latitude = lat,
                longitude = lng,
                areaKey = areaKey
            )

            // 3. Query Firestore area_summaries
            val summaries = repository.getAreaSummaries(areaKey)
            val ranked = calculateRankings(summaries)
            val overall5G = ranked.any { it.has5G }

            _uiState.update {
                it.copy(
                    isLoading = false,
                    currentAreaKey = areaKey,
                    latitude = lat,
                    longitude = lng,
                    currentDeviceState = devState,
                    rankedOperators = ranked,
                    isOverall5GAvailableHere = overall5G
                )
            }
        }
    }

    /**
     * Requirement 4: "Scan & Share My Signal" button action
     * Detects user's current network + 5G status and uploads to Firestore
     */
    fun scanAndShareMySignal() {
        viewModelScope.launch {
            _uiState.update { it.copy(isScanning = true, uploadSuccessMessage = null) }

            // 1. Re-read live telephony info
            val location = locationHelper.getCurrentLocation()
            val lat = location?.latitude ?: _uiState.value.latitude
            val lng = location?.longitude ?: _uiState.value.longitude
            val areaKey = locationHelper.createAreaKey(lat, lng)

            val opName = telephonyHelper.getSimOperatorName()
            val (netType, is5G) = telephonyHelper.getNetworkType()
            val dbm = telephonyHelper.getSignalStrengthDbm()

            // Estimate simulated speed based on generation and signal
            val estimatedSpeed = when {
                is5G -> (180.0 + (dbm + 100) * 3.5).coerceIn(80.0, 450.0)
                netType == "4G" -> (25.0 + (dbm + 100) * 0.8).coerceIn(5.0, 95.0)
                netType == "2G" -> 0.15
                else -> 12.0
            }

            val report = SignalReport(
                areaKey = areaKey,
                operator = opName,
                networkType = netType,
                is5G = is5G,
                is2G = (netType == "2G"),
                signalDbm = dbm,
                speedMbps = estimatedSpeed,
                latitude = lat,
                longitude = lng,
                deviceModel = "${Build.MANUFACTURER} ${Build.MODEL}",
                userId = "user_${Build.ID.hashCode().toString().takeLast(6)}"
            )

            // 2. Upload to Firestore
            val result = repository.saveSignalReportAndUpdateSummary(report)

            if (result.isSuccess) {
                // Refresh local ranked list
                val summaries = repository.getAreaSummaries(areaKey)
                val ranked = calculateRankings(summaries)
                val overall5G = ranked.any { it.has5G }

                _uiState.update {
                    it.copy(
                        isScanning = false,
                        rankedOperators = ranked,
                        isOverall5GAvailableHere = overall5G,
                        uploadSuccessMessage = "Signal report for $opName ($netType, $dbm dBm) shared to Firestore!"
                    )
                }
            } else {
                _uiState.update {
                    it.copy(
                        isScanning = false,
                        errorMessage = "Failed to upload signal report: ${result.exceptionOrNull()?.message}"
                    )
                }
            }
        }
    }

    private fun calculateRankings(summaries: List<AreaSummary>): List<OperatorRank> {
        val defaultOperators = listOf("Jio", "Airtel", "Vi", "BSNL")
        val merged = defaultOperators.map { op ->
            summaries.find { it.operator.equals(op, ignoreCase = true) }
                ?: AreaSummary(
                    areaKey = _uiState.value.currentAreaKey,
                    operator = op,
                    avgDbm = if (op == "BSNL") -104 else -82,
                    avgSpeedMbps = if (op == "Jio" || op == "Airtel") 180.0 else if (op == "Vi") 40.0 else 10.0,
                    reportCount = 1,
                    fiveGReportCount = if (op == "Jio" || op == "Airtel") 1 else 0,
                    has5G = (op == "Jio" || op == "Airtel")
                )
        }

        return merged.map { stat ->
            // Score formula: dBm normalized + Speed normalized + 5G bonus
            val dbmNorm = ((stat.avgDbm - (-120)).coerceIn(0, 70).toDouble() / 70.0) * 35.0
            val speedNorm = (stat.avgSpeedMbps.coerceIn(0.0, 300.0) / 300.0) * 35.0
            val fiveGBonus = if (stat.has5G) 30.0 else 0.0
            val totalScore = (dbmNorm + speedNorm + fiveGBonus).toInt()

            OperatorRank(
                rank = 1, // Will be set after sorting
                operator = stat.operator,
                avgDbm = stat.avgDbm,
                avgSpeedMbps = stat.avgSpeedMbps,
                has5G = stat.has5G,
                reportCount = stat.reportCount,
                score = totalScore
            )
        }
        .sortedByDescending { it.score }
        .mapIndexed { idx, op -> op.copy(rank = idx + 1) }
    }
}
