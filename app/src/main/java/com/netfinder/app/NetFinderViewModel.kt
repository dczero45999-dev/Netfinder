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
import kotlinx.coroutines.withTimeoutOrNull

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
    val nearbyTowers: List<NearbyTower> = emptyList(),
    val isScanning: Boolean = false,
    val isRefreshingLocation: Boolean = false,
    val lastSpeedResult: SpeedResult? = null
)

class NetFinderViewModel(application: Application) : AndroidViewModel(application) {

    private val locationHelper = LocationHelper(application)
    private val telephonyHelper = TelephonyHelper(application)
    private val speedTestHelper = SpeedTestHelper()
    private val firestoreRepository = FirestoreRepository()
    private val openCellIdHelper = OpenCellIdHelper("pk.5a525e436444383693492cdca093f5d1")

    private val _uiState = MutableStateFlow(
        NetFinderUiState(deviceModel = DeviceHelper.getDeviceModel())
    )
    val uiState: StateFlow<NetFinderUiState> = _uiState.asStateFlow()

    init {
        refreshLocation()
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
                loadNearbyTowers(loc.latitude, loc.longitude)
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

    private fun loadNearbyTowers(lat: Double, lon: Double) {
        viewModelScope.launch {
            val towers = openCellIdHelper.getNearbyTowers(lat, lon)
            _uiState.update { it.copy(nearbyTowers = towers) }
        }
    }

    private fun loadAreaSummary(areaKey: String) {
        if (areaKey.isBlank()) return
        viewModelScope.launch {
            val summary = firestoreRepository.getAreaSummary(areaKey)
            if (summary != null) {
                val has5G = summary.rankedOperators.any { it.has5G }
                _uiState.update {
                    it.copy(
                        areaKey = summary.areaKey,
                        locationName = summary.locationName,
                        totalReportCount = summary.totalReportCount,
                        rankedOperators = summary.rankedOperators,
                        is5GAvailableHere = has5G
                    )
                }
            }
        }
    }

    fun scanAndShareMySignal() {
        viewModelScope.launch {
            try {
                _uiState.update { it.copy(isScanning = true) }

                // 0. ലൊക്കേഷൻ ഇല്ലെങ്കിൽ ആദ്യം ലൊക്കേഷൻ എടുക്കുക
                var state = _uiState.value
                if (state.areaKey.isBlank()) {
                    val loc = locationHelper.getCurrentAccurateLocation()
                    if (loc != null) {
                        _uiState.update {
                            it.copy(
                                areaKey = loc.areaKey,
                                locationName = loc.locationName,
                                latitude = loc.latitude,
                                longitude = loc.longitude
                            )
                        }
                        state = _uiState.value
                    } else {
                        _uiState.update { it.copy(locationName = "Error: GPS Location not found") }
                        return@launch
                    }
                }

                // 1. Run live speed test (പരമാവധി 15 സെക്കൻഡ് ടൈംഔട്ട്)
                val speedResult = withTimeoutOrNull(15000L) {
                    speedTestHelper.runSpeedTest()
                } ?: SpeedResult(downloadMbps = 0.0, uploadMbps = 0.0, pingMs = 0, jitterMs = 0)

                // 2. Scan all visible cell towers
                val cells = telephonyHelper.scanAllVisibleCells(speedResult)

                // 3. OpenCellID വഴി ചുറ്റുമുള്ള യഥാർത്ഥ ടവറുകൾ ലോഡ് ചെയ്യുക
                val towers = openCellIdHelper.getNearbyTowers(state.latitude, state.longitude)

                // 4. Upload to Firestore (പരമാവധി 25 സെക്കൻഡ് ടൈംഔട്ട്)
                val uploadSuccess = withTimeoutOrNull(25000L) {
                    firestoreRepository.saveAutoScanBatchAndUpdateAreaSummary(
                        areaKey = state.areaKey,
                        locationName = state.locationName,
                        lat = state.latitude,
                        lon = state.longitude,
                        deviceModel = state.deviceModel,
                        detectedCells = cells
                    )
                    true
                } ?: false

                if (!uploadSuccess) {
                    _uiState.update { it.copy(locationName = "Error: Firestore upload timeout") }
                    return@launch
                }

                // 5. Reload area summary
                loadAreaSummary(state.areaKey)

                _uiState.update {
                    it.copy(
                        lastSpeedResult = speedResult,
                        nearbyTowers = towers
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
