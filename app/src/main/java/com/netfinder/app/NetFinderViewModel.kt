package com.netfinder.app

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.netfinder.app.data.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class NetFinderUiState(
    val areaKey: String = "",
    val locationName: String = "Locating...",
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val deviceModel: String = "",
    val is5GAvailableHere: Boolean = false,
    val has4GAvailableHere: Boolean = false,
    val has2GAvailableHere: Boolean = false,
    val totalReportCount: Int = 0,
    val rankedOperators: List<OperatorAreaModel> = emptyList(),
    val isScanning: Boolean = false,
    val isRefreshingLocation: Boolean = false,
    val lastSpeedResult: SpeedResult? = null
)


class NetFinderViewModel(application: Application) : AndroidViewModel(application) {

    private val locationHelper = LocationHelper(application)
    private val telephonyHelper = TelephonyHelper(application)
    private val speedTestHelper = SpeedTestHelper()
    private val firestoreRepository = FirestoreRepository()

    private val _uiState = MutableStateFlow(
        NetFinderUiState(deviceModel = DeviceHelper.getDeviceModel())
    )
    val uiState: StateFlow<NetFinderUiState> = _uiState.asStateFlow()

    init {
        refreshLocation()
    }

    private fun loadStarterData() {
        val sampleRanked = listOf(
            OperatorAreaModel("Jio", 1, -68, 285.4, 64.2, 18L, 142, "Excellent", has5G = true, has4G = true, has2G = false, netScore = 89),
            OperatorAreaModel("Airtel", 2, -72, 242.0, 52.8, 22L, 118, "Excellent", has5G = true, has4G = true, has2G = true, netScore = 85),
            OperatorAreaModel("Vi", 3, -88, 48.5, 11.2, 38L, 54, "Good", has5G = false, has4G = true, has2G = true, netScore = 48),
            OperatorAreaModel("BSNL", 4, -102, 14.2, 3.4, 75L, 31, "Poor", has5G = false, has4G = true, has2G = true, netScore = 18)
        )
        _uiState.update { it.copy(rankedOperators = sampleRanked) }
    }

    fun refreshLocation() {
        viewModelScope.launch {
            _uiState.update { it.copy(isRefreshingLocation = true) }
            val loc = locationHelper.getCurrentAccurateLocation()
            if (loc != null) {
                _uiState.update {
                    it.copy(
                        areaKey = loc.areaKey,
                        locationName = loc.locationName,
                        latitude = loc.latitude,
                        longitude = loc.longitude,
                        isRefreshingLocation = false
                    )
                }
                loadAreaSummary(loc.areaKey)
            } else {
                _uiState.update {
                    it.copy(
                        isRefreshingLocation = false,
                        locationName = "Location unavailable (Check GPS/Permission)"
                    )
                }
            }
        }
    }

    private fun loadAreaSummary(areaKey: String) {
        viewModelScope.launch {
            val summary = firestoreRepository.getAreaSummary(areaKey)
            if (summary != null) {
                _uiState.update {
                    it.copy(
                        areaKey = summary.areaKey,
                        locationName = summary.locationName,
                        totalReportCount = summary.totalReportCount,
                        rankedOperators = summary.rankedOperators
                    )
                }
            }
        }
    }

    fun scanAndShareMySignal() {
        viewModelScope.launch {
            try {
                _uiState.update { it.copy(isScanning = true) }

                // 1. Run live speed test
                val speedResult = speedTestHelper.runSpeedTest()

                // 2. Scan all visible cell towers
                val cells = telephonyHelper.scanAllVisibleCells()

                // 3. Upload to Firestore
                val state = _uiState.value
                firestoreRepository.saveAutoScanBatchAndUpdateAreaSummary(
                    areaKey = state.areaKey,
                    locationName = state.locationName,
                    lat = state.latitude,
                    lon = state.longitude,
                    deviceModel = state.deviceModel,
                    detectedCells = cells
                )

                // 4. Reload area summary
                loadAreaSummary(state.areaKey)

                _uiState.update {
                    it.copy(
                        lastSpeedResult = speedResult
                    )
                }
            } catch (e: Exception) {
    e.printStackTrace()
    _uiState.update {
        it.copy(locationName = "Error: ${e.message}")
    }
} finally {
    _uiState.update { it.copy(isScanning = false) }
}
      }
    }
}
