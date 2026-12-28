package com.netfinder.app

import android.Manifest
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import com.netfinder.app.ui.HomeScreen
import com.netfinder.app.ui.theme.NetFinderTheme

class MainActivity : ComponentActivity() {

    private val viewModel: NetFinderViewModel by viewModels()

    private val permissionsLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { permissions ->
        val fineLocationGranted = permissions[Manifest.permission.ACCESS_FINE_LOCATION] ?: false
        val phoneStateGranted = permissions[Manifest.permission.READ_PHONE_STATE] ?: false

        if (fineLocationGranted) {
            viewModel.refreshLocation()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Request necessary permissions for TelephonyManager & FusedLocationProviderClient
        permissionsLauncher.launch(
            arrayOf(
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.READ_PHONE_STATE
            )
        )

        setContent {
            NetFinderTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    val state by viewModel.uiState.collectAsState()

                    HomeScreen(
                        areaKey = state.areaKey,
                        locationName = state.locationName,
                        latitude = state.latitude,
                        longitude = state.longitude,
                        rankedOperators = state.rankedOperators,
                        nearbyTowers = state.nearbyTowers, 
                        is5GAvailableHere = state.is5GAvailableHere,
                        has4GAvailableHere = state.has4GAvailableHere,
                        has2GAvailableHere = state.has2GAvailableHere,
                        totalReportCount = state.totalReportCount,
                        isLoading = state.isRefreshingLocation || state.isScanning,
                        onRefreshLocation = { viewModel.refreshLocation() },
                        onStartScan = { viewModel.scanAndShareMySignal() },
                        onOpenSpeedTest = { viewModel.scanAndShareMySignal() }
                    )
                }
            }
        }
    }
}
